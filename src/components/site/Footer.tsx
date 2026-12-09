import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { SiteSettings } from "@/lib/settings";
import { tr } from "@/lib/i18n-text";
import { formatPhone, telHref } from "@/lib/phone";

export async function Footer({ locale, settings }: { locale: string; settings: SiteSettings }) {
  const t = await getTranslations("footer");
  const nav = await getTranslations("nav");
  const year = new Date().getFullYear();
  return (
    <footer className="mt-16 bg-forest-dark text-white on-dark">
      <div className="container-page grid gap-8 py-12 md:grid-cols-3">
        <div>
          <p className="font-serif text-lg font-semibold">{tr(settings.orgName, locale)}</p>
          <p className="mt-1 text-white/85">{settings.legalForm} · {t("idCode")}: {settings.idCode}</p>
          <p className="mt-3 text-white/85">{tr(settings.address, locale)}</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <a href={telHref(settings.phone)} className="text-white underline-offset-4 hover:underline min-h-11 inline-flex items-center">{formatPhone(settings.phone)}</a>
          <a href={`mailto:${settings.email}`} className="text-white underline-offset-4 hover:underline min-h-11 inline-flex items-center">{settings.email}</a>
          {settings.facebook && <a href={settings.facebook} className="text-white underline-offset-4 hover:underline min-h-11 inline-flex items-center" rel="noopener">Facebook</a>}
        </div>
        <nav aria-label={nav("menu")}>
          <ul className="grid grid-cols-2 gap-x-4">
            {(["courses", "about", "programs", "achievements", "news", "documents", "contact"] as const).map((k) => (
              <li key={k}>
                <Link href={`/${k}`} className="text-white/90 hover:text-white underline-offset-4 hover:underline min-h-11 inline-flex items-center">
                  {nav(k)}
                </Link>
              </li>
            ))}
            {/* „კონფიდენციალურობის პოლიტიკა“ is one long word: give it the full row so it never overflows on 360px phones. */}
            <li className="col-span-2">
              <Link href="/privacy" className="text-white underline-offset-4 underline min-h-11 inline-flex items-center">{t("privacy")}</Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/15">
        <p className="container-page py-4 text-sm text-white/75">© {year} {tr(settings.orgName, locale)}. {t("rights")}</p>
      </div>
    </footer>
  );
}
