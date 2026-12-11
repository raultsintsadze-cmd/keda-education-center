import { test, expect } from "@playwright/test";
import sharp from "sharp";
import fs from "node:fs";
import { adminLogin, cleanupE2E, db, makeGroup } from "./helpers";

// Admin course photos: upload (consent off by default), not public until consent, alt text, cover,
// public cover + gallery + lightbox, metadata stripped, delete. Synthetic image only; removed afterwards.

test.afterAll(async () => {
  await cleanupE2E();
});

test("admin uploads a photo; it goes public only with consent; metadata is stripped; delete removes it", async ({ page }) => {
  test.setTimeout(180_000);
  const { course } = await makeGroup({ state: "OPEN" });
  fs.mkdirSync("test-results", { recursive: true });
  const file = `test-results/e2e-photo-${course.slug}.jpg`;
  // 2400×1600, sideways (orientation 6), with camera make and GPS in EXIF.
  await sharp({ create: { width: 2400, height: 1600, channels: 3, background: { r: 30, g: 110, b: 90 } } })
    .jpeg()
    .withMetadata({ orientation: 6, exif: { IFD0: { Make: "E2EPhone" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "41/1 36/1 0/1" } } })
    .toFile(file);

  await adminLogin(page);
  await page.goto(`/admin/courses/${course.id}`);
  await page.locator("#photo-files").setInputFiles(file);
  await page.getByRole("button", { name: "ატვირთვა", exact: true }).click();
  await expect(page.getByText(/✓ ატვირთულია/)).toBeVisible({ timeout: 60_000 });

  const m = await db.courseMedia.findFirstOrThrow({ where: { courseId: course.id } });
  expect(m.consentConfirmed).toBe(false);
  // Portrait after auto-rotation; the browser shrank it to max 2400px, the server to 1600px wide.
  expect(m.height).toBeGreaterThan(m.width);
  const stored = Buffer.from(await (await fetch(m.url)).arrayBuffer());
  const meta = await sharp(stored).metadata();
  expect(meta.format).toBe("webp");
  expect(Boolean(meta.exif || meta.xmp)).toBe(false);
  expect(stored.includes(Buffer.from("E2EPhone"))).toBe(false);

  // Without consent the public page shows no photo.
  await page.goto(`/ka/courses/${course.slug}`);
  await expect(page.getByRole("button", { name: /ფოტოს გადიდება/ })).toHaveCount(0);

  // Staff add alt text and confirm consent.
  await page.goto(`/admin/courses/${course.id}`);
  await expect(page.getByText("არ ჩანს საიტზე — თანხმობა არ არის მონიშნული")).toBeVisible();
  await page.locator("#p0-alt\\.ka").fill("სატესტო ფოტო: მწვანე ფონი");
  await page.getByLabel("თანხმობა დადასტურებულია", { exact: true }).first().check();
  await page.getByRole("button", { name: "შენახვა" }).nth(1).click();
  await page.waitForURL(/ok=photo/);
  await expect(page.getByText("არ ჩანს საიტზე — თანხმობა არ არის მონიშნული")).toHaveCount(0);
  await page.getByRole("button", { name: "ყდად დაყენება" }).click();
  // The URL already carries ok=photo from the save, so wait on the stored state instead.
  await expect.poll(async () => (await db.courseMedia.findUniqueOrThrow({ where: { id: m.id } })).isCover, { timeout: 15_000 }).toBe(true);

  // Public: cover image + gallery thumbnail + keyboard-accessible lightbox.
  await page.goto(`/ka/courses/${course.slug}`);
  await expect(page.getByRole("img", { name: "სატესტო ფოტო: მწვანე ფონი" }).first()).toBeVisible();
  const thumb = page.getByRole("button", { name: "ფოტოს გადიდება: სატესტო ფოტო: მწვანე ფონი" });
  await thumb.click();
  await expect(page.locator("dialog.lightbox")).toHaveAttribute("open", "");
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.lightbox")).not.toHaveAttribute("open", "");
  await expect(thumb).toBeFocused();

  // Delete.
  await page.goto(`/admin/courses/${course.id}`);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "წაშლა" }).click();
  await page.waitForURL(/ok=photo-deleted/);
  expect(await db.courseMedia.count({ where: { courseId: course.id } })).toBe(0);
  const audit = await db.auditLog.findMany({ where: { entity: "CourseMedia", entityId: m.id }, select: { action: true } });
  expect(audit.map((a) => a.action)).toEqual(expect.arrayContaining(["media.upload", "media.update", "media.cover", "media.delete"]));
});
