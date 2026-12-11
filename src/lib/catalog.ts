import "server-only";
import { db } from "./db";
import { computeIntake, SEAT_STATUSES, type IntakeResult } from "./intake";
import type { Course, CourseGroup, CourseMedia } from "@/generated/prisma/client";

export type GroupWithIntake = CourseGroup & { intake: IntakeResult };
export type CourseWithGroups = Course & { groups: GroupWithIntake[]; media: CourseMedia[] };

/** Public photos only: consent confirmed; cover first, then the gallery order. */
const publicMedia = { where: { consentConfirmed: true }, orderBy: [{ isCover: "desc" as const }, { sortOrder: "asc" as const }, { createdAt: "asc" as const }] };

export async function reservedSeatsByGroup(groupIds: string[]): Promise<Map<string, number>> {
  if (groupIds.length === 0) return new Map();
  const rows = await db.enrollment.groupBy({
    by: ["groupId"],
    where: { groupId: { in: groupIds }, status: { in: [...SEAT_STATUSES] } },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.groupId, r._count._all]));
}

export function withIntake<G extends CourseGroup>(groups: G[], reserved: Map<string, number>, now = new Date()): (G & { intake: IntakeResult })[] {
  return groups.map((g) => ({ ...g, intake: computeIntake(g, reserved.get(g.id) ?? 0, now) }));
}

/** Published courses with their non-draft groups and live intake state. */
export async function getPublicCourses(): Promise<CourseWithGroups[]> {
  const courses = await db.course.findMany({
    where: { published: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { groups: { where: { intakeState: { not: "DRAFT" } }, orderBy: [{ sortOrder: "asc" }, { startDate: "asc" }] }, media: publicMedia },
  });
  const reserved = await reservedSeatsByGroup(courses.flatMap((c) => c.groups.map((g) => g.id)));
  const now = new Date();
  return courses.map((c) => ({ ...c, groups: withIntake(c.groups, reserved, now) }));
}

export async function getPublicCourse(slug: string): Promise<CourseWithGroups | null> {
  const c = await db.course.findFirst({
    where: { slug, published: true },
    include: { groups: { where: { intakeState: { not: "DRAFT" } }, orderBy: [{ sortOrder: "asc" }, { startDate: "asc" }] }, media: publicMedia },
  });
  if (!c) return null;
  const reserved = await reservedSeatsByGroup(c.groups.map((g) => g.id));
  return { ...c, groups: withIntake(c.groups, reserved) };
}

/** Current slug for a course reached through one of its earlier slugs (for permanent redirects). */
export async function currentSlugFor(oldSlug: string): Promise<string | null> {
  const c = await db.course.findFirst({ where: { previousSlugs: { has: oldSlug }, published: true }, select: { slug: true } });
  return c?.slug ?? null;
}

/** Best state of a course for cards: OPEN > FULL > SCHEDULED > CLOSED. */
export function courseState(c: CourseWithGroups): "OPEN" | "FULL" | "SCHEDULED" | "CLOSED" {
  const states = c.groups.map((g) => g.intake.state);
  if (states.includes("OPEN")) return "OPEN";
  if (states.includes("FULL")) return "FULL";
  if (states.includes("SCHEDULED")) return "SCHEDULED";
  return "CLOSED";
}

/** Strip private fields before handing a group to client components. */
export function publicGroup(g: GroupWithIntake) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { onlineInstructions, ...rest } = g;
  return rest;
}
