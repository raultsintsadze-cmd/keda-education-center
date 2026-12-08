import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";

type Tx = Prisma.TransactionClient | typeof db;

/** Atomic yearly counter: KCE-2026-00042. */
export async function nextReference(prefix: "KCE" | "KCS", tx: Tx = db): Promise<string> {
  const year = new Date().getUTCFullYear();
  const name = `${prefix}-${year}`;
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO "Sequence" ("name", "value") VALUES (${name}, 1)
    ON CONFLICT ("name") DO UPDATE SET "value" = "Sequence"."value" + 1
    RETURNING "value"`;
  return `${name}-${String(rows[0].value).padStart(5, "0")}`;
}
