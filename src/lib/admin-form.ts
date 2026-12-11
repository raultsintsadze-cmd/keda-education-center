import "server-only";
import type { I18nText } from "./i18n-text";

export function str(fd: FormData, key: string): string | null {
  const v = fd.get(key);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

export function int(fd: FormData, key: string): number | null {
  const v = str(fd, key);
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : null;
}

export function bool(fd: FormData, key: string): boolean {
  const v = fd.get(key);
  return v === "on" || v === "true" || v === "1";
}

/** Reads `${key}.ka`, `${key}.en`, `${key}.de`. Returns null if all empty. */
export function i18n(fd: FormData, key: string): I18nText | null {
  const out: I18nText = {};
  for (const l of ["ka", "en", "de"] as const) {
    const v = fd.get(`${key}.${l}`);
    if (typeof v === "string" && v.trim()) out[l] = v.trim();
  }
  return Object.keys(out).length ? out : null;
}

/**
 * Georgian → Latin slugs, one documented scheme for the whole site:
 * ქ→q, კ→k, ყ→y, ფ→f, პ→p, თ/ტ→t, ჩ/ჭ→ch, ც/წ→ts, ხ→kh, ღ→gh, შ→sh, ჟ→zh, ძ→dz, ჯ→j, ჰ→h.
 */
export function slugify(s: string): string {
  const map: Record<string, string> = {
    ა: "a", ბ: "b", გ: "g", დ: "d", ე: "e", ვ: "v", ზ: "z", თ: "t", ი: "i", კ: "k", ლ: "l", მ: "m", ნ: "n", ო: "o", პ: "p", ჟ: "zh",
    რ: "r", ს: "s", ტ: "t", უ: "u", ფ: "f", ქ: "q", ღ: "gh", ყ: "y", შ: "sh", ჩ: "ch", ც: "ts", ძ: "dz", წ: "ts", ჭ: "ch", ხ: "kh", ჯ: "j", ჰ: "h",
  };
  return s
    .toLowerCase()
    .split("")
    .map((ch) => map[ch] ?? ch)
    .join("")
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}
