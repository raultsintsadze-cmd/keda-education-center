import "server-only";
import type { CourseWithGroups, GroupWithIntake } from "./catalog";
import { courseState } from "./catalog";
import { lines, tr } from "./i18n-text";
import { formatDate, formatDateTimeLong } from "./time";
import { publicPhoto, type PublicPhoto } from "./course-media";

export interface GroupDTO {
  id: string;
  label: string;
  fee: number | null;
  sessionLengthMin: number | null;
  timetable: string;
  startDate: string;
  venue: string;
  instructor: string;
  delivery: "IN_PERSON" | "ONLINE" | "HYBRID";
  state: "SCHEDULED" | "OPEN" | "CLOSED" | "FULL" | "DRAFT";
  seatsLeft: number | null;
  opensAt: string;
  closesAt: string;
  requiresPlacementTest: boolean;
  minGrade: number | null;
  maxGrade: number | null;
}

export interface CourseDTO {
  id: string;
  slug: string;
  title: string;
  summary: string;
  outcome: string;
  type: "PAID" | "FREE";
  audiences: string[];
  requiresPlacementTest: boolean;
  durationMonths: number | null;
  meetingsPerMonth: number | null;
  sessionsPerWeek: number | null;
  state: "OPEN" | "FULL" | "SCHEDULED" | "CLOSED";
  needsReview: boolean;
  /** Monthly fee range for cards: from published groups, else the course's indicative price. null = unknown. */
  price: { min: number; max: number; indicative: boolean } | null;
  /** Cover photo (consent confirmed), or null for the illustrated fallback. */
  cover: PublicPhoto | null;
  groups: GroupDTO[];
}

export function groupDTO(g: GroupWithIntake, locale: string): GroupDTO {
  return {
    id: g.id,
    label: tr(g.label, locale),
    fee: g.feeMonthly,
    sessionLengthMin: g.sessionLengthMin,
    timetable: tr(g.timetable, locale),
    startDate: g.startDate ? formatDate(g.startDate, locale) : "",
    venue: tr(g.venue, locale),
    instructor: g.instructor ?? "",
    delivery: g.deliveryFormat,
    state: g.intake.state,
    seatsLeft: g.intake.seatsLeft,
    opensAt: g.intake.opensAt ? formatDateTimeLong(g.intake.opensAt, locale, true) : "",
    closesAt: g.intake.closesAt ? formatDateTimeLong(g.intake.closesAt, locale, true) : "",
    requiresPlacementTest: g.requiresPlacementTest,
    minGrade: g.minGrade,
    maxGrade: g.maxGrade,
  };
}

export function courseDTO(c: CourseWithGroups, locale: string): CourseDTO {
  return {
    id: c.id,
    slug: c.slug,
    title: tr(c.title, locale),
    summary: tr(c.summary, locale),
    outcome: c.outcomesReviewed ? lines(c.outcomes, locale)[0] ?? "" : "",
    type: c.type,
    audiences: c.audiences,
    requiresPlacementTest: c.requiresPlacementTest,
    durationMonths: c.durationMonths,
    meetingsPerMonth: c.meetingsPerMonth,
    sessionsPerWeek: c.sessionsPerWeek,
    state: courseState(c),
    needsReview: locale !== "ka" && c.needsReview,
    price: coursePrice(c),
    cover: coverOf(c, locale),
    groups: c.groups.map((g) => groupDTO(g, locale)),
  };
}

/** The marked cover, else the first public photo. */
function coverOf(c: CourseWithGroups, locale: string): PublicPhoto | null {
  const m = c.media.find((x) => x.isCover) ?? c.media[0];
  return m ? publicPhoto(m, locale) : null;
}

function coursePrice(c: CourseWithGroups): CourseDTO["price"] {
  const fees = c.groups.map((g) => g.feeMonthly).filter((f): f is number => f != null);
  if (fees.length) return { min: Math.min(...fees), max: Math.max(...fees), indicative: false };
  if (c.refFeeMin != null) return { min: c.refFeeMin, max: c.refFeeMax ?? c.refFeeMin, indicative: true };
  return null;
}
