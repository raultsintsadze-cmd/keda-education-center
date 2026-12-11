/**
 * Course photo processing, shared by the admin upload and the one-off import script.
 * Every output is re-encoded from pixels only: auto-rotated from EXIF, then ALL metadata
 * (EXIF, GPS, XMP, ICC beyond sRGB) is dropped, because sharp writes none unless asked.
 */
import sharp from "sharp";
import crypto from "node:crypto";

export const FULL_WIDTH = 1600;
export const THUMB_WIDTH = 400;
export const QUALITY = 80;

export interface ProcessedImage {
  hash: string; // sha256 of the original bytes
  width: number; // of the full-size output
  height: number;
  full: Buffer; // WebP, max 1600px wide
  avif: Buffer | null; // AVIF, same size (null if the platform's sharp lacks AVIF)
  thumb: Buffer; // WebP, 400px wide
  blurDataUrl: string; // ~16px WebP as a data URL
}

export async function processImage(input: Buffer): Promise<ProcessedImage> {
  const hash = crypto.createHash("sha256").update(input).digest("hex");
  // .rotate() with no argument applies the EXIF orientation; output carries no metadata.
  const base = sharp(input, { failOn: "error" }).rotate().toColourspace("srgb");
  const full = await base
    .clone()
    .resize({ width: FULL_WIDTH, withoutEnlargement: true })
    .webp({ quality: QUALITY })
    .toBuffer({ resolveWithObject: true });
  let avif: Buffer | null = null;
  try {
    avif = await base.clone().resize({ width: FULL_WIDTH, withoutEnlargement: true }).avif({ quality: 55, effort: 4 }).toBuffer();
  } catch {
    avif = null;
  }
  const thumb = await base.clone().resize({ width: THUMB_WIDTH, withoutEnlargement: true }).webp({ quality: QUALITY }).toBuffer();
  const tiny = await base.clone().resize({ width: 16 }).webp({ quality: 40 }).toBuffer();
  return {
    hash,
    width: full.info.width,
    height: full.info.height,
    full: full.data,
    avif,
    thumb,
    blurDataUrl: `data:image/webp;base64,${tiny.toString("base64")}`,
  };
}

/** True if the buffer still carries EXIF/XMP/ICC metadata (used by tests and the import check). */
export async function hasMetadata(buf: Buffer): Promise<boolean> {
  const m = await sharp(buf).metadata();
  return Boolean(m.exif || m.xmp || m.iptc);
}
