import { getTranslations, setRequestLocale } from "next-intl/server";
import Image from "next/image";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { lines, tr } from "@/lib/i18n-text";
import { alternates } from "@/lib/seo";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "about" });
  return { title: t("title"), alternates: alternates(locale, "/about") };
}

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("about");
  const [settings, team, partners] = await Promise.all([
    getSettings(),
    db.teamMember.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } }),
    db.partner.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  const values = lines(settings.values, locale);
  return (
    <div className="container-page py-8 md:py-12">
      <h1 className="text-display">{t("title")}</h1>
      {tr(settings.history, locale) && (
        <section className="mt-8 max-w-prose">
          <h2 className="text-h2">{t("history")}</h2>
          <p className="mt-3 whitespace-pre-line">{tr(settings.history, locale)}</p>
        </section>
      )}
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <section className="rounded-lg bg-white border border-line p-6">
          <h2 className="text-h2">{t("mission")}</h2>
          <p className="mt-3">{tr(settings.mission, locale)}</p>
        </section>
        <section className="rounded-lg bg-white border border-line p-6">
          <h2 className="text-h2">{t("vision")}</h2>
          <p className="mt-3">{tr(settings.vision, locale)}</p>
        </section>
      </div>
      {values.length > 0 && (
        <section className="mt-10">
          <h2 className="text-h2">{t("values")}</h2>
          <ul className="mt-4 flex flex-wrap gap-3">
            {values.map((v) => <li key={v} className="rounded-full bg-forest-tint px-4 py-2 font-medium">{v}</li>)}
          </ul>
        </section>
      )}
      {team.length > 0 && (
        <section className="mt-12">
          <h2 className="text-h2">{t("team")}</h2>
          <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {team.map((m) => (
              <li key={m.id} className="rounded-lg bg-white border border-line p-5">
                {m.photoUrl && <Image src={m.photoUrl} alt="" width={320} height={320} className="mb-4 aspect-square w-full rounded-md object-cover" />}
                <p className="font-serif text-h3">{tr(m.name, locale)}</p>
                <p className="text-muted">{tr(m.role, locale)}</p>
                {tr(m.bio, locale) && <p className="mt-2 text-sm">{tr(m.bio, locale)}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {partners.length > 0 && (
        <section className="mt-12">
          <h2 className="text-h2">{t("partners")}</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {partners.map((p) => (
              <li key={p.id} className="flex min-h-20 items-center gap-3 rounded-md border border-line bg-white p-4">
                {p.logoUrl && <Image src={p.logoUrl} alt="" width={64} height={64} className="h-12 w-12 object-contain" />}
                {p.url ? <a href={p.url} rel="noopener" className="font-semibold link">{tr(p.name, locale)}</a> : <span className="font-semibold">{tr(p.name, locale)}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
