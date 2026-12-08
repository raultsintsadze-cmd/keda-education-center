"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { audit } from "@/lib/audit";
import { bool, str } from "@/lib/admin-form";
import { CapacityError, changeEnrollmentStatus, createApplication, RegistrationError } from "@/lib/registration";
import { enrollmentStatuses, manualRegistrationSchema, CONSENT_VERSION } from "@/lib/validation";
import { decryptPII, encryptPII, lookupHash, normalizePersonalId } from "@/lib/pii";
import { processOutbox, queueEmail } from "@/lib/mail";
import { fromTbilisiInput } from "@/lib/time";
import { revalidatePublic } from "@/lib/intake-sync";
import { normalizePhone } from "@/lib/phone";
import type { EnrollmentStatus, Prisma } from "@/generated/prisma/client";

const detail = (id: string, q: Record<string, string> = {}) => `/admin/registrations/${id}?${new URLSearchParams(q).toString()}`;

export async function setStatus(fd: FormData) {
  const user = await requireUser();
  const applicationId = str(fd, "applicationId")!;
  const enrollmentId = str(fd, "enrollmentId")!;
  const status = str(fd, "status") as EnrollmentStatus;
  if (!(enrollmentStatuses as readonly string[]).includes(status)) redirect(detail(applicationId, { error: "უცნობი სტატუსი" }));
  const testDateRaw = str(fd, "testDate");
  try {
    await changeEnrollmentStatus({
      enrollmentId,
      status,
      userId: user.id,
      notify: bool(fd, "notify"),
      testDate: status === "TEST_SCHEDULED" ? fromTbilisiInput(testDateRaw) : undefined,
    });
  } catch (e) {
    if (e instanceof CapacityError) redirect(detail(applicationId, { error: "ჯგუფში თავისუფალი ადგილი აღარ არის. ჯერ გაზარდეთ ადგილები ან გადაიყვანეთ მოლოდინის სიაში." }));
    throw e;
  }
  after(async () => {
    await processOutbox();
  });
  revalidatePublic();
  redirect(detail(applicationId, { ok: "status" }));
}

export async function bulkStatus(fd: FormData) {
  const user = await requireUser();
  const ids = fd.getAll("enrollmentId").map(String).filter(Boolean);
  const status = str(fd, "status") as EnrollmentStatus;
  const back = str(fd, "back") ?? "/admin/registrations";
  if (!ids.length || !(enrollmentStatuses as readonly string[]).includes(status)) redirect(back);
  let failed = 0;
  for (const id of ids) {
    try {
      await changeEnrollmentStatus({ enrollmentId: id, status, userId: user.id, notify: bool(fd, "notify") });
    } catch (e) {
      if (e instanceof CapacityError) failed++;
      else throw e;
    }
  }
  after(async () => {
    await processOutbox();
  });
  revalidatePublic();
  const sep = back.includes("?") ? "&" : "?";
  redirect(`${back}${sep}bulk=${ids.length - failed}${failed ? `&bulkFailed=${failed}` : ""}`);
}

export async function saveOnsite(fd: FormData) {
  const user = await requireUser();
  const applicationId = str(fd, "applicationId")!;
  const enrollmentId = str(fd, "enrollmentId")!;
  const certDate = fromTbilisiInput(str(fd, "certificateDate"));
  await db.enrollment.update({
    where: { id: enrollmentId },
    data: {
      onsiteFormSigned: bool(fd, "onsiteFormSigned"),
      idDocumentChecked: bool(fd, "idDocumentChecked"),
      questionnaireDone: bool(fd, "questionnaireDone"),
      testScore: str(fd, "testScore"),
      certificateIssued: bool(fd, "certificateIssued"),
      certificateNo: str(fd, "certificateNo"),
      certificateDate: certDate,
    },
  });
  await audit({ userId: user.id, action: "enrollment.onsite", entity: "Enrollment", entityId: enrollmentId });
  redirect(detail(applicationId, { ok: "saved" }));
}

export async function addNote(fd: FormData) {
  const user = await requireUser();
  const applicationId = str(fd, "applicationId")!;
  const body = str(fd, "body");
  if (body) {
    await db.note.create({ data: { applicationId, userId: user.id, body: body.slice(0, 4000) } });
    await audit({ userId: user.id, action: "note.add", entity: "Application", entityId: applicationId });
  }
  redirect(detail(applicationId, { ok: "note" }));
}

/** Show the full personal ID once; every reveal is logged. */
export async function revealPersonalId(applicationId: string): Promise<string | null> {
  const user = await requireUser();
  const a = await db.application.findUnique({ where: { id: applicationId }, select: { personalIdEnc: true } });
  if (!a?.personalIdEnc) return null;
  await audit({ userId: user.id, action: "pii.reveal", entity: "Application", entityId: applicationId });
  return decryptPII(a.personalIdEnc);
}

