import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { fmtAdmin } from "@/lib/admin-labels";

export const dynamic = "force-dynamic";
const PAGE = 100;

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ action?: string; page?: string }> }) {
  await requireUser("ADMIN");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where = sp.action ? { action: { startsWith: sp.action } } : {};
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { user: { select: { name: true } } } }),
    db.auditLog.count({ where }),
  ]);
  const link = (e: string, id: string | null) =>
    !id ? null : e === "Application" ? `/admin/registrations/${id}` : e === "CourseGroup" ? `/admin/groups/${id}` : e === "Course" ? `/admin/courses/${id}` : null;
  return (
    <div className="max-w-5xl">
      <h1 className="mb-4 font-serif text-3xl font-semibold">აუდიტის ჟურნალი</h1>
      <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="action" className="field-label">ქმედება იწყება</label>
          <select id="action" name="action" className="input" defaultValue={sp.action ?? ""}>
            <option value="">ყველა</option>
            <option value="group.">ჯგუფები (გახსნა/დახურვა)</option>
            <option value="enrollment.">სტატუსები</option>
            <option value="pii.">პირადი ნომრის ნახვა</option>
            <option value="export.">ექსპორტი</option>
            <option value="user.">მომხმარებლები</option>
            <option value="content.">კონტენტი</option>
            <option value="mado.">მადო</option>
          </select>
        </div>
        <button className="btn btn-primary" type="submit">ფილტრი</button>
      </form>
      <div className="relative overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="bg-forest-tint">
            <tr><th className="p-2">დრო</th><th className="p-2">ვინ</th><th className="p-2">ქმედება</th><th className="p-2">ობიექტი</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const href = link(r.entity, r.entityId);
              return (
                <tr key={r.id} className="border-t border-line">
                  <td className="p-2 whitespace-nowrap tabular-nums">{fmtAdmin(r.createdAt)}</td>
                  <td className="p-2">{r.user?.name ?? (r.actorLabel === "schedule" ? "განრიგი" : r.actorLabel ?? "—")}</td>
                  <td className="p-2">{r.action}</td>
                  <td className="p-2">{href ? <Link className="link" href={href}>{r.entity}</Link> : r.entity}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 flex gap-2">
        {page > 1 && <Link className="btn btn-ghost" href={`/admin/audit?action=${sp.action ?? ""}&page=${page - 1}`}>← წინა</Link>}
        {page * PAGE < total && <Link className="btn btn-ghost" href={`/admin/audit?action=${sp.action ?? ""}&page=${page + 1}`}>შემდეგი →</Link>}
      </p>
    </div>
  );
}
