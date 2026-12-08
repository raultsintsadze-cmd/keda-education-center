import "server-only";
import { db } from "./db";
import { tr } from "./i18n-text";
import { getSettingsFresh } from "./settings";
import { ageBandLabel } from "./admin-labels";

export type ReportTable = { title: string; rows: { label: string; value: string }[] };

const PARTICIPATING = ["ACCEPTED", "ENROLLED", "COMPLETED"] as const;

/**
 * Anonymised aggregate report for donors. No names, contacts or IDs; any count below the
 * suppression threshold (but above zero) is shown as "<N" so small groups cannot be identified.
 */
export async function buildDonorReport(year?: number): Promise<{ threshold: number; tables: ReportTable[]; period: string }> {
  const settings = await getSettingsFresh();
  const threshold = Math.max(2, settings.reportSuppressionThreshold || 5);
  const range = year ? { gte: new Date(Date.UTC(year, 0, 1, -4)), lt: new Date(Date.UTC(year + 1, 0, 1, -4)) } : undefined;
  const enrollments = await db.enrollment.findMany({
    where: { status: { in: [...PARTICIPATING] }, ...(range ? { createdAt: range } : {}) },
    select: {
      status: true,
      certificateIssued: true,
      learnerId: true,
      applicationId: true,
      group: { select: { course: { select: { title: true } } } },
      application: { select: { ageBand: true, gender: true, settlementId: true, settlementOther: true, idpStatus: true } },
    },
  });
  const settlements = new Map((await db.settlement.findMany()).map((s) => [s.id, tr(s.name, "ka")]));
  const sup = (n: number) => (n > 0 && n < threshold ? `<${threshold}` : String(n));
  const tally = (key: (e: (typeof enrollments)[number]) => string) => {
    const m = new Map<string, number>();
    for (const e of enrollments) m.set(key(e), (m.get(key(e)) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([label, n]) => ({ label, value: sup(n) }));
  };
  const people = new Set(enrollments.map((e) => e.learnerId ?? e.applicationId));
  const genderLabel: Record<string, string> = { FEMALE: "ქალი", MALE: "კაცი", OTHER: "სხვა", SKIP: "არ მიუთითა" };
  const idp: Record<string, string> = { YES: "კი", NO: "არა", SKIP: "არ მიუთითა" };

  return {
    threshold,
    period: year ? String(year) : "ყველა წელი",
    tables: [
      {
        title: "მთლიანი",
        rows: [
          { label: "მონაწილეობა (კურსი × პირი)", value: sup(enrollments.length) },
          { label: "უნიკალური მონაწილე (მიახლოებით)", value: sup(people.size) },
          { label: "გაცემული სერტიფიკატი", value: sup(enrollments.filter((e) => e.certificateIssued).length) },
          { label: "დასრულებული", value: sup(enrollments.filter((e) => e.status === "COMPLETED").length) },
        ],
      },
      { title: "კურსის მიხედვით", rows: tally((e) => tr(e.group.course.title, "ka")) },
      { title: "ასაკის მიხედვით", rows: tally((e) => ageBandLabel[e.application.ageBand]) },
      { title: "სქესის მიხედვით", rows: tally((e) => genderLabel[e.application.gender ?? "SKIP"] ?? "არ მიუთითა") },
      {
        title: "დასახლების მიხედვით",
        rows: tally((e) => (e.application.settlementId ? settlements.get(e.application.settlementId) ?? "სხვა" : "სხვა")),
      },
      { title: "დევნილის სტატუსი", rows: tally((e) => idp[e.application.idpStatus ?? "SKIP"] ?? "არ მიუთითა") },
    ],
  };
}
