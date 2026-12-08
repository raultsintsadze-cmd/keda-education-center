import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { tr } from "@/lib/i18n-text";
import { toTbilisiInput } from "@/lib/time";
import { computeIntake, missingForOpening, missingLabelsKa } from "@/lib/intake";
import { reservedSeatsByGroup } from "@/lib/catalog";
import { Flash, I18nField, SubmitButton } from "@/components/admin/ui";
import { closeNow, duplicateGroup, openNow, saveGroup } from "../../courses/actions";
import { fmtAdmin, intakeBadge, intakeLabel, statusLabel } from "@/lib/admin-labels";

type I18n = { ka?: string; en?: string; de?: string };

const okText: Record<string, string> = {
  "1": "შენახულია. საჯარო გვერდები განახლდა.",
  opened: "რეგისტრაცია გაიხსნა.",
  closed: "რეგისტრაცია დაიხურა.",
  duplicated: "შეიქმნა ჯგუფის ასლი ახალი ვადისთვის (მონახაზი). მიუთითეთ თარიღები.",
};

export default async function GroupEditor({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string; missing?: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const g = await db.courseGroup.findUnique({
    where: { id },
    include: { course: true, _count: { select: { enrollments: true } } },
  });
  if (!g) notFound();
  const reserved = (await reservedSeatsByGroup([id])).get(id) ?? 0;
  const intake = computeIntake(g, reserved);
  const missingNow = missingForOpening(g);
  const flagged = new Set((sp.missing ?? "").split(",").filter(Boolean));
  const history = await db.auditLog.findMany({
    where: { entity: "CourseGroup", entityId: id },
    orderBy: { createdAt: "desc" },
    take: 30,
    include: { user: { select: { name: true } } },
  });
  const counts = await db.enrollment.groupBy({ by: ["status"], where: { groupId: id }, _count: { _all: true } });
  const j = (v: unknown) => (v ?? undefined) as I18n | undefined;
  const errCls = (k: string) => (flagged.has(k) ? "border-danger ring-2 ring-danger" : "");

  return (
    <div className="max-w-4xl">
      <p className="mb-2">
        <Link href={`/admin/courses/${g.courseId}`} className="link">← {tr(g.course.title, "ka")}</Link>
      </p>
      <h1 className="mb-2 font-serif text-3xl font-semibold">{tr(g.label, "ka")}</h1>
      <p className="mb-4 flex flex-wrap items-center gap-2">
        <span>საჯარო სტატუსი ახლა:</span>
        <span data-testid="effective-state" className={`badge ${intakeBadge[intake.state]}`}>{intakeLabel[intake.state]}</span>
        <span className="text-sm text-muted tabular-nums">
          დაკავებული ადგილები: {reserved}/{g.capacity ?? "—"} · განაცხადები: {g._count.enrollments}
        </span>
      </p>

      <Flash ok={sp.ok ? okText[sp.ok] : undefined} error={sp.error || undefined} />
      {flagged.size > 0 && (
        <div role="alert" className="mb-4 rounded-md border-l-4 border-danger bg-danger-tint p-3" data-testid="missing-fields">
          <p className="font-semibold">შესავსებია:</p>
          <ul className="list-disc pl-6">
            {[...flagged].map((k) => (
              <li key={k}>{missingLabelsKa[k] ?? k}</li>
            ))}
          </ul>
        </div>
      )}

      <section aria-labelledby="quick" className="mb-8 rounded-lg border border-line bg-white p-4">
        <h2 id="quick" className="mb-2 font-serif text-xl font-semibold">რეგისტრაციის მართვა</h2>
        <p className="mb-3 text-sm text-muted">
          ღილაკები ცვლის განრიგს დაუყოვნებლივ. ყველა ცვლილება ფიქსირდება აუდიტში.
          {missingNow.length > 0 && ` გასახსნელად აკლია: ${missingNow.map((k) => missingLabelsKa[k]).join(", ")}.`}
        </p>
        <div className="flex flex-wrap gap-3">
          <form action={openNow}>
            <input type="hidden" name="id" value={g.id} />
            <SubmitButton className="btn btn-primary" confirm="ნამდვილად გავხსნათ რეგისტრაცია ახლავე? ჯგუფი მაშინვე გამოჩნდება საიტზე როგორც ღია.">
              ახლავე გახსნა
            </SubmitButton>
          </form>
          <form action={closeNow}>
            <input type="hidden" name="id" value={g.id} />
            <SubmitButton className="btn btn-secondary" confirm="ნამდვილად დავხუროთ რეგისტრაცია ახლავე? ახალი განაცხადები აღარ მიიღება.">
              ახლავე დახურვა
            </SubmitButton>
          </form>
          <form action={duplicateGroup}>
            <input type="hidden" name="id" value={g.id} />
            <SubmitButton className="btn btn-ghost" confirm="შეიქმნას ამ ჯგუფის ასლი ახალი ვადისთვის? თარიღები და მსმენელები არ დაკოპირდება.">
              დუბლირება ახალი ვადისთვის
            </SubmitButton>
          </form>
        </div>
      </section>

      <form action={saveGroup} className="space-y-4">
        <input type="hidden" name="id" value={g.id} />
        <I18nField name="label" label="ჯგუფის სახელი" value={j(g.label)} required />
        <I18nField name="audienceNote" label="ვისთვისაა" value={j(g.audienceNote)} />

        <fieldset className="rounded-md border border-line bg-white p-3">
          <legend className="px-1 font-semibold">რეგისტრაციის ფანჯარა (თბილისის დრო)</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="intakeState" className="field-label">რეჟიმი</label>
              <select id="intakeState" name="intakeState" className="input" defaultValue={g.intakeState}>
                <option value="DRAFT">მონახაზი (საიტზე არ ჩანს)</option>
                <option value="SCHEDULED">დაგეგმილი (გაიხსნება მითითებულ დროს)</option>
                <option value="OPEN">ღია</option>
                <option value="CLOSED">დახურული</option>
              </select>
            </div>
            <div>
              <label htmlFor="regOpensAt" className="field-label">რეგისტრაცია იხსნება</label>
              <input id="regOpensAt" name="regOpensAt" type="datetime-local" className="input" defaultValue={toTbilisiInput(g.regOpensAt)} />
            </div>
            <div>
              <label htmlFor="regClosesAt" className="field-label">რეგისტრაცია იხურება (არასავალდებულო)</label>
              <input id="regClosesAt" name="regClosesAt" type="datetime-local" className="input" defaultValue={toTbilisiInput(g.regClosesAt)} />
            </div>
          </div>
          <p className="field-hint mt-2">„შევსებულია“ ავტომატურად დგება, როცა მიღებული + ჩარიცხული = ადგილების რაოდენობა.</p>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="startDate" className="field-label">დაწყების თარიღი *</label>
            <input id="startDate" name="startDate" type="date" className={`input ${errCls("startDate")}`} defaultValue={toTbilisiInput(g.startDate, false)} />
          </div>
          <div>
            <label htmlFor="endDate" className="field-label">დასრულების თარიღი</label>
            <input id="endDate" name="endDate" type="date" className="input" defaultValue={toTbilisiInput(g.endDate, false)} />
          </div>
        </div>
        <div className={flagged.has("timetable") ? "rounded-md ring-2 ring-danger" : ""}>
          <I18nField name="timetable" label="ცხრილი (მაგ. ორშ/ოთხ 16:00–17:30)" value={j(g.timetable)} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="capacity" className="field-label">ადგილები *</label>
            <input id="capacity" name="capacity" type="number" min={1} className={`input ${errCls("capacity")}`} defaultValue={g.capacity ?? ""} />
          </div>
          <div>
            <label htmlFor="feeMonthly" className="field-label">თვიური საფასური (₾, ცარიელი = უფასო)</label>
            <input id="feeMonthly" name="feeMonthly" type="number" min={0} className="input" defaultValue={g.feeMonthly ?? ""} />
          </div>
          <div>
            <label htmlFor="sessionLengthMin" className="field-label">შეხვედრის ხანგრძლივობა (წთ)</label>
            <input id="sessionLengthMin" name="sessionLengthMin" type="number" min={0} className="input" defaultValue={g.sessionLengthMin ?? ""} />
          </div>
          <div>
            <label htmlFor="minGrade" className="field-label">მინ. კლასი</label>
            <input id="minGrade" name="minGrade" type="number" min={1} max={12} className="input" defaultValue={g.minGrade ?? ""} />
          </div>
          <div>
            <label htmlFor="maxGrade" className="field-label">მაქს. კლასი</label>
            <input id="maxGrade" name="maxGrade" type="number" min={1} max={12} className="input" defaultValue={g.maxGrade ?? ""} />
          </div>
          <div>
            <label htmlFor="deliveryFormat" className="field-label">ფორმატი</label>
            <select id="deliveryFormat" name="deliveryFormat" className="input" defaultValue={g.deliveryFormat}>
              <option value="IN_PERSON">ადგილზე</option>
              <option value="ONLINE">ონლაინ</option>
              <option value="HYBRID">ჰიბრიდული</option>
            </select>
          </div>
          <div>
            <label htmlFor="instructor" className="field-label">ინსტრუქტორი</label>
            <input id="instructor" name="instructor" className="input" defaultValue={g.instructor ?? ""} />
          </div>
          <div>
            <label htmlFor="term" className="field-label">სემესტრი / ვადა</label>
            <input id="term" name="term" className="input" defaultValue={g.term ?? ""} placeholder="მაგ. 2027 გაზაფხული" />
          </div>
          <div>
            <label htmlFor="sortOrder" className="field-label">რიგი</label>
            <input id="sortOrder" name="sortOrder" type="number" className="input" defaultValue={g.sortOrder} />
          </div>
        </div>
        <I18nField name="venue" label="ადგილი" value={j(g.venue)} />
        <div>
          <label htmlFor="onlineInstructions" className="field-label">ონლაინ შეხვედრის ინსტრუქცია (კონფიდენციალური — საიტზე არ ჩანს)</label>
          <textarea id="onlineInstructions" name="onlineInstructions" rows={2} className="input" defaultValue={g.onlineInstructions ?? ""} />
        </div>
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" name="requiresPlacementTest" defaultChecked={g.requiresPlacementTest} className="size-5" /> საჭიროებს დონის ტესტს
        </label>
        <SubmitButton>შენახვა</SubmitButton>
      </form>

      <section className="mt-10" aria-labelledby="enr">
        <h2 id="enr" className="mb-2 font-serif text-xl font-semibold">განაცხადები სტატუსებით</h2>
        <p className="flex flex-wrap gap-2">
          {counts.map((c) => (
            <Link key={c.status} className="badge badge-neutral no-underline" href={`/admin/registrations?group=${g.id}&status=${c.status}`}>
              {statusLabel[c.status]}: {c._count._all}
            </Link>
          ))}
          <Link className="link" href={`/admin/registrations?group=${g.id}`}>ყველა</Link>
        </p>
      </section>

      <section className="mt-10" aria-labelledby="hist">
        <h2 id="hist" className="mb-2 font-serif text-xl font-semibold">ისტორია</h2>
        <ul className="divide-y divide-line rounded-lg border border-line bg-white text-sm" data-testid="group-history">
          {history.map((h) => (
            <li key={h.id} className="p-2">
              <span className="tabular-nums">{fmtAdmin(h.createdAt)}</span> · {h.user?.name ?? (h.actorLabel === "schedule" ? "განრიგი (ავტომატური)" : h.actorLabel ?? "—")} ·{" "}
              {actionLabel[h.action] ?? h.action}
            </li>
          ))}
          {history.length === 0 && <li className="p-2 text-muted">ჩანაწერები არ არის.</li>}
        </ul>
      </section>
    </div>
  );
}

const actionLabel: Record<string, string> = {
  "group.create": "ჯგუფი შეიქმნა",
  "group.update": "ჯგუფი განახლდა",
  "group.schedule.update": "რეგისტრაციის განრიგი შეიცვალა",
  "group.opened.manual": "რეგისტრაცია გაიხსნა ხელით",
  "group.closed.manual": "რეგისტრაცია დაიხურა ხელით",
  "group.opened.scheduled": "რეგისტრაცია გაიხსნა განრიგით",
  "group.closed.scheduled": "რეგისტრაცია დაიხურა განრიგით",
  "group.full": "ჯგუფი შეივსო",
  "group.duplicate": "შეიქმნა ასლი",
};
