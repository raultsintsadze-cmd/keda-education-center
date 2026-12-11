import { getTranslations, setRequestLocale } from "next-intl/server";
import { getPublicCourses } from "@/lib/catalog";
import { courseDTO } from "@/lib/dto";
import { db } from "@/lib/db";
import { tr } from "@/lib/i18n-text";
import { getSettings } from "@/lib/settings";
import { RegisterForm } from "@/components/register/RegisterForm";
import { alternates } from "@/lib/seo";
import { Link } from "@/i18n/navigation";
import { formatPhone, telHref } from "@/lib/phone";
import { Phone } from "lucide-react";
import type { CourseDTO } from "@/lib/dto";

// Always evaluated at request time: intake states must be current.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "register" });
  return { title: t("title"), alternates: alternates(locale, "/register") };
}

export default async function RegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ group?: string }>;
}) {
  const { locale } = await params;
  const { group } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("register");
  const [courses, settlements, settings] = await Promise.all([
    getPublicCourses(),
    db.settlement.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }] }),
    getSettings(),
  ]);
  const all = courses.map((c) => courseDTO(c, locale));
  const dtos = all.filter((c) => c.groups.length > 0);
  const anyOpen = dtos.some((c) => c.groups.some((g) => g.state === "OPEN" || g.state === "FULL"));

  if (!anyOpen) {
    return (
      <div className="container-page py-8 md:py-12 max-w-3xl">
        <h1 className="text-display">{t("title")}</h1>
        <NoOpenRegistration courses={all} phone={settings.phone} />
      </div>
    );
  }

  return (
    <div className="container-page py-8 md:py-12 max-w-3xl">
      <h1 className="text-display">{t("title")}</h1>
      <RegisterForm
        locale={locale as "ka" | "en" | "de"}
        courses={dtos}
        settlements={settlements.map((s) => ({ id: s.id, name: tr(s.name, locale) }))}
        phone={settings.phone}
        preselectGroupId={group}
        turnstileSiteKey={process.env.TURNSTILE_SECRET_KEY ? process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY : undefined}
      />
    </div>
  );
}

/** Shown instead of the form while no group takes applications: no dead-end "Next" button. */
async function NoOpenRegistration({ courses, phone }: { courses: CourseDTO[]; phone: string }) {
  const t = await getTranslations("register");
  const c = await getTranslations("common");
  const it = await getTranslations("intake");
  return (
    <div data-testid="registration-closed">
      <section className="mt-6 rounded-lg border-2 border-forest bg-white p-6">
        <h2 className="text-h2">{t("noOpenTitle")}</h2>
        <p className="mt-3 max-w-prose">{t("noOpenText")}</p>
        <a href={telHref(phone)} className="btn btn-primary mt-5 w-full sm:w-auto">
          <Phone aria-hidden className="h-5 w-5" /> {c("helpRegister")}
        </a>
        <p className="mt-2 text-sm text-muted">{formatPhone(phone)}</p>
      </section>
      {courses.length > 0 && (
        <section className="mt-8">
          <h2 className="text-h3">{t("upcoming")}</h2>
          <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-white">
            {courses.map((course) => (
              <li key={course.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                <Link href={`/courses/${course.slug}`} className="link font-semibold">{course.title}</Link>
                <span className="badge badge-scheduled">{it("SCHEDULED")}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="mt-8 rounded-lg bg-forest-tint p-6">
        <h2 className="text-h3">{t("suggestTitle")}</h2>
        <Link href="/community/learn" className="btn btn-secondary mt-4">{t("suggestTopic")}</Link>
      </section>
    </div>
  );
}
