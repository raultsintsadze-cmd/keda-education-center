import ExcelJS from "exceljs";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { tr } from "@/lib/i18n-text";
import { formatPhone } from "@/lib/phone";
import { buildEnrollmentWhere, type RegFilters } from "@/lib/admin-query";
import { ageBandLabel, fmtAdmin, statusLabel } from "@/lib/admin-labels";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** Staff export of the filtered registration list. Personal ID numbers are never exported. */
export async function GET(req: Request) {
  const user = await requireUser();
  const url = new URL(req.url);
  const sp = Object.fromEntries(url.searchParams) as RegFilters & { format?: string };
  const rows = await db.enrollment.findMany({
    where: buildEnrollmentWhere(sp),
    orderBy: { createdAt: "asc" },
    include: { application: true, group: { include: { course: true } } },
    take: 20000,
  });
  const settlements = new Map((await db.settlement.findMany()).map((s) => [s.id, tr(s.name, "ka")]));
  const header = [
    "კოდი", "თარიღი", "სახელი", "გვარი", "ტელეფონი", "ელფოსტა", "ასაკი", "კლასი", "მშობელი", "მშობლის ტელ.",
    "დასახლება", "კურსი", "ჯგუფი", "სტატუსი", "ტესტის შედეგი", "სერტიფიკატი", "თანხმობა",
  ];
  const data = rows.map((e) => {
    const a = e.application;
    return [
      a.reference,
      fmtAdmin(e.createdAt),
      a.firstName,
      a.lastName,
      formatPhone(a.phone),
      a.email ?? "",
      ageBandLabel[a.ageBand],
      a.grade ?? "",
      a.guardianName ?? "",
      a.guardianPhone ? formatPhone(a.guardianPhone) : "",
      a.settlementId ? settlements.get(a.settlementId) ?? "" : a.settlementOther ?? "",
      tr(e.group.course.title, "ka"),
      tr(e.group.label, "ka"),
      statusLabel[e.status],
      e.testScore ?? "",
      e.certificateNo ?? (e.certificateIssued ? "კი" : ""),
      a.consentMethod === "PAPER" ? "ქაღალდი" : "ონლაინ",
    ];
  });
  await audit({ userId: user.id, action: "export.registrations", entity: "Export", details: { rows: rows.length, format: sp.format ?? "xlsx" } });
  const stamp = new Date().toISOString().slice(0, 10);

  if (sp.format === "csv") {
    const esc = (v: unknown) => {
      let s = String(v ?? "");
      if (/^[=+\-@]/.test(s)) s = `'${s}`; // spreadsheet formula injection guard
      return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = "﻿" + [header, ...data].map((r) => r.map(esc).join(",")).join("\r\n");
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="registrations-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("განაცხადები");
  ws.addRow(header).font = { bold: true };
  for (const r of data) ws.addRow(r.map((v) => (typeof v === "string" && /^[=+\-@]/.test(v) ? `'${v}` : v)));
  ws.columns.forEach((c) => (c.width = 18));
  ws.views = [{ state: "frozen", ySplit: 1 }];
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="registrations-${stamp}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
