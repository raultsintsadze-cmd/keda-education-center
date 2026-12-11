// Production checks for the Stage 1 review: DOM facts, axe scan and screenshots.
// Usage: node scripts/prod-check.mjs [baseUrl]   (read-only: never submits forms)
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";

const BASE = process.argv[2] ?? "https://kedacec.edu.ge";
const out = { checks: [], axe: {}, shots: [] };
const check = (name, ok, detail = "") => out.checks.push({ name, ok, detail });

const browser = await chromium.launch();
const ctx = await browser.newContext();
const page = await ctx.newPage();

async function text(url) {
  await page.goto(BASE + url, { waitUntil: "networkidle" });
  return page.evaluate(() => document.body.innerText);
}

// 1. switcher
await page.goto(BASE + "/ka", { waitUntil: "networkidle" });
const sw = await page.$$eval("header nav[aria-label] a[hreflang]", (as) => as.map((a) => [a.querySelector("[aria-hidden]")?.textContent, a.querySelector(".sr-only")?.textContent, a.getAttribute("title")]));
check("1 switcher labels", JSON.stringify(sw).includes('["ქა","ქართული","ქართული"]'), JSON.stringify(sw));
// 2. hero letters
const svgText = await page.$$eval("svg text", (t) => t.map((x) => x.textContent));
check("2 no SVG letters", svgText.length === 0, JSON.stringify(svgText));
// 3. counters: once scrolled, wait for animation, each <dd> holds one number
await page.mouse.wheel(0, 3000);
await page.waitForTimeout(2000);
const dds = await page.$$eval("dd.text-5xl", (d) => d.map((x) => x.textContent));
check("3 home counters single value", dds.length > 0 && dds.every((s) => /^[\d,.\s]+$/.test(s) && s.replace(/\D/g, "").length <= 6), JSON.stringify(dds));
// 4. figures link
const fig = await page.$$eval('a[href$="/achievements"]', (a) => a.map((x) => x.textContent.trim()));
check("4 figures link label", fig.some((s) => s.includes("ყველა მონაცემი")), JSON.stringify(fig));
// 5. OG alt per locale + German du
for (const l of ["ka", "en", "de"]) {
  await page.goto(`${BASE}/${l}`, { waitUntil: "domcontentloaded" });
  const alt = await page.getAttribute('meta[property="og:image:alt"]', "content");
  check(`5 og:image:alt ${l}`, !!alt, alt ?? "");
}
const de = (await text("/de")) + (await text("/de/register")) + (await text("/de/contact"));
// "Sie" at a sentence start can mean "it"; count only forms that are formal wherever they stand.
const sie = de.match(/(?<![.!?—]\s)\b(Sie|Ihnen|Ihr|Ihre|Ihren)\b/g) ?? [];
check("5 German informal", sie.length === 0, sie.join(","));
// 6. rename + slugs
const r = await fetch(BASE + "/ka/courses/jvarediani-qarguloba", { redirect: "manual" });
check("6 old slug 301", r.status === 301 && /jvaredini-qargva$/.test(r.headers.get("location") ?? ""), `${r.status} ${r.headers.get("location")}`);
const r2 = await fetch(BASE + "/en/courses/kseva", { redirect: "manual" });
check("6 old slug 301 (en)", r2.status === 301, `${r2.status} ${r2.headers.get("location")}`);
const sm = await (await fetch(BASE + "/sitemap.xml")).text();
check("6 sitemap new slugs", sm.includes("jvaredini-qargva") && !sm.includes("jvarediani") && !sm.includes("/kseva"), "");
const ct = await text("/ka/courses");
check("6 new title", ct.includes("ჯვარედინი ქარგვა") && !ct.includes("ჯვრედინი"), "");
// 7. filters
await page.goto(BASE + "/en/courses", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Free", exact: true }).click();
const pressed = await page.getByRole("button", { name: "Free", exact: true }).getAttribute("aria-pressed");
check("7 filter state in URL + aria-pressed", page.url().includes("type=free") && pressed === "true", page.url());
await page.getByRole("button", { name: /Remove filter/ }).first().click();
check("7 filter removable", !page.url().includes("type="), page.url());
// 8. course detail
await page.goto(BASE + "/ka/courses/qsova", { waitUntil: "networkidle" });
const boxes = await page.locator('[data-testid="enrollment-summary"]').count();
const calls = await page.getByRole("link", { name: "დამეხმარეთ რეგისტრაციაში" }).count();
const body = await page.evaluate(() => document.body.innerText);
const noGroupCount = (body.match(/ჯგუფი ჯერ არ არის დაგეგმილი/g) ?? []).length;
check("8 one box / one call / notice once", boxes === 1 && calls === 1 && noGroupCount <= 1, `boxes=${boxes} calls=${calls} notice=${noGroupCount}`);
// 9. fees
const fees = await page.$$eval("dd", (d) => d.map((x) => x.textContent).filter((s) => s.includes("₾") || s.includes("უფასო")));
check("9 fee on detail", fees.length > 0, JSON.stringify(fees));
const cards = (await text("/ka/courses")).match(/\d+(–\d+)? ₾ \/ თვე/g) ?? [];
check("9 fees on cards", cards.length > 0, JSON.stringify([...new Set(cards)]));
// 10. register
await page.goto(BASE + "/ka/register", { waitUntil: "networkidle" });
const closed = await page.locator('[data-testid="registration-closed"]').count();
const hp = await page.locator('input[name="website"]').count();
const regText = await page.evaluate(() => document.body.innerText);
if (closed) {
  check("10 no-open state", (await page.getByTestId("next-step").count()) === 0 && regText.includes("რეგისტრაცია მალე გაიხსნება") && regText.includes("რა გინდა ისწავლო შენს სოფელში?"), "closed state");
} else {
  check("10 next disabled", await page.getByTestId("next-step").isDisabled(), "form state");
  const attrs = await page.$eval('input[name="website"]', (i) => [i.tabIndex, i.autocomplete, i.closest("[aria-hidden]") != null]);
  check("10 honeypot hidden", attrs[0] === -1 && attrs[1] === "off" && attrs[2], JSON.stringify(attrs));
}
check("10 honeypot text not visible", !regText.includes("Website"), `hp inputs=${hp}`);
// 11. certificates
const ach = await text("/ka/achievements");
check("11 certificates 94+", /\b9[4-9]\b|\b1\d\d\b/.test(ach) && ach.includes("ჯვარედინი ქარგვა"), "");
// 12. partners
const about = await text("/en/about");
check("12 partners listed", about.includes("Mercy Corps") && about.includes("GAEN"), "");

// axe
for (const p of ["/ka", "/ka/courses", "/ka/courses/qsova", "/ka/register", "/ka/contact"]) {
  await page.goto(BASE + p, { waitUntil: "networkidle" });
  const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  out.axe[p] = res.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, target: v.nodes[0]?.target }));
}

// screenshots
fs.mkdirSync("screenshots", { recursive: true });
for (const w of [390, 1280]) {
  const c = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 800 }, deviceScaleFactor: 1 });
  const pg = await c.newPage();
  for (const l of ["ka", "en", "de"]) {
    for (const [name, p] of [["home", ""], ["courses", "/courses"], ["course", "/courses/qsova"], ["register", "/register"]]) {
      await pg.goto(`${BASE}/${l}${p}`, { waitUntil: "networkidle" });
      await pg.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } window.scrollTo(0, 0); });
      await pg.waitForTimeout(1200);
      const f = `screenshots/${name}-${l}-${w}.png`;
      await pg.screenshot({ path: f, fullPage: true });
      out.shots.push(f);
    }
  }
  await c.close();
}

await browser.close();
for (const c of out.checks) console.log(`${c.ok ? "PASS" : "FAIL"}  ${c.name}  ${c.detail}`);
console.log("AXE", JSON.stringify(out.axe, null, 1));
console.log("SHOTS", out.shots.length);
