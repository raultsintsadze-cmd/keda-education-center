import { intlLocale, isLocale } from "./i18n-text";

export const TZ = "Asia/Tbilisi";

const kaMonthsGen = [
  "იანვარს", "თებერვალს", "მარტს", "აპრილს", "მაისს", "ივნისს",
  "ივლისს", "აგვისტოს", "სექტემბერს", "ოქტომბერს", "ნოემბერს", "დეკემბერს",
];
const kaMonths = [
  "იანვარი", "თებერვალი", "მარტი", "აპრილი", "მაისი", "ივნისი",
  "ივლისი", "აგვისტო", "სექტემბერი", "ოქტომბერი", "ნოემბერი", "დეკემბერი",
];

function parts(d: Date) {
  const f = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: string) => f.find((p) => p.type === t)?.value ?? "";
  return { y: +get("year"), m: +get("month"), d: +get("day"), hh: get("hour"), mm: get("minute") };
}

/** "15 იანვარს, 10:00" (dative, used in "რეგისტრაცია გაიხსნება ..."). */
export function formatDateTimeLong(d: Date, locale: string, dative = false): string {
  const p = parts(d);
  if (locale === "ka" || !isLocale(locale)) {
    return `${p.d} ${(dative ? kaMonthsGen : kaMonths)[p.m - 1]}, ${p.hh}:${p.mm}`;
  }
  return new Intl.DateTimeFormat(intlLocale[locale], {
    timeZone: TZ, day: "numeric", month: "long", hour: "2-digit", minute: "2-digit",
  }).format(d);
}

export function formatDate(d: Date | null | undefined, locale: string): string {
  if (!d) return "";
  const p = parts(d);
  if (locale === "ka" || !isLocale(locale)) return `${p.d} ${kaMonths[p.m - 1]} ${p.y}`;
  return new Intl.DateTimeFormat(intlLocale[locale], { timeZone: TZ, day: "numeric", month: "long", year: "numeric" }).format(d);
}

/** Tbilisi has no DST: always UTC+4. Convert "YYYY-MM-DDTHH:mm" local input to a Date. */
export function fromTbilisiInput(v: string | null | undefined): Date | null {
  if (!v) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(v.trim());
  if (!m) return null;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], (m[4] ? +m[4] : 0) - 4, m[5] ? +m[5] : 0));
}

export function toTbilisiInput(d: Date | null | undefined, withTime = true): string {
  if (!d) return "";
  const p = parts(d);
  const date = `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
  return withTime ? `${date}T${p.hh}:${p.mm}` : date;
}
