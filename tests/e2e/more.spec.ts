import { test, expect } from "@playwright/test";
import { adminLogin, cleanupE2E, db, fillRegistration, loginAs, makeGroup, makeStaff } from "./helpers";

// Remaining SPEC §11 scenarios. All data is synthetic and removed in afterAll.

test.afterAll(async () => {
  await cleanupE2E();
});

const PUBLIC_PATHS = ["", "/courses", "/register", "/about", "/programs", "/achievements", "/news", "/documents", "/contact", "/privacy", "/community/learn", "/community/teach"];

async function firstCourseSlug() {
  const c = await db.course.findFirstOrThrow({ where: { published: true, slug: { not: { startsWith: "e2e-" } } }, orderBy: { sortOrder: "asc" } });
  return c.slug;
}

test.describe("registration", () => {
  test("adult registers for two courses in one submission", async ({ page }) => {
    const a = await makeGroup({ state: "OPEN" });
    const b = await makeGroup({ state: "OPEN" });
    await page.goto(`/ka/register?group=${a.group.id}`);
    await fillRegistration(page, { extraGroupIds: [b.group.id] });
    await page.getByTestId("submit-registration").click();
    const ref = (await page.getByTestId("reference").textContent())!.trim();
    const app = await db.application.findUniqueOrThrow({ where: { reference: ref }, include: { enrollments: true } });
    expect(app.enrollments.map((e) => e.groupId).sort()).toEqual([a.group.id, b.group.id].sort());
  });

  test("a second application by the same person to the same group is refused without details", async ({ page }) => {
    const { group } = await makeGroup({ state: "OPEN" });
    const phone = `5${String(Date.now()).slice(-8)}`;
    await page.goto(`/ka/register?group=${group.id}`);
    const lastName = `სინთეტიკური-დუბლი${Date.now() % 100000}`;
    await fillRegistration(page, { firstName: "დუბლიკატი", lastName, phone });
    await page.getByTestId("submit-registration").click();
    await expect(page.getByTestId("registration-success")).toBeVisible();

    await page.goto(`/ka/register?group=${group.id}`);
    await fillRegistration(page, { firstName: "დუბლიკატი", lastName, phone });
    await page.getByTestId("submit-registration").click();
    await expect(page.getByRole("alert").first()).toBeVisible();
    await expect(page.getByTestId("registration-success")).toHaveCount(0);
    expect(await db.enrollment.count({ where: { groupId: group.id } })).toBe(1);
  });
});

