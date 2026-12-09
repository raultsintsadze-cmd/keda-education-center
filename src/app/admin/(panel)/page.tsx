import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { tr } from "@/lib/i18n-text";
import { reservedSeatsByGroup, withIntake } from "@/lib/catalog";
import { syncIntakeStates } from "@/lib/intake-sync";
import { fmtAdmin, intakeBadge, intakeLabel, statusBadge, statusLabel } from "@/lib/admin-labels";

export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ forbidden?: string }> }) {
  await requireUser();
  const { forbidden } = await searchParams;
  await syncIntakeStates();
  const now = new Date();
  // Midnight in Tbilisi (UTC+4, no DST).
  const local = new Date(now.getTime() + 4 * 36e5);
  local.setUTCHours(0, 0, 0, 0);
  const startOfDay = new Date(local.getTime() - 4 * 36e5);
  const week = new Date(now.getTime() - 7 * 864e5);
  const in7 = new Date(now.getTime() + 7 * 864e5);

  const [today, last7, total, byStatus, latest, groups, failedMail, unreviewed] = await Promise.all([
    db.application.count({ where: { createdAt: { gte: startOfDay } } }),
    db.application.count({ where: { createdAt: { gte: week } } }),
    db.application.count(),
    db.enrollment.groupBy({ by: ["status"], _count: { _all: true } }),
    db.application.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { enrollments: { include: { group: { include: { course: true } } } } },
    }),
    db.courseGroup.findMany({
      where: { intakeState: { not: "DRAFT" } },
      include: { course: true },
      orderBy: [{ course: { sortOrder: "asc" } }, { sortOrder: "asc" }],
    }),
    db.emailOutbox.count({ where: { status: "FAILED" } }),
    Promise.all([
      db.contactMessage.count({ where: { reviewed: false } }),
      db.communitySubmission.count({ where: { reviewed: false } }),
    ]),
  ]);
  const reserved = await reservedSeatsByGroup(groups.map((g) => g.id));
  const live = withIntake(groups, reserved, now);
  const upcoming = live
    .flatMap((g) => {
      const ev: { g: typeof g; kind: "opens" | "closes"; at: Date }[] = [];
      if (g.intakeState === "SCHEDULED" && g.regOpensAt && g.regOpensAt > now && g.regOpensAt <= in7) ev.push({ g, kind: "opens", at: g.regOpensAt });
      if (g.regClosesAt && g.regClosesAt > now && g.regClosesAt <= in7 && g.intakeState !== "CLOSED") ev.push({ g, kind: "closes", at: g.regClosesAt });
      return ev;
    })
    .sort((a, b) => a.at.getTime() - b.at.getTime());

  return (
    <div className="space-y-8">
      <h1 className="font-serif text-3xl font-semibold">მთავარი</h1>
      {forbidden && (
        <p role="alert" className="rounded-md border-l-4 border-danger bg-danger-tint p-3" data-testid="forbidden">
          ეს გვერდი მხოლოდ ადმინისტრატორისთვისაა.
        </p>
      )}

      {(failedMail > 0 || unreviewed[0] + unreviewed[1] > 0) && (
        <div className="space-y-2">
          {failedMail > 0 && (
            <p role="alert" className="rounded-md border-l-4 border-danger bg-danger-tint p-3">
              {failedMail} ელფოსტა ვერ გაიგზავნა. <Link href="/admin/registrations?mail=failed" className="link">ნახვა</Link>
            </p>
          )}
          {unreviewed[0] + unreviewed[1] > 0 && (
            <p className="rounded-md border-l-4 border-ochre bg-ochre-tint p-3">
              შემოსულში {unreviewed[0] + unreviewed[1]} განუხილველი შეტყობინებაა. <Link href="/admin/inbox" className="link">გახსნა</Link>
            </p>
          )}
        </div>
      )}

      <section aria-labelledby="counts" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <h2 id="counts" className="sr-only">განაცხადების რაოდენობა</h2>
        {[
          ["დღეს", today],
          ["ბოლო 7 დღე", last7],
          ["სულ", total],
        ].map(([l, n]) => (
          <div key={l as string} className="rounded-lg border border-line bg-white p-4">
            <p className="text-sm text-muted">{l}</p>
            <p className="font-serif text-4xl font-semibold tabular-nums">{n}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="upcoming">
        <h2 id="upcoming" className="mb-3 font-serif text-xl font-semibold">მომდევნო 7 დღეში იხსნება / იხურება</h2>
        {upcoming.length === 0 ? (
          <p className="text-muted">მომდევნო 7 დღეში დაგეგმილი გახსნა ან დახურვა არ არის.</p>
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line bg-white">
            {upcoming.map((u) => (
              <li key={u.g.id + u.kind} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <span>
                  <Link href={`/admin/groups/${u.g.id}`} className="link">
                    {tr(u.g.course.title, "ka")} — {tr(u.g.label, "ka")}
                  </Link>
                </span>
                <span className={`badge ${u.kind === "opens" ? "badge-open" : "badge-closed"}`}>
                  {u.kind === "opens" ? "იხსნება" : "იხურება"}: {fmtAdmin(u.at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="fill">
        <h2 id="fill" className="mb-3 font-serif text-xl font-semibold">ჯგუფების შევსება</h2>
        <div className="relative overflow-x-auto rounded-lg border border-line bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-forest-tint">
              <tr>
                <th className="p-2">კურსი / ჯგუფი</th>
                <th className="p-2">სტატუსი</th>
                <th className="p-2">ადგილები</th>
                <th className="p-2">შევსება</th>
              </tr>
            </thead>
            <tbody>
              {live.map((g) => {
                const taken = reserved.get(g.id) ?? 0;
                const pct = g.capacity ? Math.round((taken / g.capacity) * 100) : null;
                return (
                  <tr key={g.id} className="border-t border-line">
                    <td className="p-2">
                      <Link href={`/admin/groups/${g.id}`} className="link">
                        {tr(g.course.title, "ka")} — {tr(g.label, "ka")}
                      </Link>
                    </td>
                    <td className="p-2">
                      <span className={`badge ${intakeBadge[g.intake.state]}`}>{intakeLabel[g.intake.state]}</span>
                    </td>
                    <td className="p-2 tabular-nums">
                      {taken} / {g.capacity ?? "—"}
                    </td>
                    <td className="p-2">
                      {pct != null ? (
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 rounded bg-line" aria-hidden>
                            <div className="h-2 rounded bg-forest" style={{ width: `${Math.min(100, pct)}%` }} />
                          </div>
                          <span className="tabular-nums">{pct}%</span>
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="bystatus">
        <h2 id="bystatus" className="mb-3 font-serif text-xl font-semibold">სტატუსების მიხედვით</h2>
        <ul className="flex flex-wrap gap-2">
          {byStatus.map((s) => (
            <li key={s.status}>
              <Link href={`/admin/registrations?status=${s.status}`} className={`badge ${statusBadge[s.status]} no-underline`}>
                {statusLabel[s.status]}: {s._count._all}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="latest">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="latest" className="font-serif text-xl font-semibold">ბოლო 10 განაცხადი</h2>
          <Link href="/admin/registrations/new" className="btn btn-primary">ხელით რეგისტრაცია</Link>
        </div>
        <ul className="divide-y divide-line rounded-lg border border-line bg-white">
          {latest.map((a) => (
            <li key={a.id} className="p-3">
              <Link href={`/admin/registrations/${a.id}`} className="link font-semibold">
                {a.firstName} {a.lastName}
              </Link>{" "}
              <span className="text-sm text-muted">
                {a.reference} · {fmtAdmin(a.createdAt)}
              </span>
              <p className="text-sm">
                {a.enrollments.map((e) => `${tr(e.group.course.title, "ka")} (${statusLabel[e.status]})`).join(", ")}
              </p>
            </li>
          ))}
          {latest.length === 0 && <li className="p-3 text-muted">განაცხადები ჯერ არ არის.</li>}
        </ul>
      </section>
    </div>
  );
}
