import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { tr } from "@/lib/i18n-text";
import { Flash, I18nField, SubmitButton } from "@/components/admin/ui";
import { createGroup, duplicateCourse, saveCourse } from "../actions";
import { intakeLabel } from "@/lib/admin-labels";

type I18n = { ka?: string; en?: string; de?: string };

export default async function CourseEditor({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const isNew = id === "new";
  const c = isNew ? null : await db.course.findUnique({ where: { id }, include: { groups: { orderBy: { sortOrder: "asc" } } } });
  if (!isNew && !c) notFound();
  const j = (v: unknown) => (v ?? undefined) as I18n | undefined;

  return (
    <div className="max-w-4xl">
      <p className="mb-2">
        <Link href="/admin/courses" className="link">← კურსები</Link>
      </p>
      <h1 className="mb-4 font-serif text-3xl font-semibold">{isNew ? "ახალი კურსი" : tr(c!.title, "ka")}</h1>
      <Flash ok={sp.ok === "duplicated" ? "კურსის ასლი შეიქმნა (არ არის გამოქვეყნებული)." : sp.ok ? "შენახულია." : undefined} error={sp.error} />

      <form action={saveCourse} className="space-y-4">
        {!isNew && <input type="hidden" name="id" value={c!.id} />}
        <I18nField name="title" label="სათაური" value={j(c?.title)} required />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="slug" className="field-label">მისამართი (slug)</label>
            <input id="slug" name="slug" className="input" defaultValue={c?.slug ?? ""} placeholder="ავტომატურად სათაურიდან" />
            {c?.previousSlugs?.length ? <p className="mt-1 text-sm text-muted">ძველი მისამართები (გადამისამართდება 301-ით): {c.previousSlugs.join(", ")}</p> : null}
            <p className="mt-1 text-sm text-muted">ტრანსლიტერაცია: ქ→q, კ→k, ყ→y, ფ→f, პ→p, თ/ტ→t, ჩ/ჭ→ch, ც/წ→ts, ხ→kh, ღ→gh, შ→sh, ჟ→zh, ძ→dz, ჯ→j.</p>
          </div>
          <div>
            <label htmlFor="type" className="field-label">ტიპი</label>
            <select id="type" name="type" className="input" defaultValue={c?.type ?? "FREE"}>
              <option value="FREE">უფასო</option>
              <option value="PAID">ფასიანი</option>
            </select>
          </div>
        </div>
        <fieldset className="rounded-md border border-line bg-white p-3">
          <legend className="px-1 font-semibold">აუდიტორია</legend>
          <div className="flex flex-wrap gap-4">
            {[
              ["SCHOOL", "სკოლის მოსწავლეები"],
              ["YOUTH", "ახალგაზრდები"],
              ["ADULT", "ზრდასრულები"],
              ["EVERYONE", "ყველა"],
            ].map(([v, l]) => (
              <label key={v} className="flex min-h-11 items-center gap-2">
                <input type="checkbox" name={`aud.${v}`} defaultChecked={c?.audiences.includes(v)} className="size-5" /> {l}
              </label>
            ))}
          </div>
        </fieldset>
        <I18nField name="summary" label="მოკლე აღწერა (ბარათზე)" value={j(c?.summary)} multiline rows={2} />
        <I18nField name="description" label="სრული აღწერა" value={j(c?.description)} multiline rows={6} />
        <I18nField name="outcomes" label="რას შეძლებ კურსის ბოლოს (თითო სტრიქონზე ერთი)" value={j(c?.outcomes)} multiline rows={5} />
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" name="outcomesReviewed" defaultChecked={c?.outcomesReviewed} className="size-5" /> შედეგები გადამოწმებულია ინსტრუქტორთან (მხოლოდ მაშინ გამოჩნდება საიტზე)
        </label>
        <I18nField name="prerequisites" label="წინაპირობები" value={j(c?.prerequisites)} multiline rows={2} />
        <I18nField name="level" label="დონე" value={j(c?.level)} />
        <I18nField name="materials" label="მასალები" value={j(c?.materials)} multiline rows={2} />
        <I18nField name="teachingLanguage" label="სწავლების ენა" value={j(c?.teachingLanguage)} />
        <I18nField name="accessibility" label="ხელმისაწვდომობა" value={j(c?.accessibility)} multiline rows={2} />
        <I18nField name="notes" label="შენიშვნები" value={j(c?.notes)} multiline rows={2} />
        <div className="grid gap-4 sm:grid-cols-4">
          {[
            ["durationMonths", "ხანგრძლივობა (თვე)", c?.durationMonths],
            ["meetingsPerMonth", "შეხვედრა თვეში", c?.meetingsPerMonth],
            ["sessionsPerWeek", "შეხვედრა კვირაში", c?.sessionsPerWeek],
            ["sortOrder", "რიგი", c?.sortOrder],
            ["refFeeMin", "საორიენტაციო ფასი, ₾/თვე — მინ.", c?.refFeeMin],
            ["refFeeMax", "საორიენტაციო ფასი, ₾/თვე — მაქს.", c?.refFeeMax],
          ].map(([n, l, v]) => (
            <div key={n as string}>
              <label htmlFor={n as string} className="field-label">{l as string}</label>
              <input id={n as string} name={n as string} type="number" min={0} className="input" defaultValue={(v as number | null) ?? ""} />
            </div>
          ))}
        </div>
        <div>
          <label htmlFor="cover" className="field-label">ყდის სურათი</label>
          {c?.coverUrl && <p className="mb-1 text-sm">ამჟამინდელი: <a className="link" href={c.coverUrl}>ნახვა</a></p>}
          <input id="cover" name="cover" type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="input" />
        </div>
        <div className="flex flex-wrap gap-4">
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="requiresPlacementTest" defaultChecked={c?.requiresPlacementTest} className="size-5" /> საჭიროებს დონის ტესტს
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="published" defaultChecked={c?.published} className="size-5" /> გამოქვეყნებული
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="needsReview" defaultChecked={c?.needsReview} className="size-5" /> საჭიროებს გადამოწმებას
          </label>
        </div>
        <SubmitButton>შენახვა</SubmitButton>
      </form>

      {!isNew && (
        <>
          <section className="mt-10" aria-labelledby="groups">
            <h2 id="groups" className="mb-3 font-serif text-2xl font-semibold">ჯგუფები</h2>
            <ul className="mb-4 divide-y divide-line rounded-lg border border-line bg-white">
              {c!.groups.map((g) => (
                <li key={g.id} className="flex justify-between gap-2 p-3">
                  <Link href={`/admin/groups/${g.id}`} className="link">{tr(g.label, "ka")}{g.term ? ` (${g.term})` : ""}</Link>
                  <span className="text-sm">{intakeLabel[g.intakeState]}</span>
                </li>
              ))}
              {c!.groups.length === 0 && <li className="p-3 text-muted">ჯგუფები არ არის.</li>}
            </ul>
            <form action={createGroup}>
              <input type="hidden" name="courseId" value={c!.id} />
              <SubmitButton className="btn btn-secondary">ჯგუფის დამატება</SubmitButton>
            </form>
          </section>
          <section className="mt-10 border-t border-line pt-6">
            <form action={duplicateCourse}>
              <input type="hidden" name="id" value={c!.id} />
              <SubmitButton className="btn btn-ghost" confirm="შეიქმნას კურსის ასლი ახალი სემესტრისთვის? ჯგუფები დაკოპირდება მონახაზის სტატუსით, მსმენელების გარეშე.">
                კურსის დუბლირება
              </SubmitButton>
            </form>
          </section>
        </>
      )}
    </div>
  );
}
