import { describe, expect, it, beforeAll } from "vitest";
import { randomBytes } from "node:crypto";
import { computeIntake, missingForOpening } from "@/lib/intake";
import { normalizePhone, formatPhone } from "@/lib/phone";
import { ageBandForAge, registrationSchema, personalIdSchema } from "@/lib/validation";
import { formatDateTimeLong, fromTbilisiInput, toTbilisiInput } from "@/lib/time";
import { detectPII, redactPII } from "@/lib/mado/pii";
import { tr } from "@/lib/i18n-text";

const base = { regOpensAt: null, regClosesAt: null, capacity: 10, startDate: new Date(), timetable: { ka: "ორშ 16:00" } };
const now = new Date("2027-01-10T08:00:00Z");

describe("intake state (section A)", () => {
  it("DRAFT stays draft", () => {
    expect(computeIntake({ ...base, intakeState: "DRAFT" }, 0, now).state).toBe("DRAFT");
  });
  it("SCHEDULED before opening time is SCHEDULED, after it is OPEN", () => {
    const g = { ...base, intakeState: "SCHEDULED" as const, regOpensAt: new Date("2027-01-15T06:00:00Z") };
    expect(computeIntake(g, 0, now).state).toBe("SCHEDULED");
    expect(computeIntake(g, 0, new Date("2027-01-15T06:00:00Z")).state).toBe("OPEN");
  });
  it("closes automatically at the close time", () => {
    const g = { ...base, intakeState: "OPEN" as const, regClosesAt: new Date("2027-01-10T09:00:00Z") };
    expect(computeIntake(g, 0, now).state).toBe("OPEN");
    expect(computeIntake(g, 0, new Date("2027-01-10T09:00:00Z")).state).toBe("CLOSED");
  });
  it("FULL is derived from reserved seats while open", () => {
    expect(computeIntake({ ...base, intakeState: "OPEN" }, 10, now).state).toBe("FULL");
    expect(computeIntake({ ...base, intakeState: "OPEN" }, 9, now).seatsLeft).toBe(1);
    expect(computeIntake({ ...base, intakeState: "CLOSED" }, 10, now).state).toBe("CLOSED");
  });
  it("lists fields missing before opening", () => {
    expect(missingForOpening({ startDate: null, timetable: null, capacity: null })).toEqual(["startDate", "timetable", "capacity"]);
    expect(missingForOpening({ startDate: new Date(), timetable: { ka: "x" }, capacity: 5 })).toEqual([]);
  });
});

describe("Tbilisi time", () => {
  it("round-trips datetime-local values in UTC+4", () => {
    const d = fromTbilisiInput("2027-01-15T10:00")!;
    expect(d.toISOString()).toBe("2027-01-15T06:00:00.000Z");
    expect(toTbilisiInput(d)).toBe("2027-01-15T10:00");
  });
  it("formats the Georgian dative date", () => {
    expect(formatDateTimeLong(fromTbilisiInput("2027-01-15T10:00")!, "ka", true)).toBe("15 იანვარს, 10:00");
  });
});

describe("phone", () => {
  it.each(["599279562", "599 27 95 62", "0599279562", "995599279562", "+995 599 27 95 62", "00995599279562"])("normalizes %s", (v) => {
    expect(normalizePhone(v)).toBe("+995599279562");
  });
  it("rejects garbage and formats", () => {
    expect(normalizePhone("12")).toBeNull();
    expect(formatPhone("+995599279562")).toBe("+995 599 27 95 62");
    expect(normalizePhone("+49 151 23456789")).toBe("+4915123456789");
  });
});

describe("registration rules", () => {
  it("age bands: 35 → 18–35, 36 → 36+", () => {
    expect(ageBandForAge(17)).toBe("UNDER_18");
    expect(ageBandForAge(35)).toBe("AGE_18_35");
    expect(ageBandForAge(36)).toBe("AGE_36_PLUS");
  });
  const valid = {
    groupIds: ["g1"],
    firstName: "ნინო",
    lastName: "ბერიძე",
    phone: "599 00 00 00",
    ageBand: "AGE_18_35",
    settlementOther: "აგარა",
    consent: true,
    idempotencyKey: "abcdefgh-1",
    locale: "ka",
  };
  it("accepts a valid adult registration and normalizes the phone", () => {
    const r = registrationSchema.safeParse(valid);
    expect(r.success).toBe(true);
    expect(r.data?.phone).toBe("+995599000000");
  });
  it("requires guardian details and consent for minors", () => {
    const r = registrationSchema.safeParse({ ...valid, ageBand: "UNDER_18" });
    const paths = r.error?.issues.map((i) => i.path[0]);
    expect(paths).toEqual(expect.arrayContaining(["guardianName", "guardianPhone", "guardianConsent"]));
  });
  it("requires consent and a settlement; rejects honeypot", () => {
    expect(registrationSchema.safeParse({ ...valid, consent: false }).success).toBe(false);
    expect(registrationSchema.safeParse({ ...valid, settlementOther: undefined }).success).toBe(false);
    expect(registrationSchema.safeParse({ ...valid, website: "spam" }).success).toBe(false);
  });
  it("personal ID must be 11 digits", () => {
    expect(personalIdSchema.safeParse("0100 1234 567").success).toBe(true);
    expect(personalIdSchema.safeParse("1234").success).toBe(false);
  });
});

describe("PII encryption", () => {
  beforeAll(() => {
    process.env.PII_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    process.env.PII_LOOKUP_KEY = randomBytes(32).toString("base64");
  });
  it("encrypts with a random IV and decrypts; lookup hash is stable", async () => {
    const { encryptPII, decryptPII, lookupHash, maskPersonalId } = await import("@/lib/pii");
    const a = encryptPII("01001234567");
    const b = encryptPII("01001234567");
    expect(a).not.toBe(b);
    expect(a).not.toContain("01001234567");
    expect(decryptPII(a)).toBe("01001234567");
    expect(lookupHash("01001234567")).toBe(lookupHash("01001234567"));
    expect(maskPersonalId("4567")).toBe("•••••••4567");
  });
});

describe("Mado privacy filter", () => {
  it("detects and redacts personal data", () => {
    expect(detectPII("ჩემი პირადი ნომერია 01001234567")).toContain("personalId");
    expect(detectPII("დავიბადე 12.03.2008")).toEqual(expect.arrayContaining(["date"]));
    expect(detectPII("რა ღირს ინგლისური?")).toEqual([]);
    expect(redactPII("ID 01001234567, mail a@b.ge")).toBe("ID [REDACTED], mail [REDACTED]");
  });
});

describe("translations", () => {
  it("falls back to Georgian", () => {
    expect(tr({ ka: "ქართ", en: "" }, "en")).toBe("ქართ");
    expect(tr({ ka: "ქართ", de: "Deutsch" }, "de")).toBe("Deutsch");
  });
});
