import { getTranslations, setRequestLocale } from "next-intl/server";
import { getSettings } from "@/lib/settings";
import { CONSENT_VERSION } from "@/lib/validation";
import { alternates } from "@/lib/seo";

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "privacy" });
  return { title: t("title"), alternates: alternates(locale, "/privacy") };
}

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("privacy");
  const s = await getSettings();
  const sections = [1, 2, 3, 4, 5, 6, 7, 8] as const;
  return (
    <div className="container-page py-8 md:py-12 max-w-3xl">
      <h1 className="text-display">{t("title")}</h1>
      <p className="mt-2 text-sm text-muted">{t("version", { version: CONSENT_VERSION })}</p>
      <p className="mt-2 text-sm rounded-md bg-ochre-tint p-3">{t("draftNote")}</p>
      {sections.map((n) => (
        <section key={n} className="mt-8">
          <h2 className="text-h3">{t(`s${n}t`)}</h2>
          <p className="mt-2">{n === 6 ? t("s6", { years: s.retentionYears }) : t(`s${n}`)}</p>
        </section>
      ))}
    </div>
  );
}
