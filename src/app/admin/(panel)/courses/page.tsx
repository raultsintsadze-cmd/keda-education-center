import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { tr } from "@/lib/i18n-text";
import { reservedSeatsByGroup, withIntake } from "@/lib/catalog";
import { fmtAdmin, intakeBadge, intakeLabel } from "@/lib/admin-labels";

export const dynamic = "force-dynamic";

export default async function CoursesAdmin() {
  await requireUser();
  const courses = await db.course.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { groups: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] } },
  });
  const reserved = await reservedSeatsByGroup(courses.flatMap((c) => c.groups.map((g) => g.id)));
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-3xl font-semibold">კურსები და ჯგუფები</h1>
        <Link href="/admin/courses/new" className="btn btn-primary">ახალი კურსი</Link>
      </div>
      <ul className="space-y-4">
        {courses.map((c) => {
          const groups = withIntake(c.groups, reserved);
          return (
            <li key={c.id} className="rounded-lg border border-line bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Link href={`/admin/courses/${c.id}`} className="link font-serif text-lg font-semibold">
                    {tr(c.title, "ka")}
                  </Link>
                  <p className="text-sm text-muted">
                    {c.type === "PAID" ? "ფასიანი" : "უფასო"} · {c.published ? "გამოქვეყნებული" : "არ არის გამოქვეყნებული"}
                    {c.needsReview && " · საჭიროებს გადამოწმებას"}
                  </p>
                </div>
              </div>
              {groups.length > 0 ? (
                <ul className="mt-3 divide-y divide-line border-t border-line">
                  {groups.map((g) => (
                    <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <Link href={`/admin/groups/${g.id}`} className="link">
                        {tr(g.label, "ka")}
                        {g.term ? ` (${g.term})` : ""}
                      </Link>
                      <span className="flex flex-wrap items-center gap-2 text-sm">
                        <span className={`badge ${intakeBadge[g.intake.state]}`}>{intakeLabel[g.intake.state]}</span>
                        {g.intake.state === "SCHEDULED" && g.regOpensAt && <span>იხსნება {fmtAdmin(g.regOpensAt)}</span>}
                        {g.intake.state === "OPEN" && g.regClosesAt && <span>იხურება {fmtAdmin(g.regClosesAt)}</span>}
                        <span className="tabular-nums">
                          {reserved.get(g.id) ?? 0}/{g.capacity ?? "—"}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted">ჯგუფები არ არის.</p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
