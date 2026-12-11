"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { audit } from "@/lib/audit";
import { bool, i18n, int, slugify, str } from "@/lib/admin-form";
import { fromTbilisiInput } from "@/lib/time";
import { computeIntake, missingForOpening } from "@/lib/intake";
import { reservedSeatsByGroup } from "@/lib/catalog";
import { revalidatePublic, syncIntakeStates } from "@/lib/intake-sync";
import { uploadFromForm } from "@/lib/upload";
import type { Prisma } from "@/generated/prisma/client";

const AUD = ["SCHOOL", "YOUTH", "ADULT", "EVERYONE"];

// ── Courses ────────────────────────────────────────────────────────────

export async function saveCourse(fd: FormData) {
  const user = await requireUser();
  const id = str(fd, "id");
  const title = i18n(fd, "title");
  if (!title?.ka) redirect(`/admin/courses/${id ?? "new"}?error=${encodeURIComponent("სათაური ქართულად სავალდებულოა.")}`);
  const slug = slugify(str(fd, "slug") ?? title!.ka!) || `course-${Date.now()}`;
  const clash = await db.course.findFirst({ where: { OR: [{ slug }, { previousSlugs: { has: slug } }], NOT: id ? { id } : undefined } });
  if (clash) redirect(`/admin/courses/${id ?? "new"}?error=${encodeURIComponent("ეს slug უკვე გამოყენებულია.")}`);

  // Indicative monthly fee (GEL): one number or a min–max range; shown only while no group with a fee is published.
  let refMin = int(fd, "refFeeMin");
  let refMax = int(fd, "refFeeMax") ?? refMin;
  if (refMin == null && refMax != null) refMin = refMax;
  if (refMin != null && refMax != null && refMax < refMin) [refMin, refMax] = [refMax, refMin];

  let coverUrl: string | null | undefined;
  try {
    coverUrl = await uploadFromForm(fd, "cover", "courses");
  } catch (e) {
    redirect(`/admin/courses/${id ?? "new"}?error=${encodeURIComponent((e as Error).message)}`);
  }
  const data: Prisma.CourseUncheckedCreateInput = {
    slug,
    type: str(fd, "type") === "PAID" ? "PAID" : "FREE",
    audiences: AUD.filter((a) => bool(fd, `aud.${a}`)),
    title: title!,
    summary: i18n(fd, "summary") ?? undefined,
    description: i18n(fd, "description") ?? undefined,
    outcomes: i18n(fd, "outcomes") ?? undefined,
    prerequisites: i18n(fd, "prerequisites") ?? undefined,
    level: i18n(fd, "level") ?? undefined,
    materials: i18n(fd, "materials") ?? undefined,
    notes: i18n(fd, "notes") ?? undefined,
    teachingLanguage: i18n(fd, "teachingLanguage") ?? undefined,
    accessibility: i18n(fd, "accessibility") ?? undefined,
    durationMonths: int(fd, "durationMonths"),
    meetingsPerMonth: int(fd, "meetingsPerMonth"),
    sessionsPerWeek: int(fd, "sessionsPerWeek"),
    refFeeMin: refMin,
    refFeeMax: refMax,
    requiresPlacementTest: bool(fd, "requiresPlacementTest"),
    sortOrder: int(fd, "sortOrder") ?? 0,
    published: bool(fd, "published"),
    outcomesReviewed: bool(fd, "outcomesReviewed"),
    needsReview: bool(fd, "needsReview"),
    ...(coverUrl ? { coverUrl } : {}),
  };
  // A changed slug keeps the old one so links and search results are redirected (301) to the new address.
  const before = id ? await db.course.findUnique({ where: { id }, select: { slug: true, previousSlugs: true } }) : null;
  if (before && before.slug !== slug) {
    data.previousSlugs = [...new Set([...before.previousSlugs, before.slug])].filter((s) => s !== slug);
  }
  const saved = id ? await db.course.update({ where: { id }, data }) : await db.course.create({ data });
  await audit({ userId: user.id, action: id ? "course.update" : "course.create", entity: "Course", entityId: saved.id });
  revalidatePublic();
  redirect(`/admin/courses/${saved.id}?ok=1`);
}

