import "server-only";
import { put } from "@vercel/blob";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const DOC_TYPES = [...IMAGE_TYPES, "application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/msword"];

/** Upload a file from an admin form to Vercel Blob. Returns null when no file was chosen. */
export async function uploadFromForm(fd: FormData, key: string, folder: string, kind: "image" | "document" = "image"): Promise<string | null> {
  const f = fd.get(key);
  if (!(f instanceof File) || f.size === 0) return null;
  const allowed = kind === "image" ? IMAGE_TYPES : DOC_TYPES;
  if (!allowed.includes(f.type)) throw new Error("ფაილის ტიპი დაუშვებელია.");
  if (f.size > 10 * 1024 * 1024) throw new Error("ფაილი 10 MB-ზე დიდია.");
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error("BLOB_READ_WRITE_TOKEN არ არის დაყენებული.");
  const safe = f.name.replace(/[^\w.-]+/g, "_").slice(-80);
  const blob = await put(`${folder}/${safe}`, f, { access: "public", addRandomSuffix: true, contentType: f.type });
  return blob.url;
}
