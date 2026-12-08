export const locales = ["ka", "en", "de"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ka";

export type I18nText = Partial<Record<Locale, string>>;

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (locales as readonly string[]).includes(v);
}

/** Pick the text for a locale, falling back to Georgian. */
export function tr(value: unknown, locale: string): string {
  if (!value || typeof value !== "object") return typeof value === "string" ? value : "";
  const v = value as I18nText;
  const l = isLocale(locale) ? locale : "ka";
  return (v[l] && v[l]!.trim()) || v.ka || v.en || v.de || "";
}

/** True when the given locale has no own text (falls back to ka). */
export function isMissing(value: unknown, locale: Locale): boolean {
  if (!value || typeof value !== "object") return true;
  const v = value as I18nText;
  return !v[locale] || !v[locale]!.trim();
}

export function lines(value: unknown, locale: string): string[] {
  return tr(value, locale)
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export const localeNames: Record<Locale, string> = { ka: "ქართული", en: "English", de: "Deutsch" };
export const intlLocale: Record<Locale, string> = { ka: "ka-GE", en: "en-GB", de: "de-DE" };