/** Copy a course (content + groups as DRAFT, no learners) for a new semester. */
export async function duplicateCourse(fd: FormData) {
  const user = await requireUser();
  const id = str(fd, "id")!;
  const c = await db.course.findUniqueOrThrow({ where: { id }, include: { groups: true } });
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id: _id, seedKey: _s, createdAt: _c, updatedAt: _u, groups, previousSlugs: _p, ...rest } = c;
  const copy = await db.course.create({
    data: {
      ...(rest as Prisma.CourseUncheckedCreateInput),
      title: rest.title as Prisma.InputJsonValue,
      slug: `${c.slug}-${Date.now().toString(36)}`,
      published: false,
      groups: {
        create: groups.map((g) => groupCopy(g)),
      },
    },
  });
  await audit({ userId: user.id, action: "course.duplicate", entity: "Course", entityId: copy.id, details: { from: id } });
  redirect(`/admin/courses/${copy.id}?ok=duplicated`);
}

// ── Groups (section A) ─────────────────────────────────────────────────

type GroupRow = Awaited<ReturnType<typeof db.courseGroup.findUniqueOrThrow>>;

function groupCopy(g: GroupRow): Omit<Prisma.CourseGroupUncheckedCreateInput, "courseId"> {
  return {
    label: g.label as Prisma.InputJsonValue,
    audienceNote: (g.audienceNote ?? undefined) as Prisma.InputJsonValue | undefined,
    minGrade: g.minGrade,
    maxGrade: g.maxGrade,
    feeMonthly: g.feeMonthly,
    sessionLengthMin: g.sessionLengthMin,
    deliveryFormat: g.deliveryFormat,
    instructor: g.instructor,
    venue: (g.venue ?? undefined) as Prisma.InputJsonValue | undefined,
    onlineInstructions: g.onlineInstructions,
    timetable: (g.timetable ?? undefined) as Prisma.InputJsonValue | undefined,
    capacity: g.capacity,
    requiresPlacementTest: g.requiresPlacementTest,
    sortOrder: g.sortOrder,
    intakeState: "DRAFT",
    duplicatedFromId: g.id,
  };
}

const back = (id: string, q: Record<string, string>) => `/admin/groups/${id}?${new URLSearchParams(q).toString()}`;

export async function createGroup(fd: FormData) {
  const user = await requireUser();
  const courseId = str(fd, "courseId")!;
  const g = await db.courseGroup.create({
    data: { courseId, label: { ka: "ახალი ჯგუფი" }, intakeState: "DRAFT" },
  });
  await audit({ userId: user.id, action: "group.create", entity: "CourseGroup", entityId: g.id });
  redirect(`/admin/groups/${g.id}`);
}

export async function saveGroup(fd: FormData) {
  const user = await requireUser();
  const id = str(fd, "id")!;
  const before = await db.courseGroup.findUniqueOrThrow({ where: { id } });
  const regOpensAt = fromTbilisiInput(str(fd, "regOpensAt"));
  const regClosesAt = fromTbilisiInput(str(fd, "regClosesAt"));
  const startDate = fromTbilisiInput(str(fd, "startDate"));
  const endDate = fromTbilisiInput(str(fd, "endDate"));
  const intakeState = (str(fd, "intakeState") ?? "DRAFT") as GroupRow["intakeState"];
  const capacity = int(fd, "capacity");
  const timetable = i18n(fd, "timetable");

  const errors: string[] = [];
  if (regOpensAt && regClosesAt && regClosesAt <= regOpensAt) errors.push("დახურვის დრო უნდა იყოს გახსნის დროის შემდეგ.");
  if (startDate && endDate && endDate < startDate) errors.push("დასრულების თარიღი უნდა იყოს დაწყების შემდეგ.");
  if (intakeState === "SCHEDULED" && !regOpensAt) errors.push("დაგეგმილი გახსნისთვის მიუთითეთ რეგისტრაციის გახსნის დრო.");
  const missing = intakeState === "SCHEDULED" || intakeState === "OPEN" ? missingForOpening({ startDate, timetable, capacity }) : [];
  if (errors.length || missing.length) {
    redirect(back(id, { error: errors.join(" "), missing: missing.join(",") }));
  }

  const data: Prisma.CourseGroupUncheckedUpdateInput = {
    label: i18n(fd, "label") ?? { ka: "ჯგუფი" },
    audienceNote: i18n(fd, "audienceNote") ?? undefined,
    minGrade: int(fd, "minGrade"),
    maxGrade: int(fd, "maxGrade"),
    feeMonthly: int(fd, "feeMonthly"),
    sessionLengthMin: int(fd, "sessionLengthMin"),
    deliveryFormat: (str(fd, "deliveryFormat") ?? "IN_PERSON") as GroupRow["deliveryFormat"],
    instructor: str(fd, "instructor"),
    venue: i18n(fd, "venue") ?? undefined,
    onlineInstructions: str(fd, "onlineInstructions"),
    timetable: timetable ?? undefined,
    capacity,
    startDate,
    endDate,
    requiresPlacementTest: bool(fd, "requiresPlacementTest"),
    intakeState,
    regOpensAt,
    regClosesAt,
    term: str(fd, "term"),
    sortOrder: int(fd, "sortOrder") ?? 0,
  };
  await db.courseGroup.update({ where: { id }, data });

  const scheduleChanged =
    before.intakeState !== intakeState ||
    before.regOpensAt?.getTime() !== regOpensAt?.getTime() ||
    before.regClosesAt?.getTime() !== regClosesAt?.getTime();
  await audit({
    userId: user.id,
    action: scheduleChanged ? "group.schedule.update" : "group.update",
    entity: "CourseGroup",
    entityId: id,
    details: scheduleChanged
      ? {
          intakeState: { from: before.intakeState, to: intakeState },
          regOpensAt: { from: before.regOpensAt?.toISOString() ?? null, to: regOpensAt?.toISOString() ?? null },
          regClosesAt: { from: before.regClosesAt?.toISOString() ?? null, to: regClosesAt?.toISOString() ?? null },
        }
      : undefined,
  });
  await recordEffective(id);
  revalidatePublic();
  redirect(back(id, { ok: "1" }));
}

