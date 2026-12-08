import "server-only";
import { headers } from "next/headers";
import { db } from "./db";
import { hashIp } from "./pii";

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "0.0.0.0";
}

/**
 * Fixed-window rate limit stored in Postgres (works across serverless instances).
 * Returns true when the call is allowed.
 */
export async function rateLimit(bucket: string, id: string, limit: number, windowSec: number): Promise<boolean> {
  if (process.env.DISABLE_RATE_LIMIT === "1") return true;
  const key = `${bucket}:${id.length > 40 ? hashIp(id) : id}`;
  const now = new Date();
  const windowStart = new Date(Math.floor(now.getTime() / (windowSec * 1000)) * windowSec * 1000);
  const row = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "windowStart") VALUES (${key}, 1, ${windowStart})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."windowStart" = ${windowStart} THEN "RateLimit"."count" + 1 ELSE 1 END,
      "windowStart" = ${windowStart}
    RETURNING "count"`;
  return (row[0]?.count ?? 1) <= limit;
}

export async function ipKey(): Promise<string> {
  return hashIp(await clientIp());
}
