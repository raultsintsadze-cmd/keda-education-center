export const PRIMARY_URL = "https://kedacec.edu.ge";

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || PRIMARY_URL).replace(/\/$/, "");
}

export function alternates(locale: string, path: string) {
  const p = path === "/" ? "" : path;
  return {
    canonical: `/${locale}${p}`,
    languages: { ka: `/ka${p}`, en: `/en${p}`, de: `/de${p}`, "x-default": `/ka${p}` },
  };
}
