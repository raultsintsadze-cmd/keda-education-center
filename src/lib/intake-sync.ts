import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { db } from "./db";
import { reservedSeatsByGroup } from "./catalog";
import { computeIntake } from "./intake";

/**
 * Record automatic (schedule-driven) intake transitions in the audit log and revalidate public pages.
 * Public state itself is always computed at request time; this only keeps the audit trail and caches fresh.
 * Safe to call often: each transition is claimed atomically, so it is logged once.
 */
export async function syncIntakeStates(now = new Date()): Promise<number> {
  const groups = await db.courseGroup.findMany({ where: { intakeState: { in: ["SCHEDULED", "OPEN"] } } });
  if (groups.length === 0) return 0;
  const reserved = await reservedSeatsByGroup(groups.map((g) => g.id));
  let changed = 0;
  for (const g of groups) {
    const state = computeIntake(g, reserved.get(g.id) ?? 0, now).state;
    if (state === g.lastEffectiveState) continue;
    const claimed = await db.courseGroup.updateMany({
      where: { id: g.id, lastEffectiveState: g.lastEffectiveState },
      data: { lastEffectiveState: state },
    });
    if (claimed.count === 0) continue;
    changed++;
    if (g.lastEffectiveState != null && (state === "OPEN" || state === "CLOSED")) {
      const at = state === "OPEN" ? g.regOpensAt ?? now : g.regClosesAt ?? now;
      await db.auditLog.create({
        data: {
          actorLabel: "schedule",
          action: state === "OPEN" ? "group.opened.scheduled" : "group.closed.scheduled",
          entity: "CourseGroup",
          entityId: g.id,
          details: { from: g.lastEffectiveState, to: state, scheduledAt: at.toISOString(), recordedAt: now.toISOString() },
        },
      });
    }
  }
  if (changed > 0) revalidatePublic();
  return changed;
}

export function revalidatePublic() {
  try {
    revalidateTag("catalog", "max");
    revalidatePath("/[locale]", "layout");
  } catch {
    // Called outside a request scope (e.g. scripts) — nothing to revalidate.
  }
}
