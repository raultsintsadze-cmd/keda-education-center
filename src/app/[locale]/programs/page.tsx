import { getTranslations, setRequestLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { tr } from "@/lib/i18n-text";
import { alternates } from "@/lib/seo";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "programs" });
  return { title: t("title"), description: t("intro"), alternates: alternates(locale, "/programs") };
}

export default async function ProgramsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("programs");
  const [activities, projects] = await Promise.all([
    db.activity.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } }),
    db.project.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  const youth = activities.filter((a) => a.category === "YOUTH");
  const socio = activities.filter((a) => a.category === "SOCIO_CULTURAL");
  const List = ({ title, items }: { title: string; items: typeof activities }) =>
    items.length ? (
      <section className="mt-10">
        <h2 className="text-h2">{title}</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {items.map((a) => (
            <li key={a.id} className="rounded-md border border-line bg-white p-4">
              <p className="font-semibold">{tr(a.title, locale)}</p>
              {tr(a.description, locale) && <p className="mt-1 text-sm text-muted">{tr(a.description, locale)}</p>}
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  return (
    <div className="container-page py-8 md:py-12">
      <h1 className="text-display">{t("title")}</h1>
      <p className="mt-3 text-lg text-muted max-w-prose">{t("intro")}</p>
      {projects.length > 0 && (
        <section className="mt-10">
          <h2 className="text-h2">{t("projects")}</h2>
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {projects.map((p) => (
              <li key={p.id} className="rounded-lg border border-line bg-white p-5">
                <p className="font-serif text-h3">{tr(p.title, locale)}</p>
                <p className="mt-1 text-sm font-semibold text-forest-dark">
                  {[p.partner, p.years, p.beneficiaries != null ? t("beneficiaries", { count: p.beneficiaries }) : null].filter(Boolean).join(" · ")}
                </p>
                {tr(p.description, locale) && <p className="mt-2">{tr(p.description, locale)}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <List title={t("youth")} items={youth} />
      <List title={t("socio")} items={socio} />
    </div>
  );
}