/** Store the current effective state so later automatic transitions are logged relative to it. */
async function recordEffective(id: string) {
  const g = await db.courseGroup.findUniqueOrThrow({ where: { id } });
  const reserved = await reservedSeatsByGroup([id]);
  const state = computeIntake(g, reserved.get(id) ?? 0).state;
  await db.courseGroup.update({ where: { id }, data: { lastEffectiveState: state } });
  return state;
}

export async function openNow(fd: FormData) {
  const user = await requireUser();
  const id = str(fd, "id")!;
  const g = await db.courseGroup.findUniqueOrThrow({ where: { id } });
  const missing = missingForOpening(g);
  if (missing.length) redirect(back(id, { error: "ჯგუფის გახსნა შეუძლებელია — შეავსეთ სავალდებულო ველები.", missing: missing.join(",") }));
  const now = new Date();
  await db.courseGroup.update({
    where: { id },
    data: {
      intakeState: "OPEN",
      regOpensAt: now,
      regClosesAt: g.regClosesAt && g.regClosesAt > now ? g.regClosesAt : null,
    },
  });
  await audit({ userId: user.id, action: "group.opened.manual", entity: "CourseGroup", entityId: id, details: { previous: g.intakeState } });
  await recordEffective(id);
  revalidatePublic();
  redirect(back(id, { ok: "opened" }));
}

export async function closeNow(fd: FormData) {
  const user = await requireUser();
  const id = str(fd, "id")!;
  const g = await db.courseGroup.findUniqueOrThrow({ where: { id } });
  await db.courseGroup.update({ where: { id }, data: { intakeState: "CLOSED", regClosesAt: new Date() } });
  await audit({ userId: user.id, action: "group.closed.manual", entity: "CourseGroup", entityId: id, details: { previous: g.intakeState } });
  await recordEffective(id);
  revalidatePublic();
  redirect(back(id, { ok: "closed" }));
}

/** "Duplicate for new term": same course/fees/timetable, no dates, no learners, DRAFT. */
export async function duplicateGroup(fd: FormData) {
  const user = await requireUser();
  const id = str(fd, "id")!;
  const g = await db.courseGroup.findUniqueOrThrow({ where: { id } });
  const copy = await db.courseGroup.create({ data: { ...groupCopy(g), courseId: g.courseId } });
  await audit({ userId: user.id, action: "group.duplicate", entity: "CourseGroup", entityId: copy.id, details: { from: id } });
  redirect(back(copy.id, { ok: "duplicated" }));
}

export async function runIntakeSync() {
  await requireUser();
  await syncIntakeStates();
}
