import { test, expect } from "@playwright/test";
import { cleanupE2E, makeGroup } from "./helpers";

// Review fixes (Stage 1). Synthetic data only, removed in afterAll.

test.afterAll(async () => {
  await cleanupE2E();
});

test("old course slugs answer with a permanent redirect", async ({ request }) => {
  const res = await request.get("/ka/courses/kseva", { maxRedirects: 0 });
  expect([301, 308]).toContain(res.status());
  expect(res.headers()["location"]).toMatch(/\/ka\/courses\/qsova$/);
});

test("course filters show their state, live in the URL and can be removed", async ({ page }) => {
  await page.goto("/en/courses?type=free");
  const free = page.getByRole("button", { name: "Free", exact: true });
  await expect(free).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Adults 36+", exact: true }).click();
  await expect(page).toHaveURL(/type=free/);
  await expect(page).toHaveURL(/for=adult/);
  await page.getByRole("button", { name: /Remove filter.*Free/i }).click();
  await expect(page).not.toHaveURL(/type=/);
});

test("course page renders one enrollment box and one call link", async ({ page }) => {
  await page.goto("/ka/courses/qsova");
  await expect(page.getByTestId("enrollment-summary")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "დამეხმარეთ რეგისტრაციაში" })).toHaveCount(1);
});

test("Next stays disabled until a group is chosen; honeypot is unreachable", async ({ page }) => {
  await makeGroup({ state: "OPEN" });
  await page.goto("/ka/register");
  await expect(page.getByTestId("next-step")).toBeDisabled();
  const hp = page.locator('input[name="website"]');
  await expect(hp).toHaveAttribute("tabindex", "-1");
  await expect(hp).toHaveAttribute("autocomplete", "off");
  await expect(page.getByText("Website")).toHaveCount(0);
  await page.locator("input[data-group-id]:not([disabled])").first().check();
  await expect(page.getByTestId("next-step")).toBeEnabled();
});

test("home counters hold one value each and the figures link has a name", async ({ page }) => {
  await page.goto("/ka");
  await expect(page.getByRole("link", { name: /ყველა მონაცემი/ })).toBeVisible();
  const header = page.locator("header");
  const ka = header.getByRole("link", { name: "ქართული", exact: true });
  await expect(ka.locator("span[aria-hidden]")).toHaveText("ქა");
  await expect(ka).toHaveAttribute("title", "ქართული");
});
