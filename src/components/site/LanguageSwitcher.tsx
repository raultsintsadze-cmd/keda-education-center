"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const labels = { ka: "ქა", en: "EN", de: "DE" } as const;
const full = { ka: "ქართული", en: "English", de: "Deutsch" } as const;

/** Keeps the current page when switching language. */
export function LanguageSwitcher() {
  const locale = useLocale();
  const pathname = usePathname();
  const t = useTranslations("nav");
  return (
    <nav aria-label={t("language")}>
      <ul className="flex items-center rounded-lg border border-line bg-white p-0.5">
        {(["ka", "en", "de"] as const).map((l) => (
          <li key={l}>
            <Link
              href={pathname}
              locale={l}
              lang={l}
              hrefLang={l}
              aria-label={full[l]}
              title={full[l]}
              aria-current={l === locale ? "true" : undefined}
              className={`inline-flex min-h-10 min-w-11 items-center justify-center rounded-md px-2 text-sm font-semibold no-underline ${
                l === locale ? "bg-forest text-white" : "text-ink hover:bg-forest-tint"
              }`}
            >
              {labels[l]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
