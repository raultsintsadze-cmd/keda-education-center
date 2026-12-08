import "server-only";
import { db } from "./db";
import type { Prisma } from "@/generated/prisma/client";

export async function audit(params: {
  userId?: string | null;
  actorLabel?: string;
  action: string;
  entity: string;
  entityId?: string | null;
  details?: Prisma.InputJsonValue;
  at?: Date;
}) {
  await db.auditLog.create({
    data: {
      userId: params.userId ?? null,
      actorLabel: params.actorLabel ?? null,
      action: params.action,
      entity: params.entity,
      entityId: params.entityId ?? null,
      details: params.details,
      createdAt: params.at,
    },
  });
}
