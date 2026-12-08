import { requireUser } from "@/lib/session";
import { buildDonorReport } from "@/lib/report";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await requireUser();
  const y = new URL(req.url).searchParams.get("year");
  const r = await buildDonorReport(y ? Number(y) : undefined);
  const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const lines = [`პერიოდი,${esc(r.period)}`, `ზღვარი,<${r.threshold}`, ""];
  for (const t of r.tables) {
    lines.push(esc(t.title));
    for (const row of t.rows) lines.push(`${esc(row.label)},${esc(row.value)}`);
    lines.push("");
  }
  await audit({ userId: user.id, action: "export.donorReport", entity: "Export", details: { period: r.period } });
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="donor-report-${y ?? "all"}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
