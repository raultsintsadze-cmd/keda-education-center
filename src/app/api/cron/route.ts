import { syncIntakeStates } from "@/lib/intake-sync";
import { processOutbox } from "@/lib/mail";
import { purgeMadoLogs } from "@/lib/mado/usage";
import { getSettingsFresh } from "@/lib/settings";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Daily housekeeping (Vercel Cron). Public intake state never depends on this — it is computed per request;
 * this only records scheduled transitions in the audit log, retries emails and applies retention.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const settings = await getSettingsFresh();
  const transitions = await syncIntakeStates();
  const mail = await processOutbox({ retryFailed: true });
  const madoPurged = await purgeMadoLogs(settings.madoRetentionDays);
  const rl = await db.rateLimit.deleteMany({ where: { windowStart: { lt: new Date(Date.now() - 2 * 864e5) } } });
  return Response.json({ transitions, emails: mail.length, madoPurged, rateLimitRows: rl.count });
}
