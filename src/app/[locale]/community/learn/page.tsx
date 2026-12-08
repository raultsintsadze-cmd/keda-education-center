import { getTranslations, setRequestLocale } from "next-intl/server";
import { LearnWishForm } from "@/components/forms/CommunityForms";
import { alternates } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "community" });
  return { title: t("learnTitle"), alternates: alternates(locale, "/community/learn") };
}

export default async function LearnPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("community");
  return (
    <div className="container-page py-8 md:py-12 max-w-2xl">
      <h1 className="text-display">{t("learnTitle")}</h1>
      <p className="mt-3 text-lg">{t("learnIntro")}</p>
      <p className="mt-2 text-sm text-muted">{t("private")}</p>
      <div className="mt-6 rounded-lg border border-line bg-white p-6"><LearnWishForm locale={locale} /></div>
    </div>
  );
}
