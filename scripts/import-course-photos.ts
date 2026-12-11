/**
 * One-off import of the course photos approved on 2026-12-11 (review sheet IDs).
 * Processes the originals in ./media (never committed), uploads WebP/AVIF/thumbnail renditions
 * to Vercel Blob at stable paths, and prints the SQL for a guarded data migration, so the
 * production database is filled by `prisma migrate deploy` on Vercel and never touched from here.
 *
 *   npx tsx scripts/import-course-photos.ts > review/course-photos.sql
 *
 * Consent: written parental/participant consent exists for every photo in ./media (confirmed by
 * the center), so consentConfirmed = true for these rows.
 */
import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local", quiet: true });

import fs from "node:fs";
import path from "node:path";
import { put } from "@vercel/blob";
import { hasMetadata, processImage } from "../src/lib/image-process";

type Alt = { ka: string; en: string; de: string };
interface Approved { id: string; slug: string; folder: string; file: string; cover: boolean; alt: Alt }

const reviewed: { photos: { id: string; slug: string; folder: string; name: string }[] } = JSON.parse(fs.readFileSync("review/photos.json", "utf8"));
const byId = new Map(reviewed.photos.map((p) => [p.id, p]));

// Approved order per course: cover first, then the gallery in the suggested order.
const approved: [string, boolean, Alt][] = [
  ["inglisuri-ena-03", true, { ka: "ინგლისური ენის გაკვეთილი: მსმენელები სამუშაო ფურცლებზე წერენ", en: "English lesson: learners writing on worksheets", de: "Englischunterricht: Lernende schreiben auf Arbeitsblättern" }],
  ["inglisuri-ena-01", false, { ka: "ინგლისური ენის გაკვეთილი საკლასო ოთახში, მასწავლებელი პროექტორთან", en: "English lesson in the classroom, with the teacher at the projector", de: "Englischunterricht im Kursraum, die Lehrkraft am Beamer" }],
  ["matematika-02", true, { ka: "მათემატიკის გაკვეთილი: მასწავლებელი დაფასთან გრაფიკებს ხსნის", en: "Maths lesson: the teacher explains graphs at the flip chart", de: "Mathematikunterricht: Die Lehrkraft erklärt Graphen am Flipchart" }],
  ["matematika-01", false, { ka: "მათემატიკის გაკვეთილი: მსმენელები მასწავლებლის ახსნას უსმენენ", en: "Maths lesson: learners follow the teacher's explanation", de: "Mathematikunterricht: Lernende folgen der Erklärung der Lehrkraft" }],
  ["qartuli-ena-04", true, { ka: "ქართული ენის მეცადინეობა: მსმენელები კალმით წერენ დავალებას", en: "Georgian language class: learners writing an exercise with pens", de: "Georgischkurs: Lernende schreiben eine Übung mit dem Stift" }],
  ["qartuli-ena-02", false, { ka: "ქართული ენის მეცადინეობა სავსე საკლასო ოთახში", en: "Georgian language class in a full classroom", de: "Georgischkurs in einem vollen Kursraum" }],
  ["qartuli-ena-03", false, { ka: "მსმენელები მერხებთან წერით დავალებას ასრულებენ", en: "Learners working on a written task at their desks", de: "Lernende bearbeiten an ihren Tischen eine schriftliche Aufgabe" }],
  ["qartuli-ena-05", false, { ka: "ორი მსმენელი წერს ცენტრის საკლასო ოთახში", en: "Two learners writing in the center's classroom", de: "Zwei Lernende schreiben im Kursraum des Zentrums" }],
  ["qartuli-ena-01", false, { ka: "ქართული ენის მეცადინეობა: მსმენელები წერით სამუშაოზე", en: "Georgian language class: learners doing written work", de: "Georgischkurs: Lernende bei einer schriftlichen Arbeit" }],
  ["qsova-02", true, { ka: "ქსოვის წრე: ხელები ჩხირებით ქსოვენ, მაგიდაზე ფერადი ძაფია", en: "Knitting circle: hands knitting with needles, colourful yarn on the table", de: "Strickrunde: Hände stricken mit Nadeln, bunte Wolle auf dem Tisch" }],
  ["jvaredini-qargva-01", true, { ka: "ჯვარედინი ქარგვა: ხელები ტილოს ჩანთაზე ნახატს ქარგავენ", en: "Cross-stitch: hands embroidering a design onto a canvas tote bag", de: "Kreuzstich: Hände sticken ein Motiv auf eine Stofftasche" }],
  ["jvaredini-qargva-02", false, { ka: "ქარგვის მეცადინეობა: მონაწილეები მაგიდასთან, ინსტრუქტორი ეხმარება", en: "Embroidery class: participants at the table, the instructor helping", de: "Stickkurs: Teilnehmende am Tisch, die Kursleitung hilft" }],
  ["jvaredini-qargva-03", false, { ka: "მონაწილეები ქარგავენ, მაგიდაზე ფერადი ძაფებია", en: "Participants embroidering, with coloured threads on the table", de: "Teilnehmende sticken, bunte Fäden liegen auf dem Tisch" }],
];
const HERO = "jvaredini-qargva-01";

