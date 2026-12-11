import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { currentSlugFor, getPublicCourse } from "@/lib/catalog";
import { courseDTO } from "@/lib/dto";
import { getSettings } from "@/lib/settings";
import { lines, tr } from "@/lib/i18n-text";
import { alternates, siteUrl } from "@/lib/seo";
import { db } from "@/lib/db";
import Image from "next/image";
import { GroupPicker } from "@/components/courses/GroupPicker";
import { CourseGallery } from "@/components/courses/CourseGallery";
import { publicPhoto } from "@/lib/course-media";
import { Link } from "@/i18n/navigation";

export const revalidate = 60;

export async function generateStaticParams() {
  const courses = await db.course.findMany({ where: { published: true }, select: { slug: true } }).catch(() => []);
  return courses.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const c = await getPublicCourse(slug);
  if (!c) return {};
  return { title: tr(c.title, locale), description: tr(c.summary, locale), alternates: alternates(locale, `/courses/${slug}`) };
}

function Section({ title, items, text }: { title: string; items?: string[]; text?: string }) {
  if ((!items || items.length === 0) && !text) return null;
  return (
    <section className="mt-8">
      <h2 className="text-h3">{title}</h2>
      {items && items.length > 0 ? (
        <ul className="mt-3 prose-k">
          {items.map((i, n) => <li key={n}>{i}</li>)}
        </ul>
      ) : (
        <p className="mt-2 max-w-prose whitespace-pre-line">{text}</p>
      )}
    </section>
  );
}

export default async function CoursePage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const course = await getPublicCourse(slug);
  if (!course) {
    // A renamed course: send old links (bookmarks, printed flyers) to the current address.
    const current = await currentSlugFor(slug);
    if (current) permanentRedirect(`/${locale}/courses/${current}`);
    notFound();
  }
  const t = await getTranslations("course");
  const ct = await getTranslations("courses");
  const common = await getTranslations("common");
  const it = await getTranslations("intake");
  const settings = await getSettings();
  const dto = courseDTO(course, locale);
  const photos = course.media.map((m) => publicPhoto(m, locale));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: dto.title,
    description: dto.summary || tr(course.description, locale),
    url: `${siteUrl()}/${locale}/courses/${slug}`,
    inLanguage: locale,
    provider: { "@type": "EducationalOrganization", name: tr(settings.orgName, locale), sameAs: siteUrl() },
    isAccessibleForFree: course.type === "FREE",
    ...(dto.groups.length
      ? {
          hasCourseInstance: dto.groups.map((g) => ({
            "@type": "CourseInstance",
            name: g.label,
            courseMode: g.delivery === "ONLINE" ? "online" : g.delivery === "HYBRID" ? "blended" : "onsite",
            ...(g.fee != null ? { offers: { "@type": "Offer", price: g.fee, priceCurrency: "GEL", category: "Paid" } } : {}),
          })),
        }
      : {}),
  };

  return (
    <div className="container-page py-8 md:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="breadcrumb" className="text-sm">
        <Link href="/courses" className="link">← {ct("title")}</Link>
      </nav>
      <div className="mt-4 grid gap-x-8 gap-y-6 lg:grid-cols-12">
        <div className="lg:col-span-7 lg:row-start-1">
          <h1 className="text-display">{dto.title}</h1>
          {dto.needsReview && <p className="mt-2 badge badge-scheduled">{common("needsReview")}</p>}
          {dto.summary && <p className="mt-4 text-lg text-muted max-w-prose">{dto.summary}</p>}
          {dto.cover && (
            <div className="relative mt-6 aspect-[3/2] overflow-hidden rounded-lg border border-line bg-forest-tint">
              <Image
                src={dto.cover.url}
                alt={dto.cover.alt}
                fill
                priority
                sizes="(min-width: 1024px) 56vw, 100vw"
                placeholder={dto.cover.blurDataUrl ? "blur" : "empty"}
                blurDataURL={dto.cover.blurDataUrl ?? undefined}
                className="object-cover"
              />
            </div>
          )}
        </div>
        {/* Rendered once: on phones it sits right under the title, on wide screens it is a sticky side column. */}
        <aside id="enroll" className="scroll-mt-24 lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1">
          <div className="lg:sticky lg:top-24">
            <GroupPicker course={dto} phone={settings.phone} />
          </div>
        </aside>
        <div className="lg:col-span-7 lg:row-start-2">
          {course.outcomesReviewed && <Section title={t("outcomes")} items={lines(course.outcomes, locale)} />}
          <Section title={t("audience")} text={dto.audiences.map((a) => ct(`audience.${a}`)).join(", ")} />
          <Section title={t("prerequisites")} text={tr(course.prerequisites, locale)} />
          <Section title={t("level")} text={tr(course.level, locale)} />
          <Section title={t("materials")} items={lines(course.materials, locale)} />
          {tr(course.description, locale) && (
            <section className="mt-8 prose-k max-w-prose whitespace-pre-line">{tr(course.description, locale)}</section>
          )}
          <dl className="mt-8 grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {course.durationMonths ? (<div><dt className="text-sm text-muted">{t("duration")}</dt><dd className="font-semibold">{common("months", { count: course.durationMonths })}</dd></div>) : null}
            {course.meetingsPerMonth || course.sessionsPerWeek ? (
              <div><dt className="text-sm text-muted">{t("frequency")}</dt><dd className="font-semibold">
                {[course.meetingsPerMonth ? common("meetingsPerMonth", { count: course.meetingsPerMonth }) : "", course.sessionsPerWeek ? common("sessionsPerWeek", { count: course.sessionsPerWeek }) : ""].filter(Boolean).join(", ")}
              </dd></div>
            ) : null}
            {tr(course.teachingLanguage, locale) && (<div><dt className="text-sm text-muted">{t("language")}</dt><dd className="font-semibold">{tr(course.teachingLanguage, locale)}</dd></div>)}
            {tr(course.accessibility, locale) && (<div><dt className="text-sm text-muted">{t("accessibility")}</dt><dd className="font-semibold">{tr(course.accessibility, locale)}</dd></div>)}
          </dl>
          <Section title={t("notes")} text={tr(course.notes, locale)} />
          <CourseGallery photos={photos} title={t("photos")} />
        </div>
      </div>
      {(dto.state === "OPEN" || dto.state === "FULL") && (
        <>
          <div aria-hidden className="h-20 lg:hidden" />
          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white p-3 lg:hidden">
            <a href="#enroll" className={`btn w-full ${dto.state === "OPEN" ? "btn-primary" : "btn-ochre"}`}>
              {dto.state === "OPEN" ? it("apply") : it("waitlist")}
            </a>
          </div>
        </>
      )}
    </div>
  );
}