/** Record a personal ID verified on site and link enrollments to a learner (one active enrollment per learner+group). */
export async function verifyLearner(fd: FormData) {
  const user = await requireUser();
  const applicationId = str(fd, "applicationId")!;
  const raw = str(fd, "personalId");
  const pid = raw ? normalizePersonalId(raw) : "";
  if (!/^\d{11}$/.test(pid)) redirect(detail(applicationId, { error: "პირადი ნომერი უნდა შედგებოდეს 11 ციფრისგან." }));
  const app = await db.application.findUniqueOrThrow({ where: { id: applicationId }, include: { enrollments: true } });
  const hash = lookupHash(pid);
  const learner =
    (await db.learner.findUnique({ where: { personalIdHash: hash } })) ??
    (await db.learner.create({ data: { firstName: app.firstName, lastName: app.lastName, personalIdEnc: encryptPII(pid), personalIdHash: hash } }));
  try {
    await db.$transaction([
      db.application.update({ where: { id: applicationId }, data: { personalIdEnc: encryptPII(pid), personalIdHash: hash } }),
      ...app.enrollments.map((e) => db.enrollment.update({ where: { id: e.id }, data: { learnerId: learner.id } })),
    ]);
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") {
      redirect(detail(applicationId, { error: "ამ პირს უკვე აქვს აქტიური ჩანაწერი იმავე ჯგუფში. შეამოწმეთ დუბლიკატი." }));
    }
    throw e;
  }
  await audit({ userId: user.id, action: "learner.verify", entity: "Application", entityId: applicationId, details: { learnerId: learner.id } });
  redirect(detail(applicationId, { ok: "verified" }));
}

export async function resendConfirmation(fd: FormData) {
  const user = await requireUser();
  const applicationId = str(fd, "applicationId")!;
  const original = await db.emailOutbox.findFirst({ where: { applicationId, template: "confirmation" }, orderBy: { createdAt: "desc" } });
  if (!original) redirect(detail(applicationId, { error: "დადასტურების წერილი ვერ მოიძებნა (ელფოსტა არ იყო მითითებული)." }));
  await queueEmail({
    dedupeKey: `confirm:${applicationId}:resend:${Date.now()}`,
    to: original!.to,
    template: "confirmation",
    locale: original!.locale,
    applicationId,
    payload: original!.payload as Prisma.InputJsonValue,
  });
  await audit({ userId: user.id, action: "email.resend", entity: "Application", entityId: applicationId });
  after(async () => {
    await processOutbox();
  });
  redirect(detail(applicationId, { ok: "resent" }));
}

export async function retryFailedEmails(fd: FormData) {
  await requireUser();
  const back = str(fd, "back") ?? "/admin";
  await processOutbox({ retryFailed: true });
  redirect(back);
}

export async function manualRegister(fd: FormData) {
  const user = await requireUser();
  const parsed = manualRegistrationSchema.safeParse({
    groupIds: fd.getAll("groupIds").map(String),
    firstName: fd.get("firstName"),
    lastName: fd.get("lastName"),
    phone: fd.get("phone"),
    email: fd.get("email") || undefined,
    ageBand: fd.get("ageBand"),
    grade: fd.get("grade") || undefined,
    guardianName: fd.get("guardianName") || undefined,
    guardianPhone: fd.get("guardianPhone") || undefined,
    settlementId: fd.get("settlementId") || undefined,
    settlementOther: fd.get("settlementOther") || undefined,
    personalId: fd.get("personalId") || undefined,
    comment: fd.get("comment") || undefined,
    sendEmail: bool(fd, "sendEmail"),
  });
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))].join(", ");
    redirect(`/admin/registrations/new?error=${encodeURIComponent(`შეამოწმეთ ველები: ${fields}`)}`);
  }
  const d = parsed.data!;
  const phone = normalizePhone(d.phone) ?? d.phone;
  try {
    const res = await createApplication({
      groupIds: d.groupIds,
      firstName: d.firstName,
      lastName: d.lastName,
      phone,
      email: d.email,
      ageBand: d.ageBand,
      grade: d.grade,
      guardianName: d.guardianName,
      guardianPhone: d.guardianPhone ? normalizePhone(d.guardianPhone) ?? d.guardianPhone : undefined,
      guardianConsent: d.ageBand === "UNDER_18",
      settlementId: d.settlementId,
      settlementOther: d.settlementOther,
      comment: d.comment,
      locale: "ka",
      idempotencyKey: `manual:${randomUUID()}`,
      consentVersion: CONSENT_VERSION,
      consentMethod: "PAPER",
      personalId: d.personalId,
      createdById: user.id,
      staffOverride: true,
      sendEmail: d.sendEmail,
    });
    await audit({ userId: user.id, action: "application.manual", entity: "Application", entityId: res.applicationId });
    after(async () => {
      await processOutbox();
    });
    revalidatePublic();
    redirect(detail(res.applicationId, { ok: "created" }));
  } catch (e) {
    if (e instanceof RegistrationError) {
      const msg: Record<string, string> = {
        gradeIneligible: "კლასი არ შეესაბამება ჯგუფის მოთხოვნას.",
        alreadyRegistered: "ეს პირი (სახელი + ტელეფონი) უკვე რეგისტრირებულია ამ ჯგუფში.",
        unknownGroup: "ჯგუფი ვერ მოიძებნა ან მონახაზია.",
        groupFull: "ჯგუფი სავსეა.",
        groupNotOpen: "ჯგუფი არ არის ღია.",
      };
      redirect(`/admin/registrations/new?error=${encodeURIComponent(msg[e.code])}`);
    }
    throw e;
  }
}
