/**
 * Build-time translation check.
 * - Fails if any key used in en/de, or referenced in source via t("..."), is missing from ka (the source language).
 * - Fails if en/de miss keys present in ka (every public page must be fully translated).
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

type Tree = { [k: string]: string | Tree };
const load = (l: string) => JSON.parse(readFileSync(path.join("messages", `${l}.json`), "utf8")) as Tree;

function flatten(t: Tree, prefix = ""): string[] {
  return Object.entries(t).flatMap(([k, v]) => (typeof v === "string" ? [prefix + k] : flatten(v, `${prefix}${k}.`)));
}

const ka = new Set(flatten(load("ka")));
let failed = false;

for (const l of ["en", "de"]) {
  const keys = new Set(flatten(load(l)));
  for (const k of keys) if (!ka.has(k)) { console.error(`✗ ${l}: key "${k}" missing in ka`); failed = true; }
  for (const k of ka) if (!keys.has(k)) { console.error(`✗ ${l}: missing translation for "${k}"`); failed = true; }
}

// Static keys referenced in source: useTranslations("ns") / getTranslations("ns") + t("key").
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    if (p.includes(`${path.sep}admin`) || p.includes("generated")) return [];
    return statSync(p).isDirectory() ? walk(p) : /\.(tsx?)$/.test(f) ? [p] : [];
  });
}
for (const file of walk("src")) {
  const src = readFileSync(file, "utf8");
  const ns = [...src.matchAll(/(?:useTranslations|getTranslations)\(\s*(?:\{[^}]*namespace:\s*)?"([\w.]+)"/g)].map((m) => m[1]);
  if (ns.length !== 1) continue; // only check unambiguous files
  for (const m of src.matchAll(/\bt\(\s*"([\w.]+)"/g)) {
    const key = `${ns[0]}.${m[1]}`;
    if (!ka.has(key) && ![...ka].some((k) => k.startsWith(key + "."))) {
      console.error(`✗ ${file}: "${key}" not found in messages/ka.json`);
      failed = true;
    }
  }
}

if (failed) process.exit(1);
console.log(`✓ i18n: ${ka.size} keys, ka/en/de consistent`);
