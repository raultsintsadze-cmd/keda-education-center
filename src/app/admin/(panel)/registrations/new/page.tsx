import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { tr } from "@/lib/i18n-text";
import { reservedSeatsByGroup, withIntake } from "@/lib/catalog";
import { intakeLabel } from "@/lib/admin-labels";
import { Flash, SubmitButton } from "@/components/admin/ui";
import { manualRegister } from "../actions";

export default async function ManualRegistration({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const [courses, settlements] = await Promise.all([
    db.course.findMany({
      orderBy: { sortOrder: "asc" },
      include: { groups: { where: { intakeState: { not: "DRAFT" } }, orderBy: { sortOrder: "asc" } } },
    }),
    db.settlement.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
  ]);
  const reserved = await reservedSeatsByGroup(courses.flatMap((c) => c.groups.map((g) => g.id)));

  return (
    <div className="max-w-3xl">
      <p className="mb-2"><Link href="/admin/registrations" className="link">← განაცხადები</Link></p>
      <h1 className="mb-2 font-serif text-3xl font-semibold">ხელით რეგისტრაცია</h1>
      <p className="mb-4 text-muted">ადგილზე ან ტელეფონით მოსული განაცხადისთვის. თანხმობა აღირიცხება როგორც ქაღალდზე მიღებული. შეგიძლიათ დაარეგისტრიროთ დახურულ ჯგუფშიც.</p>
      <Flash error={sp.error} />
      <form action={manualRegister} className="space-y-4">
        <fieldset className="rounded-md border border-line bg-white p-3">
          <legend className="px-1 font-semibold">ჯგუფ(ებ)ი *</legend>
          {courses
            .filter((c) => c.groups.length)
            .map((c) => (
              <div key={c.id} className="mb-2">
                <p className="font-semibold">{tr(c.title, "ka")}</p>
                {withIntake(c.groups, reserved).map((g) => (
                  <label key={g.id} className="flex min-h-11 items-center gap-2">
                    <input type="checkbox" name="groupIds" value={g.id} className="size-5" />
                    {tr(g.label, "ka")} {g.term ? `(${g.term})` : ""} — {intakeLabel[g.intake.state]}, {reserved.get(g.id) ?? 0}/{g.capacity ?? "—"}
                  </label>
                ))}
              </div>
            ))}
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="firstName" className="field-label">სახელი *</label><input id="firstName" name="firstName" className="input" required /></div>
          <div><label htmlFor="lastName" className="field-label">გვარი *</label><input id="lastName" name="lastName" className="input" required /></div>
          <div><label htmlFor="phone" className="field-label">ტელეფონი *</label><input id="phone" name="phone" type="tel" className="input" required /></div>
          <div><label htmlFor="email" className="field-label">ელფოსტა</label><input id="email" name="email" type="email" className="input" /></div>
          <div>
            <label htmlFor="ageBand" className="field-label">ასაკი *</label>
            <select id="ageBand" name="ageBand" className="input" required defaultValue="AGE_18_35">
              <option value="UNDER_18">18-მდე</option>
              <option value="AGE_18_35">18–35</option>
              <option value="AGE_36_PLUS">36+</option>
            </select>
          </div>
          <div><label htmlFor="grade" className="field-label">კლასი (მოსწავლისთვის)</label><input id="grade" name="grade" type="number" min={1} max={12} className="input" /></div>
          <div><label htmlFor="guardianName" className="field-label">მშობლის/მეურვის სახელი</label><input id="guardianName" name="guardianName" className="input" /></div>
          <div><label htmlFor="guardianPhone" className="field-label">მშობლის/მეურვის ტელეფონი</label><input id="guardianPhone" name="guardianPhone" type="tel" className="input" /></div>
          <div>
            <label htmlFor="settlementId" className="field-label">დასახლება</label>
            <select id="settlementId" name="settlementId" className="input" defaultValue="">
              <option value="">—</option>
              {settlements.map((s) => <option key={s.id} value={s.id}>{tr(s.name, "ka")}</option>)}
            </select>
          </div>
          <div><label htmlFor="settlementOther" className="field-label">სხვა დასახლება</label><input id="settlementOther" name="settlementOther" className="input" /></div>
          <div>
            <label htmlFor="personalId" className="field-label">პირადი ნომერი (თუ დოკუმენტი ნანახია)</label>
            <input id="personalId" name="personalId" inputMode="numeric" autoComplete="off" className="input" />
          </div>
        </div>
        <div><label htmlFor="comment" className="field-label">კომენტარი</label><textarea id="comment" name="comment" rows={3} className="input" /></div>
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="sendEmail" className="size-5" /> დადასტურების გაგზავნა ელფოსტით</label>
        <SubmitButton>რეგისტრაცია</SubmitButton>
      </form>
    </div>
  );
}
