/**
 * Shared Zod schemas (client + server). Error messages are i18n keys under "validation.*".
 */
import { z } from "zod";
import { normalizePhone } from "./phone";

export const CONSENT_VERSION = "privacy-2026-12-v1";

const phoneField = z
  .string()
  .trim()
  .min(1, "required")
  .refine((v) => normalizePhone(v) !== null, "phone")
  .transform((v) => normalizePhone(v)!);

const optionalPhone = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined))
  .refine((v) => v === undefined || normalizePhone(v) !== null, "phone")
  .transform((v) => (v ? normalizePhone(v)! : undefined));

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "tooLong")
    .optional()
    .transform((v) => (v ? v : undefined));

const name = z.string().trim().min(1, "required").max(80, "tooLong");

/** Georgian personal number: exactly 11 digits. */
export const personalIdSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/\s/g, ""))
  .refine((v) => /^\d{11}$/.test(v), "personalId");

export const ageBands = ["UNDER_18", "AGE_18_35", "AGE_36_PLUS"] as const;

/** Age band from a stated age. 35 → 18–35, 36 → 36+. Never inferred from school grade. */
export function ageBandForAge(age: number): (typeof ageBands)[number] {
  if (age < 18) return "UNDER_18";
  if (age <= 35) return "AGE_18_35";
  return "AGE_36_PLUS";
}

export const registrationSchema = z
  .object({
    groupIds: z.array(z.string().min(1)).min(1, "chooseGroup").max(6, "tooMany"),
    waitlistGroupIds: z.array(z.string()).default([]),
    firstName: name,
    lastName: name,
    phone: phoneField,
    email: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v.toLowerCase() : undefined))
      .refine((v) => v === undefined || z.email().safeParse(v).success, "email"),
    ageBand: z.enum(ageBands, { message: "required" }),
    grade: z
      .union([z.number(), z.string()])
      .optional()
      .transform((v) => (v === undefined || v === "" ? undefined : Number(v)))
      .refine((v) => v === undefined || (Number.isInteger(v) && v >= 1 && v <= 12), "grade"),
    guardianName: optionalText(120),
    guardianPhone: optionalPhone,
    guardianConsent: z.boolean().default(false),
    // "__other" is the form's "another village" choice: the name then comes from settlementOther.
    settlementId: optionalText(60).transform((v) => (v === "__other" ? undefined : v)),
    settlementOther: optionalText(120),
    // Optional selects submit "" when left empty.
    gender: z.preprocess((v) => (v === "" ? undefined : v), z.enum(["FEMALE", "MALE", "OTHER", "SKIP"]).optional()),
    idpStatus: z.preprocess((v) => (v === "" ? undefined : v), z.enum(["YES", "NO", "SKIP"]).optional()),
    heardFrom: optionalText(200),
    comment: optionalText(1000),
    consent: z.literal(true, { message: "consent" }),
    idempotencyKey: z.string().min(8).max(100),
    locale: z.enum(["ka", "en", "de"]),
    website: z.string().max(0, "spam").optional(), // honeypot
    turnstileToken: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.ageBand === "UNDER_18") {
      if (!v.guardianName) ctx.addIssue({ code: "custom", path: ["guardianName"], message: "required" });
      if (!v.guardianPhone) ctx.addIssue({ code: "custom", path: ["guardianPhone"], message: "required" });
      if (!v.guardianConsent) ctx.addIssue({ code: "custom", path: ["guardianConsent"], message: "guardianConsent" });
    }
    if (!v.settlementId && !v.settlementOther) {
      ctx.addIssue({ code: "custom", path: ["settlementId"], message: "required" });
    }
  });

export type RegistrationInput = z.input<typeof registrationSchema>;
export type RegistrationData = z.output<typeof registrationSchema>;

/** Staff-entered (walk-in / phone) registration: consent collected on paper, email optional, personal ID optional. */
export const manualRegistrationSchema = z.object({
  groupIds: z.array(z.string().min(1)).min(1, "chooseGroup"),
  firstName: name,
  lastName: name,
  phone: phoneField,
  email: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v.toLowerCase() : undefined))
    .refine((v) => v === undefined || z.email().safeParse(v).success, "email"),
  ageBand: z.enum(ageBands),
  grade: z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : undefined)),
  guardianName: optionalText(120),
  guardianPhone: optionalPhone,
  settlementId: optionalText(60),
  settlementOther: optionalText(120),
  personalId: z
    .string()
    .optional()
    .transform((v) => (v ? v.replace(/\s/g, "") : undefined))
    .refine((v) => v === undefined || /^\d{11}$/.test(v), "personalId"),
  comment: optionalText(1000),
  sendEmail: z.boolean().default(false),
});

export const contactSchema = z.object({
  name: name,
  phone: optionalPhone,
  email: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .refine((v) => v === undefined || z.email().safeParse(v).success, "email"),
  message: z.string().trim().min(5, "tooShort").max(3000, "tooLong"),
  locale: z.enum(["ka", "en", "de"]),
  website: z.string().max(0, "spam").optional(),
});

export const learnWishSchema = z.object({
  topic: z.string().trim().min(2, "required").max(200, "tooLong"),
  village: z.string().trim().min(1, "required").max(120, "tooLong"),
  preferredTime: optionalText(120),
  contactName: optionalText(120),
  contactPhone: optionalPhone,
  locale: z.enum(["ka", "en", "de"]),
  website: z.string().max(0, "spam").optional(),
});

export const teachOfferSchema = z.object({
  topic: z.string().trim().min(2, "required").max(200, "tooLong"),
  audience: z.string().trim().min(1, "required").max(200, "tooLong"),
  details: optionalText(1500),
  contactName: name,
  contactMethod: z.string().trim().min(3, "required").max(200, "tooLong"),
  village: optionalText(120),
  locale: z.enum(["ka", "en", "de"]),
  website: z.string().max(0, "spam").optional(),
});

/** Statuses an enrollment can move to. */
export const enrollmentStatuses = [
  "NEW", "CONTACTED", "TEST_SCHEDULED", "ACCEPTED", "ENROLLED", "COMPLETED", "WAITLIST", "REJECTED", "CANCELLED",
] as const;
