import "server-only";
import { db } from "../db";

export const currentMonth = (d = new Date()) => d.toISOString().slice(0, 7);

export async function monthlyTokens(): Promise<number> {
  const u = await db.madoUsage.findUnique({ where: { month: currentMonth() } });
  return (u?.inputTokens ?? 0) + (u?.outputTokens ?? 0);
}

export async function addUsage(inputTokens: number, outputTokens: number) {
  const month = currentMonth();
  await db.madoUsage.upsert({
    where: { month },
    create: { month, inputTokens, outputTokens },
    update: { inputTokens: { increment: inputTokens }, outputTokens: { increment: outputTokens } },
  });
}

/** Delete chat logs older than the retention period (days). */
export async function purgeMadoLogs(retentionDays: number) {
  const cutoff = new Date(Date.now() - Math.max(1, retentionDays) * 864e5);
  const r = await db.madoLog.deleteMany({ where: { createdAt: { lt: cutoff } } });
  return r.count;
}
