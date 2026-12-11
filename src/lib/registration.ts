import "server-only";
import { db } from "./db";
import { computeIntake, SEAT_STATUSES } from "./intake";
import { reservedSeatsByGroup } from "./catalog";
import { nextReference } from "./reference";
import { queueEmail } from "./mail";
import { getSettingsFresh } from "./settings";
import { tr, type Locale } from "./i18n-text";
import { formatPhone } from "./phone";
import { encryptPII, lookupHash } from "./pii";
import { audit } from "./audit";
import type { EnrollmentStatus } from "@/generated/prisma/client";
import { formatDate, formatDateTimeLong } from "./time";

export class RegistrationError extends Error {
  constructor(
    public code: "groupNotOpen" | "groupFull" | "gradeIneligible" | "alreadyRegistered" | "unknownGroup",
    public groupId?: string,
  ) {
    super(code);
  }
}

export interface NewApplication {
  groupIds: string[];
  waitlistGroupIds?: string[];
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  ageBand: "UNDER_18" | "AGE_18_35" | "AGE_36_PLUS";
  grade?: number;
  guardianName?: string;
  guardianPhone?: string;
  guardianConsent?: boolean;
  settlementId?: string;
  settlementOther?: string;
  gender?: string;
  idpStatus?: string;
  heardFrom?: string;
  comment?: string;
  locale: Locale;
  idempotencyKey: string;
  consentVersion: string;
  consentMethod: "ONLINE" | "PAPER";
  consentIpHash?: string;
  personalId?: string;
  createdById?: string;
  /** Staff may register walk-ins to groups whose online intake is not open. */
  staffOverride?: boolean;
  sendEmail?: boolean;
}

/** Row locks make concurrent requests wait; give them room on a remote database (Prisma defaults: 2 s / 5 s). */
const TX_OPTS = { maxWait: 10_000, timeout: 20_000 };

const norm = (s: string) => s.trim().toLocaleLowerCase("ka");

export async function createApplication(input: NewApplication) {
  // Idempotent retries: the same submission returns the original receipt.
  const existing = await db.application.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    include: { enrollments: true },
  });
  if (existing) return { reference: existing.reference, applicationId: existing.id, enrollments: existing.enrollments, repeated: true };

  const groupIds = [...new Set(input.groupIds)];
  const groups = await db.courseGroup.findMany({
    where: { id: { in: groupIds }, intakeState: { not: "DRAFT" }, course: { published: true } },
    include: { course: true },
  });
  if (groups.length !== groupIds.length) throw new RegistrationError("unknownGroup");

  const reserved = await reservedSeatsByGroup(groupIds);
  const now = new Date();
  const waitlist = new Set(input.waitlistGroupIds ?? []);
  const plan: { groupId: string; status: EnrollmentStatus; waitlistRequested: boolean }[] = [];

  for (const g of groups) {
    const intake = computeIntake(g, reserved.get(g.id) ?? 0, now);
    if (g.minGrade != null || g.maxGrade != null) {
      if (input.grade == null || (g.minGrade != null && input.grade < g.minGrade) || (g.maxGrade != null && input.grade > g.maxGrade)) {
        throw new RegistrationError("gradeIneligible", g.id);
      }
    }
    if (intake.state === "OPEN") {
      plan.push({ groupId: g.id, status: "NEW", waitlistRequested: false });
    } else if (intake.state === "FULL") {
      if (!waitlist.has(g.id) && !input.staffOverride) throw new RegistrationError("groupFull", g.id);
      plan.push({ groupId: g.id, status: "WAITLIST", waitlistRequested: true });
    } else if (input.staffOverride) {
      plan.push({ groupId: g.id, status: "NEW", waitlistRequested: false });
    } else {
      throw new RegistrationError("groupNotOpen", g.id);
    }
  }

  // Same person (name + phone) already holds an active application for this group → block, without disclosing it.
  const sameNamePhone = await db.enrollment.findFirst({
    where: {
      groupId: { in: groupIds },
      status: { notIn: ["REJECTED", "CANCELLED"] },
      application: {
        phone: input.phone,
        firstName: { equals: input.firstName.trim(), mode: "insensitive" },
        lastName: { equals: input.lastName.trim(), mode: "insensitive" },
      },
    },
  });
  if (sameNamePhone) throw new RegistrationError("alreadyRegistered", sameNamePhone.groupId);

  // Likely matches for staff review (same name + same phone or email). A shared phone alone is not enough.
  const likely = await db.application.findFirst({
    where: {
      lastName: { equals: input.lastName.trim(), mode: "insensitive" },
      firstName: { equals: input.firstName.trim(), mode: "insensitive" },
      OR: [{ phone: input.phone }, ...(input.email ? [{ email: input.email }] : [])],
    },
    select: { id: true },
  });

  const personalId = input.personalId?.replace(/\D/g, "");
  const created = await db.$transaction(async (tx) => {
    const reference = await nextReference("KCE", tx);
    return tx.application.create({
      data: {
        reference,
        idempotencyKey: input.idempotencyKey,
        locale: input.locale,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        phone: input.phone,
        email: input.email,
        ageBand: input.ageBand,
        grade: input.grade,
        guardianName: input.ageBand === "UNDER_18" ? input.guardianName : null,
        guardianPhone: input.ageBand === "UNDER_18" ? input.guardianPhone : null,
        guardianConsent: input.ageBand === "UNDER_18" ? Boolean(input.guardianConsent) : false,
        settlementId: input.settlementId,
        settlementOther: input.settlementOther,
        gender: input.gender,
        idpStatus: input.idpStatus,
        heardFrom: input.heardFrom,
        comment: input.comment,
        consentAt: new Date(),
        consentVersion: input.consentVersion,
        consentMethod: input.consentMethod,
        consentIpHash: input.consentIpHash,
        personalIdEnc: personalId ? encryptPII(personalId) : null,
        personalIdHash: personalId ? lookupHash(personalId) : null,
        possibleDuplicateOf: likely?.id ?? null,
        createdById: input.createdById,
        enrollments: { create: plan },
      },
      include: { enrollments: true },
    });
  }, TX_OPTS);

  // Emails are queued only after the application is saved; dedupe keys keep retries from duplicating them.
  const settings = await getSettingsFresh();
  const contact = {
    orgName: tr(settings.orgName, input.locale),
    phone: formatPhone(settings.phone),
    email: settings.email,
    address: tr(settings.address, input.locale),
  };
  const byId = new Map(groups.map((g) => [g.id, g]));
  const lines = (l: Locale) =>
    created.enrollments.map((e) => {
      const g = byId.get(e.groupId)!;
      return {
        title: tr(g.course.title, l),
        group: tr(g.label, l),
        schedule: [tr(g.timetable, l), g.startDate ? formatDate(g.startDate, l) : ""].filter(Boolean).join(" · "),
        paid: g.feeMonthly != null || g.requiresPlacementTest,
        waitlist: e.status === "WAITLIST",
      };
    });
  const outboxIds: string[] = [];
  if (input.email && input.sendEmail !== false) {
    const m = await queueEmail({
      dedupeKey: `confirm:${created.id}`,
      to: input.email,
      template: "confirmation",
      locale: input.locale,
      applicationId: created.id,
      payload: { locale: input.locale, firstName: created.firstName, reference: created.reference, courses: lines(input.locale), contact },
    });
    outboxIds.push(m.id);
  }
  const notify = (process.env.ADMIN_NOTIFY_EMAIL || settings.notifyEmails || "")
    .split(/[,;\s]+/)
    .filter(Boolean);
  for (const to of notify) {
    const m = await queueEmail({
      dedupeKey: `admin:${created.id}:${to}`,
      to,
      template: "admin",
      applicationId: created.id,
      payload: {
        reference: created.reference,
        name: `${created.firstName} ${created.lastName}`,
        phone: formatPhone(created.phone),
        courses: lines("ka"),
        adminUrl: `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/admin/registrations/${created.id}`,
        contact: { ...contact, orgName: tr(settings.orgName, "ka"), address: tr(settings.address, "ka") },
      },
    });
    outboxIds.push(m.id);
  }
  return { reference: created.reference, applicationId: created.id, enrollments: created.enrollments, repeated: false, outboxIds };
}

