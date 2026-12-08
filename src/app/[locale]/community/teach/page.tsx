import { getTranslations, setRequestLocale } from "next-intl/server";
import { TeachOfferForm } from "@/components/forms/CommunityForms";
import { alternates } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "community" });
  return { title: t("teachTitle"), alternates: alternates(locale, "/community/teach") };
}

export default async function TeachPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("community");
  return (
    <div className="container-page py-8 md:py-12 max-w-2xl">
      <h1 className="text-display">{t("teachTitle")}</h1>
      <p className="mt-3 text-lg">{t("teachIntro")}</p>
      <p className="mt-2 text-sm text-muted">{t("private")}</p>
      <div className="mt-6 rounded-lg border border-line bg-white p-6"><TeachOfferForm locale={locale} /></div>
    </div>
  );
}
