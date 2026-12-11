import "server-only";
import { del, put } from "@vercel/blob";
import { db } from "./db";
import { processImage } from "./image-process";
import { tr } from "./i18n-text";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/heic", "image/heif"];
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

/** Processes one photo and stores the three renditions in Blob under courses/<slug>/. */
export async function uploadCoursePhoto(slug: string, file: File) {
  if (!ACCEPTED.includes(file.type) && !/\.(jfif|heic|heif)$/i.test(file.name)) throw new Error("ფაილის ტიპი დაუშვებელია (JPG, PNG, WebP, AVIF, HEIC).");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("ფაილი 15 MB-ზე დიდია.");
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error("BLOB_READ_WRITE_TOKEN არ არის დაყენებული.");
  const p = await processImage(Buffer.from(await file.arrayBuffer()));
  const base = `courses/${slug}/${p.hash.slice(0, 16)}`;
  const opts = { access: "public" as const, addRandomSuffix: true, cacheControlMaxAge: 31536000 };
  const [full, thumb, avif] = await Promise.all([
    put(`${base}-1600.webp`, p.full, { ...opts, contentType: "image/webp" }),
    put(`${base}-400.webp`, p.thumb, { ...opts, contentType: "image/webp" }),
    p.avif ? put(`${base}-1600.avif`, p.avif, { ...opts, contentType: "image/avif" }) : Promise.resolve(null),
  ]);
  return { url: full.url, thumbUrl: thumb.url, avifUrl: avif?.url ?? null, width: p.width, height: p.height, blurDataUrl: p.blurDataUrl, sourceHash: p.hash };
}

/** Removes a photo's files from Blob. Failures are ignored: the DB row is what the site reads. */
export async function deleteCoursePhotoFiles(m: { url: string; thumbUrl: string; avifUrl: string | null }) {
  try {
    await del([m.url, m.thumbUrl, ...(m.avifUrl ? [m.avifUrl] : [])]);
  } catch {}
}

export interface PublicPhoto {
  id: string;
  url: string;
  thumbUrl: string;
  width: number;
  height: number;
  blurDataUrl: string | null;
  alt: string;
}

export function publicPhoto(m: { id: string; url: string; thumbUrl: string; width: number; height: number; blurDataUrl: string | null; alt: unknown }, locale: string): PublicPhoto {
  return { id: m.id, url: m.url, thumbUrl: m.thumbUrl, width: m.width, height: m.height, blurDataUrl: m.blurDataUrl, alt: tr(m.alt as never, locale) };
}

/** The photo chosen for the home page hero, if it still exists and has consent. */
export async function getHeroPhoto(mediaId: string, locale: string): Promise<PublicPhoto | null> {
  if (!mediaId) return null;
  const m = await db.courseMedia.findFirst({ where: { id: mediaId, consentConfirmed: true, course: { published: true } } });
  return m ? publicPhoto(m, locale) : null;
}
