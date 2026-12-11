import { getTranslations, setRequestLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { tr } from "@/lib/i18n-text";
import { alternates } from "@/lib/seo";
import { Counter } from "@/components/site/Counter";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "achievements" });
  return { title: t("title"), alternates: alternates(locale, "/achievements") };
}

export default async function AchievementsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("achievements");
  const [stats, systemCertificates, historical] = await Promise.all([
    db.yearStat.findMany({ orderBy: { year: "asc" } }),
    db.enrollment.count({ where: { certificateIssued: true } }),
    db.historicalCertificate.findMany({ orderBy: [{ sortOrder: "asc" }, { period: "asc" }] }),
  ]);
  const historicalTotal = historical.reduce((s, r) => s + r.count, 0);
  const certificates = historicalTotal + systemCertificates;
  const totalTrained = stats.reduce((s, r) => s + (r.trained ?? 0), 0);
  const totalPart = stats.reduce((s, r) => s + (r.participants ?? 0), 0);
  const max = Math.max(1, ...stats.map((s) => Math.max(s.trained ?? 0, s.participants ?? 0)));
  const fmt = new Intl.NumberFormat(locale === "de" ? "de-DE" : "en-US");

  return (
    <div className="container-page py-8 md:py-12">
      <h1 className="text-display">{t("title")}</h1>
      <p className="mt-3 text-lg text-muted">{t("intro")}</p>
      <dl className="mt-8 grid gap-6 sm:grid-cols-3">
        <div className="border-t-4 border-forest pt-3">
          <dt className="text-muted">{t("trained")}</dt>
          <dd className="font-serif text-5xl font-semibold text-forest-dark"><Counter value={totalTrained} locale={locale} /></dd>
        </div>
        <div className="border-t-4 border-ochre pt-3">
          <dt className="text-muted">{t("participants")}</dt>
          <dd className="font-serif text-5xl font-semibold text-forest-dark"><Counter value={totalPart} locale={locale} /></dd>
        </div>
        <div className="border-t-4 border-line pt-3">
          <dt className="text-muted">{t("certificates")}</dt>
          <dd className="font-serif text-5xl font-semibold text-forest-dark">{fmt.format(certificates)}</dd>
          <dd className="text-sm text-muted">{t("certificatesNote", { historical: fmt.format(historicalTotal), system: fmt.format(systemCertificates) })}</dd>
        </div>
      </dl>

      <section className="mt-12" aria-labelledby="chart-title">
        <h2 id="chart-title" className="text-h2">{t("chartTitle")}</h2>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <span className="flex items-center gap-2"><span aria-hidden className="h-3 w-3 rounded-sm bg-forest" />{t("trained")}</span>
          <span className="flex items-center gap-2"><span aria-hidden className="h-3 w-3 rounded-sm bg-ochre" />{t("participants")}</span>
        </div>
        {/* Decorative bar chart; the table below carries the same data for assistive tech. */}
        <div aria-hidden className="relative mt-4 overflow-x-auto">
          <div className="flex h-64 min-w-[36rem] items-end gap-3 border-b border-line">
            {stats.map((s) => (
              <div key={s.year} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex h-56 w-full items-end justify-center gap-1">
                  <div className="w-1/2 max-w-5 rounded-t bg-forest" style={{ height: `${((s.trained ?? 0) / max) * 100}%` }} />
                  <div className="w-1/2 max-w-5 rounded-t bg-ochre" style={{ height: `${((s.participants ?? 0) / max) * 100}%` }} />
                </div>
                <span className="text-xs">{s.year}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="relative mt-6 overflow-x-auto">
          <table className="w-full min-w-[28rem] border-collapse text-left">
            <caption className="text-left text-muted mb-2">{t("tableCaption")}</caption>
            <thead>
              <tr className="border-b-2 border-ink">
                <th scope="col" className="py-2 pr-4">{t("year")}</th>
                <th scope="col" className="py-2 pr-4 text-right">{t("trained")}</th>
                <th scope="col" className="py-2 pr-4 text-right">{t("participants")}</th>
                <th scope="col" className="py-2"><span className="sr-only">note</span></th>
              </tr>
            </thead>
            <tbody>
              {stats.map((s) => (
                <tr key={s.year} className="border-b border-line">
                  <th scope="row" className="py-2 pr-4 font-semibold">{s.year}</th>
                  <td className="py-2 pr-4 text-right tabular-nums">{s.trained != null ? fmt.format(s.trained) : "—"}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{s.participants != null ? fmt.format(s.participants) : "—"}</td>
                  <td className="py-2 text-sm text-muted">{tr(s.note, locale)}</td>
                </tr>
              ))}
              <tr className="font-bold">
                <th scope="row" className="py-2 pr-4">{t("total")}</th>
                <td className="py-2 pr-4 text-right tabular-nums">{fmt.format(totalTrained)}</td>
                <td className="py-2 pr-4 text-right tabular-nums">{fmt.format(totalPart)}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {historical.length > 0 && (
        <section className="mt-12" aria-labelledby="certificates-title">
          <h2 id="certificates-title" className="text-h2">{t("historicalTitle")}</h2>
          <div className="relative mt-4 overflow-x-auto">
            <table className="w-full min-w-[28rem] border-collapse text-left">
              <caption className="text-left text-muted mb-2">{t("historicalCaption")}</caption>
              <thead>
                <tr className="border-b-2 border-ink">
                  <th scope="col" className="py-2 pr-4">{t("period")}</th>
                  <th scope="col" className="py-2 pr-4">{t("course")}</th>
                  <th scope="col" className="py-2 pr-4 text-right">{t("count")}</th>
                  <th scope="col" className="py-2">{t("fundedBy")}</th>
                </tr>
              </thead>
              <tbody>
                {historical.map((r) => (
                  <tr key={r.id} className="border-b border-line">
                    <td className="py-2 pr-4 whitespace-nowrap">{r.period}</td>
                    <th scope="row" className="py-2 pr-4 font-normal">{tr(r.course, locale)}</th>
                    <td className="py-2 pr-4 text-right tabular-nums">{fmt.format(r.count)}</td>
                    <td className="py-2 text-sm text-muted">{tr(r.fundedBy, locale)}</td>
                  </tr>
                ))}
                {systemCertificates > 0 && (
                  <tr className="border-b border-line">
                    <td className="py-2 pr-4" />
                    <th scope="row" className="py-2 pr-4 font-normal">{t("newSystem")}</th>
                    <td className="py-2 pr-4 text-right tabular-nums">{fmt.format(systemCertificates)}</td>
                    <td />
                  </tr>
                )}
                <tr className="font-bold">
                  <td className="py-2 pr-4" />
                  <th scope="row" className="py-2 pr-4">{t("total")}</th>
                  <td className="py-2 pr-4 text-right tabular-nums">{fmt.format(certificates)}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