export class CapacityError extends Error {
  constructor() {
    super("capacity");
  }
}

/**
 * Change an enrollment's status. Moving into ACCEPTED/ENROLLED locks the group row and re-counts seats,
 * so two staff accepting the last seat at the same time cannot oversubscribe.
 */
export async function changeEnrollmentStatus(params: {
  enrollmentId: string;
  status: EnrollmentStatus;
  userId: string;
  notify?: boolean;
  testDate?: Date | null;
}) {
  const result = await db.$transaction(async (tx) => {
    const e = await tx.enrollment.findUniqueOrThrow({ where: { id: params.enrollmentId } });
    if (e.status === params.status && params.testDate === undefined) return { e, changed: false };
    const takesSeat = (SEAT_STATUSES as readonly string[]).includes(params.status);
    const hadSeat = (SEAT_STATUSES as readonly string[]).includes(e.status);
    if (takesSeat && !hadSeat) {
      const rows = await tx.$queryRaw<{ capacity: number | null }[]>`
        SELECT "capacity" FROM "CourseGroup" WHERE "id" = ${e.groupId} FOR UPDATE`;
      const capacity = rows[0]?.capacity;
      if (capacity != null) {
        const taken = await tx.enrollment.count({ where: { groupId: e.groupId, status: { in: [...SEAT_STATUSES] } } });
        if (taken >= capacity) throw new CapacityError();
      }
    }
    const updated = await tx.enrollment.update({
      where: { id: e.id },
      data: {
        status: params.status,
        ...(params.testDate !== undefined ? { testDate: params.testDate } : {}),
        ...(params.status === "WAITLIST" ? { waitlistRequested: true } : {}),
      },
    });
    return { e: updated, from: e.status, changed: true };
  }, TX_OPTS);

  if (result.changed) {
    await audit({
      userId: params.userId,
      action: "enrollment.status",
      entity: "Enrollment",
      entityId: params.enrollmentId,
      details: { from: (result as { from?: string }).from ?? null, to: params.status },
    });
  }

  if (params.notify && ["TEST_SCHEDULED", "ACCEPTED", "WAITLIST", "REJECTED"].includes(params.status)) {
    const full = await db.enrollment.findUniqueOrThrow({
      where: { id: params.enrollmentId },
      include: { application: true, group: { include: { course: true } } },
    });
    if (full.application.email) {
      const settings = await getSettingsFresh();
      const l = (["ka", "en", "de"].includes(full.application.locale) ? full.application.locale : "ka") as Locale;
      await queueEmail({
        dedupeKey: `status:${full.id}:${params.status}:${full.testDate?.toISOString() ?? ""}:${Date.now()}`,
        to: full.application.email,
        template: "status",
        locale: l,
        applicationId: full.applicationId,
        payload: {
          locale: l,
          firstName: full.application.firstName,
          reference: full.application.reference,
          courseTitle: `${tr(full.group.course.title, l)} — ${tr(full.group.label, l)}`,
          kind: params.status,
          when: full.testDate ? formatDateTimeLong(full.testDate, l) : "",
          contact: { orgName: tr(settings.orgName, l), phone: formatPhone(settings.phone), email: settings.email, address: tr(settings.address, l) },
        },
      });
    }
  }
  return result.e;
}
