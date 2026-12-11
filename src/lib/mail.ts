import "server-only";
import nodemailer from "nodemailer";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "./db";
import type { Prisma } from "@/generated/prisma/client";
import { renderAdminNotice, renderConfirmation, renderSimple, renderStatus } from "@/emails/templates";

export function smtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;
function getTransport() {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT ?? 465);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

/** Deliver one message. Without SMTP in development, writes to ./mail-sink instead (synthetic data only). */
async function deliver(to: string, subject: string, html: string): Promise<"SENT" | "SKIPPED"> {
  if (process.env.MAIL_FAIL === "1") throw new Error("Simulated SMTP failure (MAIL_FAIL=1)");
  if (!smtpConfigured()) {
    if (process.env.NODE_ENV !== "production") {
      const dir = path.join(process.cwd(), "mail-sink");
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, `${Date.now()}-${to.replace(/[^a-z0-9@.]/gi, "_")}.html`), `<!-- ${subject} -->\n${html}`);
    }
    return "SKIPPED";
  }
  await getTransport().sendMail({
    from: process.env.MAIL_FROM ?? process.env.SMTP_USER,
    to,
    subject,
    html,
  });
  return "SENT";
}

/** Queue an email. The dedupe key makes retries of the same submission/status change idempotent. */
export async function queueEmail(params: {
  dedupeKey: string;
  to: string;
  template: "confirmation" | "status" | "admin" | "simple";
  locale?: string;
  payload: Prisma.InputJsonValue;
  applicationId?: string;
}) {
  return db.emailOutbox.upsert({
    where: { dedupeKey: params.dedupeKey },
    create: {
      dedupeKey: params.dedupeKey,
      to: params.to,
      template: params.template,
      locale: params.locale ?? "ka",
      payload: params.payload,
      applicationId: params.applicationId,
    },
    update: {},
  });
}

async function renderOutbox(template: string, payload: Record<string, unknown>) {
  switch (template) {
    case "confirmation":
      return renderConfirmation(payload as unknown as Parameters<typeof renderConfirmation>[0]);
    case "status":
      return renderStatus(payload as unknown as Parameters<typeof renderStatus>[0]);
    case "admin":
      return renderAdminNotice(payload as unknown as Parameters<typeof renderAdminNotice>[0]);
    default:
      return renderSimple(payload as unknown as Parameters<typeof renderSimple>[0]);
  }
}

/** Send pending (or failed, if retry) messages. Never logs addresses or content. */
export async function processOutbox(opts: { ids?: string[]; retryFailed?: boolean } = {}) {
  const pending = await db.emailOutbox.findMany({
    where: {
      ...(opts.ids ? { id: { in: opts.ids } } : {}),
      status: { in: opts.retryFailed ? ["PENDING", "FAILED"] : ["PENDING"] },
      attempts: { lt: 5 },
    },
    take: 20,
  });
  const results: { id: string; status: string }[] = [];
  for (const m of pending) {
    // Claim the row so concurrent workers don't double-send.
    const claimed = await db.emailOutbox.updateMany({
      where: { id: m.id, status: m.status, attempts: m.attempts },
      data: { attempts: { increment: 1 } },
    });
    if (claimed.count === 0) continue;
    try {
      const { subject, html } = await renderOutbox(m.template, m.payload as Record<string, unknown>);
      const status = await deliver(m.to, subject, html);
      await db.emailOutbox.update({ where: { id: m.id }, data: { status, sentAt: new Date(), lastError: null } });
      results.push({ id: m.id, status });
    } catch (e) {
      const msg = e instanceof Error ? e.message.slice(0, 300) : "unknown error";
      await db.emailOutbox.update({ where: { id: m.id }, data: { status: "FAILED", lastError: msg } });
      console.error(`[mail] delivery failed for outbox ${m.id}`);
      results.push({ id: m.id, status: "FAILED" });
    }
  }
  return results;
}
