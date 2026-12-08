import "server-only";
import { lookupHash } from "./pii";
import { fromTbilisiInput } from "./time";
import { enrollmentStatuses } from "./validation";
import type { Prisma } from "@/generated/prisma/client";

export type RegFilters = {
  q?: string;
  course?: string;
  group?: string;
  status?: string;
  settlement?: string;
  from?: string;
  to?: string;
  mail?: string;
  dup?: string;
};

/** Shared by the registrations list and exports so both always show the same rows. */
export function buildEnrollmentWhere(sp: RegFilters): Prisma.EnrollmentWhereInput {
  const and: Prisma.EnrollmentWhereInput[] = [];
  const q = sp.q?.trim();
  if (q) {
    const digits = q.replace(/\D/g, "");
    const or: Prisma.ApplicationWhereInput[] = [
      { firstName: { contains: q, mode: "insensitive" } },
      { lastName: { contains: q, mode: "insensitive" } },
      { reference: { contains: q.toUpperCase() } },
      { email: { contains: q, mode: "insensitive" } },
    ];
    const parts = q.split(/\s+/);
    if (parts.length === 2) {
      or.push({ firstName: { contains: parts[0], mode: "insensitive" }, lastName: { contains: parts[1], mode: "insensitive" } });
    }
    if (digits.length >= 4 && digits.length !== 11) or.push({ phone: { contains: digits.slice(-9) } });
    if (/^\d{11}$/.test(digits)) {
      try {
        or.push({ personalIdHash: lookupHash(digits) });
      } catch {
        /* key not configured */
      }
    }
    and.push({ application: { OR: or } });
  }
  if (sp.course) and.push({ group: { courseId: sp.course } });
  if (sp.group) and.push({ groupId: sp.group });
  if (sp.status && (enrollmentStatuses as readonly string[]).includes(sp.status)) {
    and.push({ status: sp.status as (typeof enrollmentStatuses)[number] });
  }
  if (sp.settlement) and.push({ application: { settlementId: sp.settlement } });
  const from = fromTbilisiInput(sp.from);
  const to = fromTbilisiInput(sp.to);
  if (from) and.push({ createdAt: { gte: from } });
  if (to) and.push({ createdAt: { lt: new Date(to.getTime() + 864e5) } });
  if (sp.mail === "failed") and.push({ application: { emails: { some: { status: "FAILED" } } } });
  if (sp.dup === "1") and.push({ application: { possibleDuplicateOf: { not: null } } });
  return { AND: and };
}
