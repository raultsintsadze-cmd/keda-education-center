import Link from "next/link";
import { Suspense } from "react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { tr } from "@/lib/i18n-text";
import { formatPhone } from "@/lib/phone";
import { buildEnrollmentWhere, type RegFilters } from "@/lib/admin-query";
import { fmtAdmin, statusBadge, statusLabel } from "@/lib/admin-labels";
import { enrollmentStatuses } from "@/lib/validation";
import { ClearFilters, PersistFilters, SelectAll } from "@/components/admin/PersistFilters";
import { SubmitButton } from "@/components/admin/ui";
import { bulkStatus, retryFailedEmails } from "./actions";

export const dynamic = "force-dynamic";
const PAGE = 50;

type SP = RegFilters & { page?: string; bulk?: string; bulkFailed?: string; reset?: string };

export default async function Registrations({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUser();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where = buildEnrollmentWhere(sp);
  const [rows, total, courses, settlements] = await Promise.all([
    db.enrollment.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: { application: true, group: { include: { course: true } } },
    }),
    db.enrollment.count({ where }),
    db.course.findMany({ orderBy: { sortOrder: "asc" }, include: { groups: { orderBy: { sortOrder: "asc" } } } }),
    db.settlement.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
  ]);
  const qs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && !["page", "bulk", "bulkFailed", "reset"].includes(k)) as [string, string][]);
  const back = `/admin/registrations?${qs.toString()}`;
  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <div>
      <Suspense>
        <PersistFilters storageKey="keda.admin.regFilters" />
      </Suspense>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-3xl font-semibold">განაცხადები</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/registrations/new" className="btn btn-primary">ხელით რეგისტრაცია</Link>
          <a href={`/admin/export?${qs.toString()}&format=xlsx`} className="btn btn-secondary">Excel</a>
          <a href={`/admin/export?${qs.toString()}&format=csv`} className="btn btn-secondary">CSV</a>
          <Link href="/admin/report" className="btn btn-ghost">ანონიმური ანგარიში</Link>
        </div>
      </div>

      {sp.bulk && (
        <p role="status" className="mb-4 rounded-md border-l-4 border-forest bg-forest-tint p-3">
          განახლდა {sp.bulk} ჩანაწერი.{sp.bulkFailed ? ` ${sp.bulkFailed} ვერ განახლდა — ჯგუფში ადგილი აღარ არის.` : ""}
        </p>
      )}

      <form method="get" className="mb-4 grid gap-3 rounded-lg border border-line bg-white p-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label htmlFor="q" className="field-label">ძებნა (სახელი, ტელეფონი, კოდი, პირადი ნომერი)</label>
          <input id="q" name="q" className="input" defaultValue={sp.q ?? ""} />
        </div>
        <div>
          <label htmlFor="course" className="field-label">კურსი</label>
          <select id="course" name="course" className="input" defaultValue={sp.course ?? ""}>
            <option value="">ყველა</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{tr(c.title, "ka")}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="group" className="field-label">ჯგუფი</label>
          <select id="group" name="group" className="input" defaultValue={sp.group ?? ""}>
            <option value="">ყველა</option>
            {courses.flatMap((c) =>
              c.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {tr(c.title, "ka")} — {tr(g.label, "ka")}
                  {g.term ? ` (${g.term})` : ""}
                </option>
              )),
            )}
          </select>
        </div>
        <div>
          <label htmlFor="status" className="field-label">სტატუსი</label>
          <select id="status" name="status" className="input" defaultValue={sp.status ?? ""}>
            <option value="">ყველა</option>
            {enrollmentStatuses.map((s) => (
              <option key={s} value={s}>{statusLabel[s]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="settlement" className="field-label">სოფელი / დასახლება</label>
          <select id="settlement" name="settlement" className="input" defaultValue={sp.settlement ?? ""}>
            <option value="">ყველა</option>
            {settlements.map((s) => (
              <option key={s.id} value={s.id}>{tr(s.name, "ka")}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="from" className="field-label">თარიღიდან</label>
          <input id="from" name="from" type="date" className="input" defaultValue={sp.from ?? ""} />
        </div>
        <div>
          <label htmlFor="to" className="field-label">თარიღამდე</label>
          <input id="to" name="to" type="date" className="input" defaultValue={sp.to ?? ""} />
        </div>
        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="dup" value="1" defaultChecked={sp.dup === "1"} className="size-5" /> შესაძლო დუბლიკატები
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="mail" value="failed" defaultChecked={sp.mail === "failed"} className="size-5" /> გაუგზავნელი ელფოსტა
          </label>
        </div>
        <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:justify-end">
          <button type="submit" className="btn btn-primary">ფილტრი</button>
          <ClearFilters storageKey="keda.admin.regFilters" href="/admin/registrations" />
        </div>
      </form>

      {sp.mail === "failed" && (
        <form action={retryFailedEmails} className="mb-4">
          <input type="hidden" name="back" value={back} />
          <SubmitButton className="btn btn-secondary">გაუგზავნელი წერილების ხელახლა გაგზავნა</SubmitButton>
        </form>
      )}

      <p className="mb-2 text-sm text-muted">ნაპოვნია: {total}</p>

      <form id="bulk" action={bulkStatus}>
        <input type="hidden" name="back" value={back} />
        <div className="relative overflow-x-auto rounded-lg border border-line bg-white">
          <table className="w-full min-w-[56rem] text-left text-sm">
            <thead className="bg-forest-tint">
              <tr>
                <th className="p-2"><SelectAll formId="bulk" /></th>
                <th className="p-2">სახელი</th>
                <th className="p-2">ტელეფონი</th>
                <th className="p-2">კურსი / ჯგუფი</th>
                <th className="p-2">სტატუსი</th>
                <th className="p-2">თარიღი</th>
                <th className="p-2">კოდი</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id} className="border-t border-line">
                  <td className="p-2">
                    <input type="checkbox" name="enrollmentId" value={e.id} aria-label={`მონიშვნა: ${e.application.firstName} ${e.application.lastName}`} className="size-5" />
                  </td>
                  <td className="p-2">
                    <Link href={`/admin/registrations/${e.applicationId}`} className="link font-semibold">
                      {e.application.firstName} {e.application.lastName}
                    </Link>
                    {e.application.possibleDuplicateOf && <span className="badge badge-ochre ml-1">დუბლიკატი?</span>}
                  </td>
                  <td className="p-2 whitespace-nowrap">{formatPhone(e.application.phone)}</td>
                  <td className="p-2">
                    {tr(e.group.course.title, "ka")} — {tr(e.group.label, "ka")}
                  </td>
                  <td className="p-2">
                    <span className={`badge ${statusBadge[e.status]}`}>{statusLabel[e.status]}</span>
                  </td>
                  <td className="p-2 whitespace-nowrap tabular-nums">{fmtAdmin(e.createdAt)}</td>
                  <td className="p-2 whitespace-nowrap">{e.application.reference}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-4 text-muted">ჩანაწერები ვერ მოიძებნა.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <fieldset className="mt-3 flex flex-wrap items-end gap-3 rounded-lg border border-line bg-white p-3">
          <legend className="px-1 font-semibold">მონიშნულებისთვის</legend>
          <div>
            <label htmlFor="bulkStatus" className="field-label">ახალი სტატუსი</label>
            <select id="bulkStatus" name="status" className="input" required defaultValue="">
              <option value="" disabled>აირჩიეთ…</option>
              {enrollmentStatuses.map((s) => (
                <option key={s} value={s}>{statusLabel[s]}</option>
              ))}
            </select>
          </div>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="notify" className="size-5" /> შეტყობინების გაგზავნა ელფოსტით
          </label>
          <SubmitButton confirm="ნამდვილად შევცვალოთ მონიშნული ჩანაწერების სტატუსი?">გამოყენება</SubmitButton>
        </fieldset>
      </form>

      {pages > 1 && (
        <nav aria-label="გვერდები" className="mt-4 flex flex-wrap gap-2">
          {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
            <Link
              key={p}
              href={`/admin/registrations?${qs.toString()}&page=${p}`}
              aria-current={p === page ? "page" : undefined}
              className={`btn ${p === page ? "btn-primary" : "btn-ghost"} min-w-11`}
            >
              {p}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
