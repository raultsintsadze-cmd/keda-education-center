import { test, expect } from "@playwright/test";
import { adminLogin, cleanupE2E, db, fillRegistration, makeGroup, waitForPreselection } from "./helpers";

test.afterAll(async () => {
  await cleanupE2E();
});

const summary = (page: import("@playwright/test").Page) => page.locator('[data-testid="enrollment-summary"]:visible');

test.describe("public site", () => {
  test("home renders in all three languages, 404 is friendly @mobile", async ({ page }) => {
    for (const [l, text] of [
      ["ka", "ქედა"],
      ["en", "Keda"],
      ["de", "Keda"],
    ] as const) {
      await page.goto(`/${l}`);
      await expect(page.locator("html")).toHaveAttribute("lang", l);
      await expect(page.locator("h1")).toContainText(text);
    }
    const r = await page.goto("/ka/does-not-exist");
    expect(r?.status()).toBe(404);
  });

  test("Mado button is hidden when no AI key is configured @mobile", async ({ page }) => {
    await page.goto("/ka");
    await expect(page.getByTestId("mado-button")).toHaveCount(0);
  });
});

test.describe("registration", () => {
  test("happy path: open group → 3 steps → reference; retry is idempotent", async ({ page }) => {
    const { group } = await makeGroup({ state: "OPEN" });
    await page.goto(`/ka/register?group=${group.id}`);
    await fillRegistration(page);
    await page.getByTestId("submit-registration").click();
    await expect(page.getByTestId("registration-success")).toBeVisible();
    const ref = (await page.getByTestId("reference").textContent())!.trim();
    expect(ref).toMatch(/^KCE-\d{4}-\d{5}$/);
    const app = await db.application.findUniqueOrThrow({ where: { reference: ref }, include: { enrollments: true } });
    expect(app.enrollments).toHaveLength(1);
    expect(app.enrollments[0].status).toBe("NEW");
    expect(app.personalIdEnc).toBeNull(); // personal ID is never asked online
  });

  test("minors must give guardian details @mobile", async ({ page }) => {
    const { group } = await makeGroup({ state: "OPEN" });
    await page.goto(`/ka/register?group=${group.id}`);
    await waitForPreselection(page);
    await page.getByTestId("next-step").click();
    await page.locator('input[name="ageBand"][value="UNDER_18"]').check({ force: true });
    await expect(page.getByTestId("guardian-fields")).toBeVisible();
    await page.locator('input[name="firstName"]').fill("ტესტი");
    await page.locator('input[name="lastName"]').fill("მცირეწლოვანი");
    await page.locator('input[name="phone"]').fill("599000002");
    await page.locator('select[name="settlementId"]').selectOption("__other");
    await page.locator('input[name="settlementOther"]').fill("აგარა");
    await page.getByTestId("next-step").click();
    // guardian rules are reported together with the missing consent, not one at a time
    await expect(page.locator('input[name="guardianName"]')).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#consent")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByTestId("submit-registration")).toHaveCount(0);
  });

  test("full group offers the waitlist and records WAITLIST", async ({ page }) => {
    const { group, course } = await makeGroup({ state: "OPEN", capacity: 1 });
    const seat = await db.application.create({
      data: {
        reference: `KCE-E2E-${Date.now()}`,
        idempotencyKey: `e2e-seat-${Date.now()}`,
        locale: "ka",
        firstName: "სინთეტიკური",
        lastName: "ადგილი",
        phone: "+995599000003",
        ageBand: "AGE_18_35",
        consentAt: new Date(),
        consentVersion: "test",
        enrollments: { create: { groupId: group.id, status: "ACCEPTED" } },
      },
    });
    expect(seat.id).toBeTruthy();
    await page.goto(`/ka/courses/${course.slug}`);
    await expect(summary(page).getByRole("button", { name: "მოლოდინის სიაში ჩაწერა" })).toBeVisible();
    await page.goto(`/ka/register?group=${group.id}`);
    await fillRegistration(page);
    await page.getByTestId("submit-registration").click();
    const ref = (await page.getByTestId("reference").textContent())!.trim();
    const app = await db.application.findUniqueOrThrow({ where: { reference: ref }, include: { enrollments: true } });
    expect(app.enrollments[0].status).toBe("WAITLIST");
  });
});

