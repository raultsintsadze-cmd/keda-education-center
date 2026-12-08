import "server-only";
import { db } from "../db";
import { tr, type Locale } from "../i18n-text";
import { getPublicCourses } from "../catalog";
import { getSettingsFresh, type SiteSettings } from "../settings";
import { formatDate, formatDateTimeLong } from "../time";
import { formatPhone } from "../phone";
import type { GroupWithIntake, CourseWithGroups } from "../catalog";

const stateText: Record<string, Record<Locale, string>> = {
  OPEN: { ka: "რეგისტრაცია ღიაა", en: "registration open", de: "Anmeldung offen" },
  SCHEDULED: { ka: "რეგისტრაცია ჯერ არ გახსნილა", en: "registration not open yet", de: "Anmeldung noch nicht offen" },
  CLOSED: { ka: "რეგისტრაცია დახურულია", en: "registration closed", de: "Anmeldung geschlossen" },
  FULL: { ka: "ადგილები შევსებულია (შესაძლებელია მოლოდინის სია)", en: "full (waitlist possible)", de: "ausgebucht (Warteliste möglich)" },
};

export function groupFacts(c: CourseWithGroups, g: GroupWithIntake, l: Locale) {
  const s = g.intake.state;
  return {
    groupId: g.id,
    course: tr(c.title, l),
    group: tr(g.label, l),
    status: stateText[s]?.[l] ?? s,
    opensAt: s === "SCHEDULED" && g.regOpensAt ? formatDateTimeLong(g.regOpensAt, l) : null,
    closesAt: (s === "OPEN" || s === "FULL") && g.regClosesAt ? formatDateTimeLong(g.regClosesAt, l) : null,
    feeMonthlyGEL: g.feeMonthly,
    free: g.feeMonthly == null,
    timetable: tr(g.timetable, l) || null,
    startDate: g.startDate ? formatDate(g.startDate, l) : null,
    sessionLengthMin: g.sessionLengthMin,
    grades: g.minGrade || g.maxGrade ? `${g.minGrade ?? ""}–${g.maxGrade ?? ""}` : null,
    venue: tr(g.venue, l) || null,
    instructor: g.instructor || null,
    placementTest: g.requiresPlacementTest,
    seatsLeft: g.intake.seatsLeft,
    coursePage: `/${l}/courses/${c.slug}`,
    registerLink: s === "OPEN" || s === "FULL" ? `/${l}/register?group=${g.id}` : null,
  };
}

export function contactFacts(s: SiteSettings, l: Locale) {
  return {
    organisation: tr(s.orgName, l),
    phone: formatPhone(s.phone),
    email: s.email,
    whatsapp: s.whatsapp || null,
    address: tr(s.address, l),
    openingHours: tr(s.openingHours, l) || null,
    facebook: s.facebook || null,
    contactPage: `/${l}/contact`,
  };
}

/** Everything Mado may rely on, loaded fresh for each request. */
export async function loadKnowledge(l: Locale) {
  const [settings, courses, faq, news, activities] = await Promise.all([
    getSettingsFresh(),
    getPublicCourses(),
    db.madoKnowledge.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    db.newsPost.findMany({ where: { published: true }, orderBy: { publishedAt: "desc" }, take: 5 }),
    db.activity.findMany({ where: { published: true }, orderBy: [{ category: "asc" }, { sortOrder: "asc" }] }),
  ]);
  const catalog = courses.map((c) => ({
    slug: c.slug,
    title: tr(c.title, l),
    type: c.type === "PAID" ? "paid" : "free",
    summary: tr(c.summary, l) || null,
    durationMonths: c.durationMonths,
    page: `/${l}/courses/${c.slug}`,
    groups: c.groups.map((g) => groupFacts(c, g, l)),
  }));
  const text = [
    `# Contact\n${JSON.stringify(contactFacts(settings, l))}`,
    `# Mission\n${tr(settings.mission, l)}`,
    `# Courses and groups (live status as of now)\n${JSON.stringify(catalog)}`,
    `# Activities\n${activities.map((a) => `- [${a.category}] ${tr(a.title, l)}: ${tr(a.description, l)}`).join("\n")}`,
    `# Recent news and events\n${news
      .map((n) => `- ${tr(n.title, l)}${n.eventDate ? ` (${formatDateTimeLong(n.eventDate, l)})` : ""}: ${tr(n.excerpt, l)} → /${l}/news/${n.slug}`)
      .join("\n")}`,
    `# FAQ (approved by staff)\n${faq.map((f) => `Q: ${tr(f.question, l)}\nA: ${tr(f.answer, l)}`).join("\n\n")}`,
  ].join("\n\n");
  return { settings, courses, text };
}
