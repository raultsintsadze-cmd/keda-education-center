import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { cleanupE2E, db, makeGroup } from "../e2e/helpers";
import { CapacityError, changeEnrollmentStatus, createApplication, RegistrationError, type NewApplication } from "@/lib/registration";
import { processOutbox } from "@/lib/mail";

// All applicants below are synthetic. Groups are tagged e2e-* and removed afterwards.

let staffId: string;
let seq = 0;

function applicant(over: Partial<NewApplication> & { groupIds: string[] }): NewApplication {
  seq++;
  return {
    firstName: "ტესტი",
    lastName: `სინთეტიკური${Date.now() % 100000}${seq}`,
    phone: `+99559${String(Date.now()).slice(-5)}${String(seq).padStart(2, "0")}`,
    ageBand: "AGE_18_35",
    locale: "ka",
    idempotencyKey: randomUUID(),
    consentVersion: "test",
    consentMethod: "ONLINE",
    ...over,
  };
}

async function codeOf(p: Promise<unknown>) {
  try {
    await p;
    return "ok";
  } catch (e) {
    if (e instanceof RegistrationError) return e.code;
    if (e instanceof CapacityError) return "capacity";
    throw e;
  }
}

beforeAll(async () => {
  const admin = await db.user.findFirstOrThrow({ where: { role: "ADMIN", active: true } });
  staffId = admin.id;
});

afterAll(async () => {
  await cleanupE2E();
});

describe("registration rules", () => {
  it("one submission for two courses creates one application with two enrollments", async () => {
    const a = await makeGroup({ state: "OPEN" });
    const b = await makeGroup({ state: "OPEN" });
    const res = await createApplication(applicant({ groupIds: [a.group.id, b.group.id] }));
    expect(res.reference).toMatch(/^KCE-\d{4}-\d{5}$/);
    expect(res.enrollments.map((e) => e.status).sort()).toEqual(["NEW", "NEW"]);
  });

  it("retrying the same submission returns the original receipt and creates nothing new", async () => {
    const { group } = await makeGroup({ state: "OPEN" });
    const input = applicant({ groupIds: [group.id], email: "learner@example.test" });
    const first = await createApplication(input);
    const again = await createApplication(input);
    expect(again.repeated).toBe(true);
    expect(again.reference).toBe(first.reference);
    expect(await db.enrollment.count({ where: { groupId: group.id } })).toBe(1);
    expect(await db.emailOutbox.count({ where: { applicationId: first.applicationId, template: "confirmation" } })).toBe(1);
  });

  it("the same person (name + phone) cannot apply twice to the same group", async () => {
    const { group } = await makeGroup({ state: "OPEN" });
    const p = applicant({ groupIds: [group.id] });
    await createApplication(p);
    const code = await codeOf(createApplication({ ...p, firstName: ` ${p.firstName.toUpperCase()} `, idempotencyKey: randomUUID() }));
    expect(code).toBe("alreadyRegistered");
  });

  it("siblings sharing a household phone can both apply; neither is flagged as a duplicate", async () => {
    const { group } = await makeGroup({ state: "OPEN" });
    const phone = "+995599123450";
    const one = await createApplication(applicant({ groupIds: [group.id], firstName: "ნინო", lastName: "სინთეტიკური-და", phone }));
    const two = await createApplication(applicant({ groupIds: [group.id], firstName: "გიორგი", lastName: "სინთეტიკური-და", phone }));
    expect(await db.enrollment.count({ where: { groupId: group.id } })).toBe(2);
    const second = await db.application.findUniqueOrThrow({ where: { id: two.applicationId } });
    expect(second.possibleDuplicateOf).toBeNull();
    expect(one.applicationId).not.toBe(two.applicationId);
  });

  it("phone-only applicants (no email) get a receipt and no applicant email", async () => {
    const { group } = await makeGroup({ state: "OPEN" });
    const res = await createApplication(applicant({ groupIds: [group.id] }));
    expect(res.reference).toBeTruthy();
    expect(await db.emailOutbox.count({ where: { applicationId: res.applicationId, template: "confirmation" } })).toBe(0);
  });

  it("one full and one open group: rejected unless the waitlist is chosen, then WAITLIST + NEW", async () => {
    const full = await makeGroup({ state: "OPEN", capacity: 1 });
    const open = await makeGroup({ state: "OPEN" });
    const seat = await createApplication(applicant({ groupIds: [full.group.id] }));
    await changeEnrollmentStatus({ enrollmentId: seat.enrollments[0].id, status: "ACCEPTED", userId: staffId });

    expect(await codeOf(createApplication(applicant({ groupIds: [full.group.id, open.group.id] })))).toBe("groupFull");
    const res = await createApplication(applicant({ groupIds: [full.group.id, open.group.id], waitlistGroupIds: [full.group.id] }));
    const byGroup = new Map(res.enrollments.map((e) => [e.groupId, e.status]));
    expect(byGroup.get(full.group.id)).toBe("WAITLIST");
    expect(byGroup.get(open.group.id)).toBe("NEW");
  });

  it("NEW and TEST_SCHEDULED do not reserve a seat; ACCEPTED does", async () => {
    const { group } = await makeGroup({ state: "OPEN", capacity: 1 });
    const a = await createApplication(applicant({ groupIds: [group.id] }));
    await changeEnrollmentStatus({ enrollmentId: a.enrollments[0].id, status: "TEST_SCHEDULED", userId: staffId, testDate: new Date(Date.now() + 864e5) });
    expect(await codeOf(createApplication(applicant({ groupIds: [group.id] })))).toBe("ok");
    await changeEnrollmentStatus({ enrollmentId: a.enrollments[0].id, status: "ACCEPTED", userId: staffId });
    expect(await codeOf(createApplication(applicant({ groupIds: [group.id] })))).toBe("groupFull");
  });

  it("two staff accepting the last seat at the same time: exactly one succeeds", async () => {
    const { group } = await makeGroup({ state: "OPEN", capacity: 1 });
    const a = await createApplication(applicant({ groupIds: [group.id] }));
    const b = await createApplication(applicant({ groupIds: [group.id] }));
    const results = await Promise.all([
      codeOf(changeEnrollmentStatus({ enrollmentId: a.enrollments[0].id, status: "ACCEPTED", userId: staffId })),
      codeOf(changeEnrollmentStatus({ enrollmentId: b.enrollments[0].id, status: "ACCEPTED", userId: staffId })),
    ]);
    expect(results.sort()).toEqual(["capacity", "ok"]);
    expect(await db.enrollment.count({ where: { groupId: group.id, status: "ACCEPTED" } })).toBe(1);
  });

  it("grade-restricted groups reject applicants outside the grades", async () => {
    const { group } = await makeGroup({ state: "OPEN", minGrade: 9, maxGrade: 11 });
    expect(await codeOf(createApplication(applicant({ groupIds: [group.id], ageBand: "UNDER_18", grade: 12, guardianName: "მშობელი", guardianPhone: "+995599000001", guardianConsent: true })))).toBe("gradeIneligible");
    expect(await codeOf(createApplication(applicant({ groupIds: [group.id], ageBand: "UNDER_18", grade: 10, guardianName: "მშობელი", guardianPhone: "+995599000001", guardianConsent: true })))).toBe("ok");
  });

  it("closed and scheduled groups reject public applications; staff walk-ins may override", async () => {
    const closed = await makeGroup({ state: "CLOSED" });
    expect(await codeOf(createApplication(applicant({ groupIds: [closed.group.id] })))).toBe("groupNotOpen");
    expect(await codeOf(createApplication(applicant({ groupIds: [closed.group.id], staffOverride: true, consentMethod: "PAPER" })))).toBe("ok");
  });

  it("personal ID given at a walk-in is stored encrypted with a keyed hash, never in plain text", async () => {
    const { group } = await makeGroup({ state: "OPEN" });
    const res = await createApplication(applicant({ groupIds: [group.id], personalId: "01 234 567 890", staffOverride: true, consentMethod: "PAPER" }));
    const a = await db.application.findUniqueOrThrow({ where: { id: res.applicationId } });
    expect(a.personalIdEnc).toBeTruthy();
    expect(a.personalIdEnc).not.toContain("01234567890");
    expect(a.personalIdHash).toMatch(/^[0-9a-f]{64}$|^[A-Za-z0-9+/=_-]{20,}$/);
  });
});