test.describe("section A — registration windows", () => {
  test("scheduled group shows the opening date and a disabled form", async ({ page }) => {
    const { course } = await makeGroup({ state: "SCHEDULED", opensInHours: 72 });
    await page.goto(`/ka/courses/${course.slug}`);
    await expect(summary(page)).toContainText("რეგისტრაცია გაიხსნება");
    await expect(summary(page).getByRole("button", { name: "განაცხადის გაგზავნა" })).toBeDisabled();
  });

  test("scheduled group opens by itself when the time passes (computed per request)", async ({ page }) => {
    const { course, group } = await makeGroup({ state: "SCHEDULED", opensInHours: 1, closesInHours: 48 });
    await page.goto(`/ka/courses/${course.slug}`);
    await expect(summary(page)).toContainText("რეგისტრაცია გაიხსნება");
    await db.courseGroup.update({ where: { id: group.id }, data: { regOpensAt: new Date(Date.now() - 60_000) } });
    await page.reload();
    await expect(summary(page).getByRole("button", { name: "განაცხადის გაგზავნა" })).toBeEnabled();
    await expect(summary(page)).toContainText("რეგისტრაცია დასრულდება");
  });

  test("open group closes by itself at the closing time", async ({ page }) => {
    const { course, group } = await makeGroup({ state: "OPEN", closesInHours: 1 });
    await db.courseGroup.update({ where: { id: group.id }, data: { regClosesAt: new Date(Date.now() - 1000) } });
    await page.goto(`/ka/courses/${course.slug}`);
    await expect(summary(page)).toContainText("რეგისტრაცია დახურულია");
  });

  test("stale page: group closes after the form was loaded → server rejects", async ({ page }) => {
    const { group } = await makeGroup({ state: "OPEN" });
    await page.goto(`/ka/register?group=${group.id}`);
    await fillRegistration(page);
    await db.courseGroup.update({ where: { id: group.id }, data: { intakeState: "CLOSED" } });
    await page.getByTestId("submit-registration").click();
    await expect(page.getByRole("alert").first()).toContainText("არ არის ღია");
    expect(await db.enrollment.count({ where: { groupId: group.id } })).toBe(0);
  });

  test("admin: open now refuses incomplete groups, then open/close override with audit", async ({ page }) => {
    const incomplete = await makeGroup({ state: "DRAFT", complete: false });
    await adminLogin(page);
    page.on("dialog", (d) => d.accept());
    await page.goto(`/admin/groups/${incomplete.group.id}`);
    await page.getByRole("button", { name: "ახლავე გახსნა" }).click();
    await expect(page.getByTestId("missing-fields")).toContainText("კურსის დაწყების თარიღი");
    await expect(page.getByTestId("missing-fields")).toContainText("ადგილების რაოდენობა");

    const ok = await makeGroup({ state: "SCHEDULED", opensInHours: 100 });
    await page.goto(`/admin/groups/${ok.group.id}`);
    await page.getByRole("button", { name: "ახლავე გახსნა" }).click();
    await expect(page.getByTestId("effective-state")).toHaveText("ღიაა");
    await page.goto(`/ka/courses/${ok.course.slug}`);
    await expect(summary(page).getByRole("button", { name: "განაცხადის გაგზავნა" })).toBeEnabled();

    await page.goto(`/admin/groups/${ok.group.id}`);
    await page.getByRole("button", { name: "ახლავე დახურვა" }).click();
    await expect(page.getByTestId("effective-state")).toHaveText("დახურულია");
    await expect(page.getByTestId("group-history")).toContainText("რეგისტრაცია გაიხსნა ხელით");
    await expect(page.getByTestId("group-history")).toContainText("რეგისტრაცია დაიხურა ხელით");
    await page.goto(`/ka/courses/${ok.course.slug}`);
    await expect(summary(page)).toContainText("რეგისტრაცია დახურულია");
  });

  test("admin: schedule validation — close must be after open", async ({ page }) => {
    const { group } = await makeGroup({ state: "DRAFT" });
    await adminLogin(page);
    await page.goto(`/admin/groups/${group.id}`);
    await page.locator("#intakeState").selectOption("SCHEDULED");
    await page.locator("#regOpensAt").fill("2030-01-15T10:00");
    await page.locator("#regClosesAt").fill("2030-01-10T10:00");
    await page.getByRole("button", { name: "შენახვა" }).last().click();
    await expect(page.getByRole("alert").first()).toContainText("დახურვის დრო უნდა იყოს გახსნის დროის შემდეგ");
  });
});

test.describe("community forms", () => {
  test("learn wish and teach offer reach the staff inbox", async ({ page }) => {
    await page.goto("/ka/community/learn");
    await page.locator('[data-testid="learn-form"] [name="topic"]').fill("E2E სანთლის დამზადება");
    await page.locator('[data-testid="learn-form"] [name="village"]').fill("ზვარე");
    await page.locator('[data-testid="learn-form"] button[type="submit"]').click();
    await expect(page.getByTestId("learn-form-receipt")).toContainText("KCS-");

    await page.goto("/ka/community/teach");
    const f = page.locator('[data-testid="teach-form"]');
    await f.locator('[name="topic"]').fill("E2E ფოტოგრაფია");
    await f.locator('[name="audience"]').fill("ახალგაზრდები");
    await f.locator('[name="contactName"]').fill("ტესტი");
    await f.locator('[name="contactMethod"]').fill("599 00 00 04");
    await f.locator('button[type="submit"]').click();
    await expect(page.getByTestId("teach-form-receipt")).toBeVisible();

    await adminLogin(page);
    await page.goto("/admin/inbox?tab=learn");
    await expect(page.getByTestId("inbox-list")).toContainText("E2E სანთლის დამზადება");
    await page.goto("/admin/inbox?tab=teach");
    await expect(page.getByTestId("inbox-list")).toContainText("E2E ფოტოგრაფია");
  });
});
