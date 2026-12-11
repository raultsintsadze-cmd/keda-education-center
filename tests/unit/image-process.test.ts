import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { hasMetadata, processImage } from "../../src/lib/image-process";

/** A 3000×2000 JPEG stored sideways (EXIF orientation 6) with a GPS position in its EXIF. */
async function phonePhoto() {
  return sharp({ create: { width: 3000, height: 2000, channels: 3, background: { r: 200, g: 120, b: 60 } } })
    .jpeg()
    .withMetadata({ orientation: 6, exif: { IFD0: { Make: "TestPhone" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "41/1 36/1 0/1" } } })
    .toBuffer();
}

describe("course photo processing", () => {
  it("rotates from EXIF, resizes and strips all metadata", async () => {
    const src = await phonePhoto();
    expect(await hasMetadata(src)).toBe(true);
    const out = await processImage(src);
    // Orientation 6 = rotated 90°: a 3000×2000 landscape file is really a 2000×3000 portrait photo.
    expect(out.width).toBe(1600);
    expect(out.height).toBe(2400);
    for (const b of [out.full, out.thumb, ...(out.avif ? [out.avif] : [])]) {
      expect(await hasMetadata(b)).toBe(false);
      expect(b.includes(Buffer.from("GPS"))).toBe(false);
      expect(b.includes(Buffer.from("TestPhone"))).toBe(false);
    }
    expect((await sharp(out.full).metadata()).format).toBe("webp");
    expect((await sharp(out.thumb).metadata()).width).toBe(400);
    expect(out.blurDataUrl.startsWith("data:image/webp;base64,")).toBe(true);
    expect(out.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("never enlarges small photos", async () => {
    const small = await sharp({ create: { width: 800, height: 600, channels: 3, background: "#888" } }).jpeg().toBuffer();
    const out = await processImage(small);
    expect(out.width).toBe(800);
  });
});