const sql = (s: string) => `'${s.replace(/'/g, "''")}'`;
const items: Approved[] = approved.map(([id, cover, alt]) => {
  const p = byId.get(id);
  if (!p) throw new Error(`Unknown photo id ${id}`);
  return { id, slug: p.slug, folder: p.folder, file: p.name, cover, alt };
});

const order = new Map<string, number>();
const out: string[] = [
  "-- Approved course photos (2026-12-11). Files are in Vercel Blob; originals are not in git.",
  "-- Guarded: rows are added only if missing, for courses that exist.",
];
for (const it of items) {
  const buf = fs.readFileSync(path.join("media", it.folder, it.file));
  const img = await processImage(buf);
  for (const b of [img.full, img.thumb, ...(img.avif ? [img.avif] : [])]) if (await hasMetadata(b)) throw new Error(`metadata left in ${it.id}`);
  const base = `courses/${it.slug}/${it.id}`;
  const opts = { access: "public" as const, addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 31536000 };
  const [full, thumb, avif] = await Promise.all([
    put(`${base}-1600.webp`, img.full, { ...opts, contentType: "image/webp" }),
    put(`${base}-400.webp`, img.thumb, { ...opts, contentType: "image/webp" }),
    img.avif ? put(`${base}-1600.avif`, img.avif, { ...opts, contentType: "image/avif" }) : Promise.resolve(null),
  ]);
  const n = order.get(it.slug) ?? 0;
  order.set(it.slug, n + 1);
  const seedKey = `photo-${it.id}`;
  out.push(
    `INSERT INTO "CourseMedia" ("id","courseId","url","avifUrl","thumbUrl","width","height","blurDataUrl","alt","isCover","sortOrder","consentConfirmed","sourceHash","seedKey","updatedAt")
SELECT ${sql(`cm-${it.id}`)}, c."id", ${sql(full.url)}, ${avif ? sql(avif.url) : "NULL"}, ${sql(thumb.url)}, ${img.width}, ${img.height}, ${sql(img.blurDataUrl)}, ${sql(JSON.stringify(it.alt))}::jsonb, ${it.cover}, ${n}, true, ${sql(img.hash)}, ${sql(seedKey)}, CURRENT_TIMESTAMP
FROM "Course" c WHERE c."slug" = ${sql(it.slug)}
ON CONFLICT ("seedKey") DO NOTHING;`,
  );
  console.error(`${it.id.padEnd(22)} ${img.width}x${img.height}  webp ${(img.full.length / 1024).toFixed(0)} KB  thumb ${(img.thumb.length / 1024).toFixed(0)} KB  avif ${img.avif ? (img.avif.length / 1024).toFixed(0) + " KB" : "—"}`);
}
out.push(
  `-- Home page hero photo (hands embroidering). Kept if staff already chose another.`,
  `INSERT INTO "Setting" ("key","value","updatedAt") SELECT 'heroMediaId', to_jsonb(${sql(`cm-${HERO}`)}::text), CURRENT_TIMESTAMP
WHERE EXISTS (SELECT 1 FROM "CourseMedia" WHERE "id" = ${sql(`cm-${HERO}`)})
ON CONFLICT ("key") DO NOTHING;`,
);
console.log(out.join("\n"));
