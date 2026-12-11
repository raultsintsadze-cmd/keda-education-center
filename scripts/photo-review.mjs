// Inventory of course photos in ./media for the review sheet. Read-only on the originals.
// Writes review/thumbs/*.webp (rotated, no metadata) and review/photos.json. Both are gitignored.
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const FOLDERS = {
  "ინგლისური ენის კურსი": "inglisuri-ena",
  "მათემატიკის კურსი": "matematika",
  "ქართული ენის კურსი": "qartuli-ena",
  "ქსოვის კურსი": "qsova",
  "ჯვარედინი ქარგვის კურსი": "jvaredini-qargva",
};
const IMAGE = /\.(jpe?g|jfif|png|heic|heif|webp)$/i;
const VIDEO = /\.(mp4|mov|avi|mkv|3gp|webm|m4v)$/i;

fs.mkdirSync("review/thumbs", { recursive: true });
const seen = new Map();
const out = [];
const skipped = [];

/** Variance of a 3×3 Laplacian on an 800px greyscale copy: low = blurry. */
async function sharpness(buf) {
  const { data, info } = await sharp(buf).rotate().resize({ width: 800, withoutEnlargement: true }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  let sum = 0, sq = 0, n = 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const v = 4 * data[i] - data[i - 1] - data[i + 1] - data[i - w] - data[i + w];
      sum += v; sq += v * v; n++;
    }
  const mean = sum / n;
  return sq / n - mean * mean;
}

for (const [folder, slug] of Object.entries(FOLDERS)) {
  const dir = path.join("media", folder);
  if (!fs.existsSync(dir)) { skipped.push({ file: dir, reason: "folder missing" }); continue; }
  const files = fs.readdirSync(dir).sort();
  let n = 0;
  for (const name of files) {
    const file = path.join(dir, name);
    if (VIDEO.test(name)) { skipped.push({ file, reason: "video" }); continue; }
    if (!IMAGE.test(name)) { skipped.push({ file, reason: "not an image" }); continue; }
    const buf = fs.readFileSync(file);
    const hash = crypto.createHash("sha256").update(buf).digest("hex");
    if (seen.has(hash)) { skipped.push({ file, reason: `duplicate of ${seen.get(hash)}` }); continue; }
    let meta;
    try { meta = await sharp(buf).metadata(); } catch (e) { skipped.push({ file, reason: `unreadable: ${e.message}` }); continue; }
    const id = `${slug}-${String(++n).padStart(2, "0")}`;
    seen.set(hash, id);
    const rotated = meta.orientation && meta.orientation >= 5;
    const width = rotated ? meta.height : meta.width;
    const height = rotated ? meta.width : meta.height;
    const stats = await sharp(buf).rotate().greyscale().stats();
    const luminance = Math.round(stats.channels[0].mean);
    const lap = Math.round(await sharpness(buf));
    await sharp(buf).rotate().resize({ width: 480, height: 480, fit: "inside" }).webp({ quality: 70 }).toFile(`review/thumbs/${id}.webp`);
    out.push({
      id, slug, folder, name, bytes: buf.length, hash: hash.slice(0, 12), format: meta.format, width, height,
      exif: Boolean(meta.exif), gps: Boolean(meta.exif && buf.includes(Buffer.from("GPS"))), luminance, sharpness: lap,
    });
  }
}
fs.writeFileSync("review/photos.json", JSON.stringify({ photos: out, skipped }, null, 2));
for (const p of out) console.log(p.id.padEnd(22), `${p.width}x${p.height}`.padEnd(10), `L=${p.luminance}`.padEnd(6), `S=${p.sharpness}`.padEnd(8), p.gps ? "GPS" : "   ", p.name);
for (const s of skipped) console.log("SKIP", s.reason, s.file);
