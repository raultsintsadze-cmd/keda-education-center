import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import bcrypt from "bcryptjs";
import type { Page } from "@playwright/test";

config({ path: ".env.development.local", quiet: true });
if (/neondb\?/.test(process.env.DATABASE_URL ?? "")) throw new Error("Refusing to run e2e tests against the production database");

export const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const HOUR = 36e5;
let n = 0;

/** Creates a published course with one group in the requested state. All data is synthetic and tagged E2E. */
export async function makeGroup(opts: {
  state: "DRAFT" | "SCHEDULED" | "OPEN" | "CLOSED";
  opensInHours?: number;
  closesInHours?: number;
  capacity?: number | null;
  complete?: boolean;
  minGrade?: number;
  maxGrade?: number;
}) {
  const tag = `e2e-${Date.now().toString(36)}-${n++}`;
  const complete = opts.complete ?? true;
  const course = await db.course.create({
    data: {
      slug: tag,
      type: "FREE",
      audiences: ["EVERYONE"],
      title: { ka: `E2E კურსი ${tag}`, en: `E2E course ${tag}`, de: `E2E Kurs ${tag}` },
      summary: { ka: "სატესტო კურსი" },
      published: true,
      sortOrder: 999,
      groups: {
        create: {
          label: { ka: `E2E ჯგუფი ${tag}`, en: `E2E group ${tag}` },
          intakeState: opts.state,
          regOpensAt: opts.opensInHours != null ? new Date(Date.now() + opts.opensInHours * HOUR) : null,
          regClosesAt: opts.closesInHours != null ? new Date(Date.now() + opts.closesInHours * HOUR) : null,
          capacity: complete ? (opts.capacity === undefined ? 10 : opts.capacity) : null,
          startDate: complete ? new Date(Date.now() + 30 * 24 * HOUR) : null,
          timetable: complete ? { ka: "ორშ/ოთხ 16:00–17:30", en: "Mon/Wed 16:00–17:30" } : undefined,
          minGrade: opts.minGrade,
          maxGrade: opts.maxGrade,
        },
      },
    },
    include: { groups: true },
  });
  return { course, group: course.groups[0], tag };
}

export async function cleanupE2E() {
  const courses = await db.course.findMany({ where: { slug: { startsWith: "e2e-" } }, select: { id: true } });
  const ids = courses.map((c) => c.id);
  const groups = await db.courseGroup.findMany({ where: { courseId: { in: ids } }, select: { id: true } });
  const gids = groups.map((g) => g.id);
  const apps = await db.enrollment.findMany({ where: { groupId: { in: gids } }, select: { applicationId: true } });
  await db.application.deleteMany({ where: { id: { in: apps.map((a) => a.applicationId) } } });
  await db.auditLog.deleteMany({ where: { entityId: { in: gids } } });
  await db.courseGroup.deleteMany({ where: { id: { in: gids } } });
  await db.course.deleteMany({ where: { id: { in: ids } } });
  await db.communitySubmission.deleteMany({ where: { topic: { startsWith: "E2E" } } });
  // Manual registrations are made from the admin panel and tagged by last name.
  await db.application.deleteMany({ where: { lastName: { startsWith: "E2E" } } });
  await db.user.updateMany({ where: { email: "e2e-staff@example.test" }, data: { active: false } });
}

export async function fillRegistration(
  page: Page,
  opts: { minor?: boolean; firstName?: string; lastName?: string; phone?: string; extraGroupIds?: string[] } = {},
) {
  await waitForPreselection(page);
  for (const id of opts.extraGroupIds ?? []) await page.locator(`input[data-group-id="${id}"]`).check();
  await page.getByTestId("next-step").click();
  await page.locator('input[name="firstName"]').fill(opts.firstName ?? "ტესტი");
  await page.locator('input[name="lastName"]').fill(opts.lastName ?? `სინთეტიკური${Date.now() % 100000}`);
  await page.locator('input[name="phone"]').fill(opts.phone ?? `5${String(Date.now()).slice(-8)}`);
  await page.locator(`input[name="ageBand"][value="${opts.minor ? "UNDER_18" : "AGE_18_35"}"]`).check({ force: true });
  if (opts.minor) {
    await page.locator('input[name="guardianName"]').fill("მშობელი ტესტი");
    await page.locator('input[name="guardianPhone"]').fill("599000001");
    await page.locator('input[name="guardianConsent"]').check();
  }
  await page.locator('select[name="settlementId"]').selectOption("__other");
  await page.locator('input[name="settlementOther"]').fill("აგარა");
  await page.locator("#consent").check();
  await page.getByTestId("next-step").click();
  await page.getByTestId("submit-registration").waitFor();
}

/** ?group= is applied after hydration; wait for it before using the form. */
export async function waitForPreselection(page: Page) {
  await page.locator("input[data-group-id]:checked").first().waitFor({ state: "attached" });
}

export async function adminLogin(page: Page) {
  await loginAs(page, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
}

export async function loginAs(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.getByLabel("ელფოსტა").fill(email);
  await page.getByLabel("პაროლი").fill(password);
  await page.getByRole("button", { name: "შესვლა" }).click();
  await page.waitForURL(/\/admin$/);
}

export const STAFF_EMAIL = "e2e-staff@example.test";

/** A synthetic STAFF account (role restrictions test). Password is generated per run and never stored. */
export async function makeStaff() {
  const password = `e2e-${Math.random().toString(36).slice(2)}-${Date.now()}`;
  const passwordHash = await bcrypt.hash(password, 10);
  await db.user.upsert({
    where: { email: STAFF_EMAIL },
    create: { email: STAFF_EMAIL, name: "E2E თანამშრომელი", role: "STAFF", passwordHash, active: true },
    update: { passwordHash, active: true, role: "STAFF", failedLogins: 0, lockedUntil: null },
  });
  return { email: STAFF_EMAIL, password };
}
