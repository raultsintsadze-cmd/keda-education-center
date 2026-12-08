"use server";

import { after } from "next/server";
import { CONSENT_VERSION, registrationSchema, type RegistrationInput } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { hashIp } from "@/lib/pii";
import { verifyTurnstile } from "@/lib/turnstile";
import { createApplication, RegistrationError } from "@/lib/registration";
import { processOutbox } from "@/lib/mail";
import { syncIntakeStates } from "@/lib/intake-sync";

export type SubmitResult =
  | { ok: true; reference: string; emailQueued: boolean; waitlistGroupIds: string[] }
  | { ok: false; error: string; fieldErrors?: Record<string, string>; groupId?: string };

export async function submitRegistration(input: RegistrationInput): Promise<SubmitResult> {
  const parsed = registrationSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[issue.path.join(".")] ??= issue.message;
    return { ok: false, error: "validation", fieldErrors };
  }
  const data = parsed.data;
  if (data.website) return { ok: false, error: "generic" }; // honeypot

  const ip = await clientIp();
  const ipKey = hashIp(ip);
  if (!(await rateLimit("register", ipKey, 10, 600))) return { ok: false, error: "rateLimited" };
  if (!(await verifyTurnstile(data.turnstileToken, ip))) return { ok: false, error: "captcha" };

  try {
    const res = await createApplication({
      ...data,
      email: data.email,
      consentVersion: CONSENT_VERSION,
      consentMethod: "ONLINE",
      consentIpHash: ipKey,
    });
    // Send after the response; the application is already saved, the outbox makes retries safe.
    after(async () => {
      if (res.outboxIds?.length) await processOutbox({ ids: res.outboxIds });
      await syncIntakeStates();
    });
    return {
      ok: true,
      reference: res.reference,
      emailQueued: Boolean(data.email),
      waitlistGroupIds: res.enrollments.filter((e) => e.status === "WAITLIST").map((e) => e.groupId),
    };
  } catch (e) {
    if (e instanceof RegistrationError) {
      after(() => syncIntakeStates());
      return { ok: false, error: e.code, groupId: e.groupId };
    }
    console.error("[register] unexpected error", e instanceof Error ? e.name : "unknown");
    return { ok: false, error: "generic" };
  }
}
