import { getTranslations, setRequestLocale } from "next-intl/server";
import { FileText } from "lucide-react";
import { db } from "@/lib/db";
import { tr } from "@/lib/i18n-text";
import { alternates } from "@/lib/seo";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "documents" });
  return { title: t("title"), alternates: alternates(locale, "/documents") };
}

export default async function DocumentsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("documents");
  const docs = await db.document.findMany({ where: { published: true }, orderBy: [{ sortOrder: "asc" }, { year: "desc" }] });
  return (
    <div className="container-page py-8 md:py-12">
      <h1 className="text-display">{t("title")}</h1>
      <p className="mt-3 text-lg text-muted">{t("intro")}</p>
      {docs.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-line bg-white p-6">{t("empty")}</p>
      ) : (
        <ul className="mt-8 space-y-3">
          {docs.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-white p-4">
              <div className="flex items-start gap-3">
                <FileText aria-hidden className="mt-1 h-5 w-5 text-forest" />
                <div>
                  <p className="font-semibold">{tr(d.title, locale)}{d.year ? ` (${d.year})` : ""}</p>
                  {tr(d.description, locale) && <p className="text-sm text-muted">{tr(d.description, locale)}</p>}
                </div>
              </div>
              <a href={d.fileUrl} className="btn btn-secondary" download>{t("download")}</a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