test.describe("admin workflows", () => {
  test("admin changes a status and exports CSV without personal IDs", async ({ page }) => {
    const { group } = await makeGroup({ state: "OPEN" });
    const ref = `KCE-E2E-${Date.now()}`;
    const app = await db.application.create({
      data: {
        reference: ref,
        idempotencyKey: `e2e-${ref}`,
        locale: "ka",
        firstName: "სტატუსი",
        lastName: "სინთეტიკური",
        phone: "+995599000011",
        ageBand: "AGE_36_PLUS",
        consentAt: new Date(),
        consentVersion: "test",
        personalIdHash: "e2e-not-a-real-hash",
        enrollments: { create: { groupId: group.id, status: "NEW" } },
      },
      include: { enrollments: true },
    });
    const enr = app.enrollments[0];
    await adminLogin(page);
    await page.goto(`/admin/registrations/${app.id}`);
    await page.locator(`#st-${enr.id}`).selectOption("CONTACTED");
    await page.getByRole("button", { name: "სტატუსის შეცვლა" }).click();
    await page.waitForURL(/ok=status/);
    await expect(page.getByTestId("enrollment-status")).toHaveText("დაკავშირებული");
    expect((await db.enrollment.findUniqueOrThrow({ where: { id: enr.id } })).status).toBe("CONTACTED");

    const res = await page.request.get(`/admin/export?format=csv&q=${encodeURIComponent(ref)}`);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/csv");
    const csv = await res.text();
    expect(csv).toContain(ref);
    expect(csv).toContain("დაკავშირებული");
    expect(csv).not.toContain("პირადი");

    const xlsx = await page.request.get(`/admin/export?format=xlsx&q=${encodeURIComponent(ref)}`);
    expect(xlsx.status()).toBe(200);
    expect((await xlsx.body()).subarray(0, 2).toString()).toBe("PK");
  });

  test("export is refused without a session", async ({ request }) => {
    const res = await request.get("/admin/export?format=csv", { maxRedirects: 0 });
    expect([302, 303, 307, 308]).toContain(res.status());
  });

  test("admin creates a manual (walk-in) registration with paper consent", async ({ page }) => {
    const { group } = await makeGroup({ state: "CLOSED" });
    await adminLogin(page);
    await page.goto("/admin/registrations/new");
    await page.locator(`input[name="groupIds"][value="${group.id}"]`).check();
    await page.locator("#firstName").fill("ადგილზე");
    await page.locator("#lastName").fill(`E2E-ხელით-${Date.now()}`);
    await page.locator("#phone").fill("599000012");
    await page.locator("#ageBand").selectOption("AGE_36_PLUS");
    await page.getByRole("button", { name: "რეგისტრაცია" }).click();
    await page.waitForURL(/\/admin\/registrations\/[^/?]+\?ok=created/);
    const id = new URL(page.url()).pathname.split("/").pop()!;
    const a = await db.application.findUniqueOrThrow({ where: { id }, include: { enrollments: true } });
    expect(a.consentMethod).toBe("PAPER");
    expect(a.phone).toBe("+995599000012");
    expect(a.enrollments[0].groupId).toBe(group.id);
  });

  test("staff cannot open users, settings or audit; admin-only links are hidden", async ({ page }) => {
    const staff = await makeStaff();
    await loginAs(page, staff.email, staff.password);
    await expect(page.getByRole("link", { name: "მომხმარებლები" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "პარამეტრები" })).toHaveCount(0);
    for (const p of ["/admin/users", "/admin/settings", "/admin/audit"]) {
      await page.goto(p);
      await expect(page).toHaveURL(/\/admin\?forbidden=1$/);
      await expect(page.getByTestId("forbidden")).toBeVisible();
    }
    // Staff still reach their own work.
    await page.goto("/admin/registrations");
    await expect(page.locator("h1")).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/registrations/);
  });
});

// One test per page (each well inside the 60 s limit, and a failure names the page).
const PAGES = [...PUBLIC_PATHS, "COURSE"];
const resolvePath = async (p: string) => (p === "COURSE" ? `/courses/${await firstCourseSlug()}` : p);

test.describe("languages and narrow screens", () => {
  for (const key of PAGES) {
    test(`language switch keeps the page: ${key || "/"}`, async ({ page }) => {
      const p = await resolvePath(key);
      await page.goto(`/ka${p}`);
      await expect(page.locator("html")).toHaveAttribute("lang", "ka");
      for (const [label, l] of [["English", "en"], ["Deutsch", "de"], ["ქართული", "ka"]] as const) {
        await page.getByRole("link", { name: label, exact: true }).first().click();
        await expect(page).toHaveURL(new RegExp(`/${l}${p.replace(/[/]/g, "\\/")}/?$`));
        await expect(page.locator("html")).toHaveAttribute("lang", l);
      }
    });

    test(`no sideways scroll at 360px in ka/en/de: ${key || "/"}`, async ({ page }) => {
      const p = await resolvePath(key);
      await page.setViewportSize({ width: 360, height: 740 });
      const overflow: string[] = [];
      for (const l of ["ka", "en", "de"]) {
        await page.goto(`/${l}${p}`);
        const w = await page.evaluate(() => document.documentElement.scrollWidth);
        if (w > 361) overflow.push(`/${l}${p}: ${w}px`);
      }
      expect(overflow).toEqual([]);
    });
  }
});
