"use server";

import { after } from "next/server";
import { contactSchema, learnWishSchema, teachOfferSchema } from "@/lib/validation";
import { ipKey, rateLimit } from "@/lib/rate-limit";
import { db } from "@/lib/db";
import { nextReference } from "@/lib/reference";
import { processOutbox, queueEmail } from "@/lib/mail";
import { getSettingsFresh } from "@/lib/settings";
import { tr } from "@/lib/i18n-text";
import { formatPhone } from "@/lib/phone";

export type FormResult = { ok: true; reference?: string } | { ok: false; error: string; fieldErrors?: Record<string, string> };

function fieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) out[i.path.join(".")] ??= i.message;
  return out;
}

async function notifyCenter(subject: string, lines: string[], dedupeKey: string) {
  const settings = await getSettingsFresh();
  const to = (process.env.ADMIN_NOTIFY_EMAIL || settings.notifyEmails).split(/[,;\s]+/).filter(Boolean);
  const contact = { orgName: tr(settings.orgName, "ka"), phone: formatPhone(settings.phone), email: settings.email, address: tr(settings.address, "ka") };
  const ids: string[] = [];
  for (const addr of to) {
    const m = await queueEmail({ dedupeKey: `${dedupeKey}:${addr}`, to: addr, template: "simple", payload: { subject, lines, contact } });
    ids.push(m.id);
  }
  after(() => processOutbox({ ids }));
}

export async function sendContact(input: unknown): Promise<FormResult> {
  const p = contactSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "validation", fieldErrors: fieldErrors(p.error.issues) };
  if (p.data.website) return { ok: false, error: "spam" };
  if (!(await rateLimit("contact", await ipKey(), 5, 600))) return { ok: false, error: "rateLimited" };
  const msg = await db.contactMessage.create({
    data: { name: p.data.name, phone: p.data.phone, email: p.data.email, message: p.data.message, locale: p.data.locale },
  });
  await notifyCenter("ახალი შეტყობინება საიტიდან", [
    `${p.data.name}${p.data.phone ? ` · ${p.data.phone}` : ""}${p.data.email ? ` · ${p.data.email}` : ""}`,
    p.data.message,
    `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/admin/inbox`,
  ], `contact:${msg.id}`);
  return { ok: true };
}

export async function sendLearnWish(input: unknown): Promise<FormResult> {
  const p = learnWishSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "validation", fieldErrors: fieldErrors(p.error.issues) };
  if (p.data.website) return { ok: false, error: "spam" };
  if (!(await rateLimit("community", await ipKey(), 6, 600))) return { ok: false, error: "rateLimited" };
  const reference = await nextReference("KCS");
  await db.communitySubmission.create({
    data: {
      type: "LEARN_WISH", reference, topic: p.data.topic, village: p.data.village, preferredTime: p.data.preferredTime,
      contactName: p.data.contactName, contactPhone: p.data.contactPhone, locale: p.data.locale,
    },
  });
  await notifyCenter(`„რა გინდა ისწავლო“ — ${reference}`, [`${p.data.topic} · ${p.data.village}`, `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/admin/inbox`], `learn:${reference}`);
  return { ok: true, reference };
}

export async function sendTeachOffer(input: unknown): Promise<FormResult> {
  const p = teachOfferSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "validation", fieldErrors: fieldErrors(p.error.issues) };
  if (p.data.website) return { ok: false, error: "spam" };
  if (!(await rateLimit("community", await ipKey(), 6, 600))) return { ok: false, error: "rateLimited" };
  const reference = await nextReference("KCS");
  await db.communitySubmission.create({
    data: {
      type: "TEACH_OFFER", reference, topic: p.data.topic, audience: p.data.audience, details: p.data.details,
      contactName: p.data.contactName, contactMethod: p.data.contactMethod, village: p.data.village, locale: p.data.locale,
    },
  });
  await notifyCenter(`„ერთმანეთს ვასწავლით“ — ${reference}`, [`${p.data.topic} · ${p.data.audience}`, `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/admin/inbox`], `teach:${reference}`);
  return { ok: true, reference };
}
