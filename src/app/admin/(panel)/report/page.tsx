import Link from "next/link";
import { requireUser } from "@/lib/session";
import { buildDonorReport } from "@/lib/report";

export const dynamic = "force-dynamic";

export default async function DonorReport({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const year = sp.year ? Number(sp.year) : undefined;
  const r = await buildDonorReport(Number.isFinite(year) ? year : undefined);
  const thisYear = new Date().getFullYear();
  return (
    <div className="max-w-4xl">
      <p className="mb-2"><Link href="/admin/registrations" className="link">← განაცხადები</Link></p>
      <h1 className="mb-2 font-serif text-3xl font-semibold">ანონიმური ანგარიში დონორებისთვის</h1>
      <p className="mb-4 text-muted">
        მხოლოდ მიღებული, ჩარიცხული და დასრულებული მონაწილეობა. პერსონალური მონაცემები არ შედის. {r.threshold}-ზე ნაკლები რაოდენობა ნაჩვენებია როგორც „&lt;{r.threshold}“.
      </p>
      <form method="get" className="mb-6 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="year" className="field-label">წელი</label>
          <select id="year" name="year" className="input" defaultValue={sp.year ?? ""}>
            <option value="">ყველა</option>
            {[thisYear + 1, thisYear, thisYear - 1, thisYear - 2].map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <button className="btn btn-primary" type="submit">ჩვენება</button>
        <a className="btn btn-secondary" href={`/admin/report/csv${sp.year ? `?year=${sp.year}` : ""}`}>CSV ჩამოტვირთვა</a>
      </form>
      <p className="mb-4 font-semibold">პერიოდი: {r.period}</p>
      <div className="grid gap-6 md:grid-cols-2">
        {r.tables.map((t) => (
          <table key={t.title} className="w-full rounded-lg border border-line bg-white text-left text-sm">
            <caption className="p-2 text-left font-serif text-lg font-semibold">{t.title}</caption>
            <tbody>
              {t.rows.map((row) => (
                <tr key={row.label} className="border-t border-line">
                  <th scope="row" className="p-2 font-normal">{row.label}</th>
                  <td className="p-2 text-right tabular-nums">{row.value}</td>
                </tr>
              ))}
              {t.rows.length === 0 && <tr><td className="p-2 text-muted">მონაცემები არ არის.</td></tr>}
            </tbody>
          </table>
        ))}
      </div>
    </div>
  );
}