describe("email outbox", () => {
  it("a failed SMTP delivery is recorded as FAILED and succeeds on retry without duplicating", async () => {
    const { group } = await makeGroup({ state: "OPEN" });
    const res = await createApplication(applicant({ groupIds: [group.id], email: "learner@example.test" }));
    const ids = res.outboxIds!;
    expect(ids.length).toBeGreaterThan(0);

    process.env.MAIL_FAIL = "1";
    try {
      const failed = await processOutbox({ ids });
      expect(failed.every((r) => r.status === "FAILED")).toBe(true);
    } finally {
      delete process.env.MAIL_FAIL;
    }
    const row = await db.emailOutbox.findUniqueOrThrow({ where: { id: ids[0] } });
    expect(row.status).toBe("FAILED");
    expect(row.lastError).toContain("Simulated");

    // Without retryFailed, failed messages are left alone.
    expect(await processOutbox({ ids })).toEqual([]);
    const retried = await processOutbox({ ids, retryFailed: true });
    expect(retried.every((r) => r.status === "SKIPPED" || r.status === "SENT")).toBe(true);
    expect(await db.emailOutbox.count({ where: { applicationId: res.applicationId, template: "confirmation" } })).toBe(1);
    const after = await db.emailOutbox.findUniqueOrThrow({ where: { id: ids[0] } });
    expect(after.attempts).toBe(2);
    expect(after.lastError).toBeNull();
  });

  it("the applicant confirmation never contains a personal ID", async () => {
    const { group } = await makeGroup({ state: "OPEN" });
    const res = await createApplication(
      applicant({ groupIds: [group.id], email: "learner@example.test", personalId: "01234567890", staffOverride: true, consentMethod: "PAPER" }),
    );
    const rows = await db.emailOutbox.findMany({ where: { applicationId: res.applicationId } });
    for (const r of rows) expect(JSON.stringify(r.payload)).not.toContain("01234567890");
  });
});
