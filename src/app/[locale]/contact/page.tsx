import { getTranslations, setRequestLocale } from "next-intl/server";
import { getSettings } from "@/lib/settings";
import { tr } from "@/lib/i18n-text";
import { formatPhone, telHref } from "@/lib/phone";
import { alternates } from "@/lib/seo";
import { ContactForm } from "@/components/forms/CommunityForms";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "contact" });
  return { title: t("title"), alternates: alternates(locale, "/contact") };
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("contact");
  const s = await getSettings();
  const wa = s.whatsapp || s.phone;
  const hasMap = s.mapLat != null && s.mapLng != null;
  const bbox = hasMap ? `${s.mapLng! - 0.01},${s.mapLat! - 0.006},${s.mapLng! + 0.01},${s.mapLat! + 0.006}` : "";

  return (
    <div className="container-page py-8 md:py-12">
      <h1 className="text-display">{t("title")}</h1>
      <div className="mt-8 grid gap-10 lg:grid-cols-2">
        <div>
          <dl className="space-y-5">
            <div><dt className="text-muted">{t("address")}</dt><dd className="text-lg">{tr(s.address, locale)}</dd></div>
            <div><dt className="text-muted">{t("phone")}</dt><dd><a href={telHref(s.phone)} className="link text-lg font-semibold min-h-11 inline-flex items-center">{formatPhone(s.phone)}</a></dd></div>
            <div><dt className="text-muted">{t("email")}</dt><dd><a href={`mailto:${s.email}`} className="link text-lg min-h-11 inline-flex items-center">{s.email}</a></dd></div>
            <div><dt className="text-muted">{t("whatsapp")}</dt><dd><a href={`https://wa.me/${wa.replace(/\D/g, "")}`} className="link text-lg min-h-11 inline-flex items-center" rel="noopener">{formatPhone(wa)}</a></dd></div>
            {tr(s.openingHours, locale) && <div><dt className="text-muted">{t("hours")}</dt><dd className="whitespace-pre-line">{tr(s.openingHours, locale)}</dd></div>}
          </dl>
          <section className="mt-8" aria-labelledby="map-title">
            <h2 id="map-title" className="text-h3">{t("map")}</h2>
            {hasMap ? (
              <iframe
                title={t("map")}
                className="mt-3 h-72 w-full rounded-lg border border-line"
                loading="lazy"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${s.mapLat},${s.mapLng}`}
              />
            ) : (
              <p className="mt-2 text-muted">{t("mapPending")}</p>
            )}
          </section>
        </div>
        <section aria-labelledby="form-title" className="rounded-lg border border-line bg-white p-6">
          <h2 id="form-title" className="text-h2">{t("formTitle")}</h2>
          <div className="mt-4"><ContactForm locale={locale} /></div>
        </section>
      </div>
    </div>
  );
}
