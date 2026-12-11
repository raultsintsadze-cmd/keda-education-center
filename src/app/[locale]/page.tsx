import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Phone } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getPublicCourses } from "@/lib/catalog";
import { courseDTO } from "@/lib/dto";
import { getSettings } from "@/lib/settings";
import { tr } from "@/lib/i18n-text";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/time";
import { formatPhone, telHref } from "@/lib/phone";
import { HeroIllustration, ThreadMark } from "@/components/site/Illustrations";
import { CourseCard } from "@/components/courses/CourseCard";
import { SelectionBar } from "@/components/courses/SelectionBar";
import { Counter } from "@/components/site/Counter";
import { alternates } from "@/lib/seo";
import Image from "next/image";
import { getHeroPhoto } from "@/lib/course-media";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return { alternates: alternates(locale, "/") };
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const common = await getTranslations("common");
  const [settings, courses, stats, nextEvent, partners] = await Promise.all([
    getSettings(),
    getPublicCourses(),
    db.yearStat.findMany({ orderBy: { year: "asc" } }),
    db.newsPost.findFirst({ where: { published: true, eventDate: { gte: new Date() } }, orderBy: { eventDate: "asc" } }),
    db.partner.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  const dtos = courses.map((c) => courseDTO(c, locale));
  const hero = await getHeroPhoto(settings.heroMediaId, locale);
  const open = dtos.filter((c) => c.state === "OPEN" || c.state === "FULL").slice(0, 3);
  const trained = stats.reduce((s, r) => s + (r.trained ?? 0), 0);
  const participants = stats.reduce((s, r) => s + (r.participants ?? 0), 0);
  const fromYear = stats[0]?.year;
  const toYear = stats.at(-1)?.year;

  return (
    <>
      {/* Hero: 5-column text + 7-column illustration on desktop; headline → action → image on phones. */}
      <section className="container-page grid items-center gap-6 pt-8 pb-10 lg:grid-cols-12 lg:gap-10 lg:pt-14">
        <div className="lg:col-span-5 margin-rule ml-5 lg:ml-6">
          <h1 className="text-display text-ink">{tr(settings.heroTitle, locale)}</h1>
          <p className="mt-4 text-lg text-muted max-w-prose">{tr(settings.heroSubtitle, locale)}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/courses" className="btn btn-primary text-lg">
              {t("findCourse")} <ArrowRight aria-hidden className="h-5 w-5" />
            </Link>
            <a href={telHref(settings.phone)} className="btn btn-secondary">
              <Phone aria-hidden className="h-5 w-5" /> {formatPhone(settings.phone)}
            </a>
          </div>
        </div>
        <div className="relative lg:col-span-7 overflow-hidden rounded-lg border border-line bg-forest-tint aspect-[16/10] lg:aspect-[7/5]">
          {/* An approved course photo when one is chosen in admin; the illustration otherwise. */}
          {hero ? (
            <Image
              src={hero.url}
              alt={hero.alt}
              fill
              priority
              sizes="(min-width: 1280px) 700px, (min-width: 1024px) 56vw, 100vw"
              placeholder={hero.blurDataUrl ? "blur" : "empty"}
              blurDataURL={hero.blurDataUrl ?? undefined}
              className="object-cover"
            />
          ) : (
            <HeroIllustration title={t("illustrationAlt")} />
          )}
        </div>
      </section>

      <section className="container-page py-10" aria-labelledby="open-now">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <ThreadMark className="h-5 w-24" />
            <h2 id="open-now" className="mt-1 text-h2">{t("openNow")}</h2>
          </div>
          <Link href="/courses" className="link font-semibold">{t("allCourses")} →</Link>
        </div>
        {open.length > 0 ? (
          <ul className="mt-6 grid gap-5 md:grid-cols-3">
            {open.map((c) => (
              <li key={c.id} className="flex">
                <CourseCard course={c} phone={settings.phone} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 rounded-lg bg-white border border-line p-6">{t("noOpen")}</p>
        )}
        <SelectionBar courses={dtos} />
      </section>

      {nextEvent && (
        <section className="container-page py-6" aria-labelledby="next-gathering">
          <div className="rounded-lg bg-forest-tint p-6 md:flex md:items-center md:justify-between md:gap-8">
            <div>
              <h2 id="next-gathering" className="text-sm font-sans font-semibold uppercase tracking-wide text-forest-dark">{t("nextGathering")}</h2>
              <p className="mt-1 font-serif text-h3">{tr(nextEvent.title, locale)}</p>
              <p className="text-muted">
                {formatDate(nextEvent.eventDate, locale)}
                {nextEvent.eventLocation ? ` · ${tr(nextEvent.eventLocation, locale)}` : ""}
              </p>
            </div>
            <Link href={`/news/${nextEvent.slug}`} className="btn btn-secondary mt-4 md:mt-0">{common("readMore")} <ArrowRight aria-hidden className="h-5 w-5" /></Link>
          </div>
        </section>
      )}

      <section className="container-page py-10 grid gap-5 md:grid-cols-2" aria-label={t("villageTitle")}>
        <div className="rounded-lg bg-ochre-tint p-6 md:p-8">
          <h2 className="text-h2">{t("villageTitle")}</h2>
          <p className="mt-3 max-w-prose">{t("villageText")}</p>
          <Link href="/community/learn" className="btn btn-ochre mt-5">{t("villageCta")}</Link>
        </div>
        <div className="rounded-lg border-2 border-forest/30 p-6 md:p-8 bg-white">
          <h2 className="text-h2">{t("teachTitle")}</h2>
          <p className="mt-3 max-w-prose">{t("teachText")}</p>
          <Link href="/community/teach" className="btn btn-secondary mt-5">{t("teachCta")}</Link>
        </div>
      </section>

      {stats.length > 0 && (
        <section className="container-page py-10" aria-labelledby="impact">
          <h2 id="impact" className="text-h2">{t("impactTitle")}</h2>
          <dl className="mt-6 grid gap-6 sm:grid-cols-2">
            <div className="border-t-4 border-forest pt-4">
              <dt className="text-muted">{t("trainedLabel")}</dt>
              <dd className="font-serif text-5xl font-semibold text-forest-dark"><Counter value={trained} locale={locale} /></dd>
            </div>
            <div className="border-t-4 border-ochre pt-4">
              <dt className="text-muted">{t("participantsLabel")}</dt>
              <dd className="font-serif text-5xl font-semibold text-forest-dark"><Counter value={participants} locale={locale} /></dd>
            </div>
          </dl>
          {fromYear && toYear && (
            <p className="mt-3 text-sm text-muted">
              {t("yearsLabel", { from: fromYear, to: toYear })} · <Link href="/achievements" className="link font-semibold">{t("allFigures")} →</Link>
            </p>
          )}
        </section>
      )}

      {partners.length > 0 && (
        <section className="container-page py-8" aria-labelledby="partners">
          <h2 id="partners" className="text-h3 font-sans">{t("partnersTitle")}</h2>
          <ul className="mt-4 flex flex-wrap gap-3">
            {partners.map((p) => (
              <li key={p.id} className="rounded-md border border-line bg-white px-4 py-3 font-semibold">
                {p.url ? <a href={p.url} rel="noopener" className="no-underline hover:underline">{tr(p.name, locale)}</a> : tr(p.name, locale)}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="container-page py-10" aria-labelledby="contact-block">
        <div className="rounded-lg bg-forest text-white on-dark p-6 md:p-10 md:flex md:items-center md:justify-between gap-6">
          <div>
            <h2 id="contact-block" className="text-h2">{t("contactTitle")}</h2>
            <p className="mt-2 text-white/85">{tr(settings.address, locale)}</p>
          </div>
          <div className="mt-5 md:mt-0 flex flex-col gap-2 sm:flex-row">
            <a href={telHref(settings.phone)} className="btn btn-ochre"><Phone aria-hidden className="h-5 w-5" /> {formatPhone(settings.phone)}</a>
            <a href={`mailto:${settings.email}`} className="btn border-2 border-white text-white">{settings.email}</a>
          </div>
        </div>
      </section>
    </>
  );
}
