import { getTranslations, setRequestLocale } from "next-intl/server";
import { getPublicCourses } from "@/lib/catalog";
import { courseDTO } from "@/lib/dto";
import { getSettings } from "@/lib/settings";
import { CourseCatalog } from "@/components/courses/CourseCatalog";
import { alternates } from "@/lib/seo";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "courses" });
  return { title: t("title"), description: t("intro"), alternates: alternates(locale, "/courses") };
}

export default async function CoursesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("courses");
  const [courses, settings] = await Promise.all([getPublicCourses(), getSettings()]);
  return (
    <div className="container-page py-8 md:py-12">
      <h1 className="text-display">{t("title")}</h1>
      <p className="mt-3 text-lg text-muted max-w-prose">{t("intro")}</p>
      <div className="mt-6">
        <CourseCatalog courses={courses.map((c) => courseDTO(c, locale))} phone={settings.phone} />
      </div>
    </div>
  );
}
