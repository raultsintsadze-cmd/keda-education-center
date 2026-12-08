import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { tr } from "@/lib/i18n-text";
import { formatPhone, telHref } from "@/lib/phone";
import { decryptPII, maskPersonalId } from "@/lib/pii";
import { toTbilisiInput } from "@/lib/time";
import { ageBandLabel, fmtAdmin, statusBadge, statusLabel } from "@/lib/admin-labels";
import { enrollmentStatuses } from "@/lib/validation";
import { Flash, SubmitButton } from "@/components/admin/ui";
import { RevealId } from "@/components/admin/RevealId";
import { addNote, resendConfirmation, retryFailedEmails, revealPersonalId, saveOnsite, setStatus, verifyLearner } from "../actions";

const okText: Record<string, string> = {
  status: "სტატუსი შეიცვალა.",
  saved: "შენახულია.",
  note: "შენიშვნა დაემატა.",
  verified: "პირადი ნომერი ჩაიწერა და მსმენელი დაკავშირდა.",
  resent: "დადასტურება ხელახლა ჩადგა გასაგზავნად.",
  created: "განაცხადი შეიქმნა.",
};

const emailStatus: Record<string, string> = { PENDING: "რიგშია", SENT: "გაიგზავნა", FAILED: "ვერ გაიგზავნა", SKIPPED: "გამოტოვებულია (SMTP არ არის)" };

export default async function RegistrationDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const a = await db.application.findUnique({
    where: { id },
    include: {
      enrollments: { include: { group: { include: { course: true } }, learner: true }, orderBy: { createdAt: "asc" } },
      notes: { include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
      emails: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!a) notFound();
  const [settlement, dup, history] = await Promise.all([
    a.settlementId ? db.settlement.findUnique({ where: { id: a.settlementId } }) : null,
    a.possibleDuplicateOf ? db.application.findUnique({ where: { id: a.possibleDuplicateOf }, select: { id: true, reference: true, firstName: true, lastName: true } }) : null,
    db.auditLog.findMany({
      where: { OR: [{ entity: "Application", entityId: id }, { entity: "Enrollment", entityId: { in: a.enrollments.map((e) => e.id) } }] },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);
  let masked = "";
  if (a.personalIdEnc) {
    try {
      masked = maskPersonalId(decryptPII(a.personalIdEnc).slice(-4));
    } catch {
      masked = "•••••••••••";
    }
  }
  const reveal = revealPersonalId.bind(null, a.id);
  const failed = a.emails.some((m) => m.status === "FAILED");

  return (
    <div className="max-w-5xl">
      <p className="mb-2">
        <Link href="/admin/registrations" className="link">← განაცხადები</Link>
      </p>
      <h1 className="font-serif text-3xl font-semibold">
        {a.firstName} {a.lastName}
      </h1>
      <p className="mb-4 text-muted">
        {a.reference} · {fmtAdmin(a.createdAt)} · {a.consentMethod === "PAPER" ? "ქაღალდზე თანხმობა (ადმინი)" : "ონლაინ"} · ენა: {a.locale}
      </p>
      <Flash ok={sp.ok ? okText[sp.ok] : undefined} error={sp.error} />
      {dup && (
        <p className="mb-4 rounded-md border-l-4 border-ochre bg-ochre-tint p-3">
          შესაძლო დუბლიკატი: <Link className="link" href={`/admin/registrations/${dup.id}`}>{dup.firstName} {dup.lastName} ({dup.reference})</Link>
        </p>
      )}

      <section aria-labelledby="contact" className="mb-8 grid gap-4 rounded-lg border border-line bg-white p-4 sm:grid-cols-2">
        <h2 id="contact" className="sr-only">კონტაქტი</h2>
        <dl className="space-y-1">
          <div><dt className="inline font-semibold">ტელეფონი: </dt><dd className="inline"><a className="link" href={telHref(a.phone)}>{formatPhone(a.phone)}</a></dd></div>
          <div><dt className="inline font-semibold">ელფოსტა: </dt><dd className="inline">{a.email ?? "—"}</dd></div>
          <div><dt className="inline font-semibold">ასაკი: </dt><dd className="inline">{ageBandLabel[a.ageBand]}{a.grade ? ` · ${a.grade} კლასი` : ""}</dd></div>
          <div><dt className="inline font-semibold">დასახლება: </dt><dd className="inline">{settlement ? tr(settlement.name, "ka") : a.settlementOther ?? "—"}</dd></div>
          {a.ageBand === "UNDER_18" && (
            <div>
              <dt className="inline font-semibold">მშობელი/მეურვე: </dt>
              <dd className="inline">
                {a.guardianName ?? "—"} {a.guardianPhone && <a className="link" href={telHref(a.guardianPhone)}>{formatPhone(a.guardianPhone)}</a>} {a.guardianConsent ? "· თანხმობა ✓" : ""}
              </dd>
            </div>
          )}
        </dl>
        <dl className="space-y-1">
          <div><dt className="inline font-semibold">სქესი: </dt><dd className="inline">{a.gender ?? "—"}</dd></div>
          <div><dt className="inline font-semibold">დევნილი: </dt><dd className="inline">{a.idpStatus ?? "—"}</dd></div>
          <div><dt className="inline font-semibold">საიდან გაიგო: </dt><dd className="inline">{a.heardFrom ?? "—"}</dd></div>
          <div><dt className="inline font-semibold">კომენტარი: </dt><dd className="inline whitespace-pre-line">{a.comment ?? "—"}</dd></div>
          <div>
            <dt className="inline font-semibold">პირადი ნომერი: </dt>
            <dd className="inline">{a.personalIdEnc ? <RevealId masked={masked} reveal={reveal} /> : "არ არის შეყვანილი (ადგილზე)"}</dd>
          </div>
          <div><dt className="inline font-semibold">თანხმობა: </dt><dd className="inline">{a.consentVersion} · {fmtAdmin(a.consentAt)}</dd></div>
        </dl>
      </section>

      <section aria-labelledby="enrs" className="mb-8 space-y-4">
        <h2 id="enrs" className="font-serif text-2xl font-semibold">კურსები</h2>
        {a.enrollments.map((e) => (
          <article key={e.id} className="rounded-lg border border-line bg-white p-4" data-testid="enrollment">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">
                <Link className="link" href={`/admin/groups/${e.groupId}`}>{tr(e.group.course.title, "ka")} — {tr(e.group.label, "ka")}</Link>
              </h3>
              <span className={`badge ${statusBadge[e.status]}`} data-testid="enrollment-status">{statusLabel[e.status]}</span>
            </div>
            {e.waitlistRequested && <p className="mb-2 text-sm">მოითხოვა მოლოდინის სიაში ჩაწერა.</p>}
            {e.learner && <p className="mb-2 text-sm">დადასტურებული მსმენელი ✓</p>}

            <form action={setStatus} className="mb-4 flex flex-wrap items-end gap-3 border-b border-line pb-4">
              <input type="hidden" name="applicationId" value={a.id} />
              <input type="hidden" name="enrollmentId" value={e.id} />
              <div>
                <label className="field-label" htmlFor={`st-${e.id}`}>სტატუსი</label>
                <select id={`st-${e.id}`} name="status" className="input" defaultValue={e.status}>
                  {enrollmentStatuses.map((s) => (
                    <option key={s} value={s}>{statusLabel[s]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor={`td-${e.id}`}>ტესტის დრო (თუ ტესტი დაინიშნა)</label>
                <input id={`td-${e.id}`} name="testDate" type="datetime-local" className="input" defaultValue={toTbilisiInput(e.testDate)} />
              </div>
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" name="notify" className="size-5" disabled={!a.email} /> აცნობე ელფოსტით{!a.email && " (ელფოსტა არ არის)"}
              </label>
              <SubmitButton>სტატუსის შეცვლა</SubmitButton>
            </form>

            <form action={saveOnsite} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="applicationId" value={a.id} />
              <input type="hidden" name="enrollmentId" value={e.id} />
              <fieldset className="space-y-1 sm:col-span-2">
                <legend className="font-semibold">ადგილზე</legend>
                <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="onsiteFormSigned" defaultChecked={e.onsiteFormSigned} className="size-5" /> ფორმა ხელმოწერილია</label>
                <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="idDocumentChecked" defaultChecked={e.idDocumentChecked} className="size-5" /> პირადობა შემოწმებულია</label>
                <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="questionnaireDone" defaultChecked={e.questionnaireDone} className="size-5" /> კითხვარი შევსებულია</label>
              </fieldset>
              <div>
                <label className="field-label" htmlFor={`sc-${e.id}`}>ტესტის შედეგი</label>
                <input id={`sc-${e.id}`} name="testScore" className="input" defaultValue={e.testScore ?? ""} />
              </div>
              <div>
                <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="certificateIssued" defaultChecked={e.certificateIssued} className="size-5" /> სერტიფიკატი გაიცა</label>
              </div>
              <div>
                <label className="field-label" htmlFor={`cn-${e.id}`}>სერტიფიკატის ნომერი</label>
                <input id={`cn-${e.id}`} name="certificateNo" className="input" defaultValue={e.certificateNo ?? ""} />
              </div>
              <div>
                <label className="field-label" htmlFor={`cd-${e.id}`}>გაცემის თარიღი</label>
                <input id={`cd-${e.id}`} name="certificateDate" type="date" className="input" defaultValue={toTbilisiInput(e.certificateDate, false)} />
              </div>
              <div className="sm:col-span-2">
                <SubmitButton className="btn btn-secondary">შენახვა</SubmitButton>
              </div>
            </form>
          </article>
        ))}
      </section>

      <section aria-labelledby="verify" className="mb-8 rounded-lg border border-line bg-white p-4">
        <h2 id="verify" className="mb-2 font-serif text-xl font-semibold">ადგილზე დადასტურება</h2>
        <p className="mb-3 text-sm text-muted">პირადი ნომერი შეიყვანეთ მხოლოდ დოკუმენტის ნახვის შემდეგ. ინახება დაშიფრულად; ერთ პირს ერთ ჯგუფში მხოლოდ ერთი აქტიური ჩანაწერი შეიძლება ჰქონდეს.</p>
        <form action={verifyLearner} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="applicationId" value={a.id} />
          <div>
            <label htmlFor="personalId" className="field-label">პირადი ნომერი (11 ციფრი)</label>
            <input id="personalId" name="personalId" inputMode="numeric" autoComplete="off" pattern="\d{11}" className="input" required />
          </div>
          <SubmitButton>დადასტურება</SubmitButton>
        </form>
      </section>

      <section aria-labelledby="notes" className="mb-8">
        <h2 id="notes" className="mb-2 font-serif text-xl font-semibold">შენიშვნები</h2>
        <form action={addNote} className="mb-3 space-y-2">
          <input type="hidden" name="applicationId" value={a.id} />
          <label htmlFor="body" className="sr-only">შენიშვნა</label>
          <textarea id="body" name="body" rows={3} className="input" required />
          <SubmitButton className="btn btn-secondary">დამატება</SubmitButton>
        </form>
        <ul className="divide-y divide-line rounded-lg border border-line bg-white">
          {a.notes.map((n) => (
            <li key={n.id} className="p-3">
              <p className="text-sm text-muted">{n.user?.name ?? "—"} · {fmtAdmin(n.createdAt)}</p>
              <p className="whitespace-pre-line">{n.body}</p>
            </li>
          ))}
          {a.notes.length === 0 && <li className="p-3 text-muted">შენიშვნები არ არის.</li>}
        </ul>
      </section>

      <section aria-labelledby="mail" className="mb-8">
        <h2 id="mail" className="mb-2 font-serif text-xl font-semibold">ელფოსტა</h2>
        <ul className="mb-3 divide-y divide-line rounded-lg border border-line bg-white text-sm">
          {a.emails.map((m) => (
            <li key={m.id} className="p-2">
              {fmtAdmin(m.createdAt)} · {m.template} → {m.to} · <strong>{emailStatus[m.status]}</strong>
              {m.lastError && <span className="text-danger"> ({m.lastError})</span>}
            </li>
          ))}
          {a.emails.length === 0 && <li className="p-2 text-muted">წერილები არ არის.</li>}
        </ul>
        <div className="flex flex-wrap gap-2">
          {a.email && (
            <form action={resendConfirmation}>
              <input type="hidden" name="applicationId" value={a.id} />
              <SubmitButton className="btn btn-secondary">დადასტურების ხელახლა გაგზავნა</SubmitButton>
            </form>
          )}
          {failed && (
            <form action={retryFailedEmails}>
              <input type="hidden" name="back" value={`/admin/registrations/${a.id}`} />
              <SubmitButton className="btn btn-secondary">გაუგზავნელის ხელახლა ცდა</SubmitButton>
            </form>
          )}
        </div>
      </section>

      <section aria-labelledby="hist">
        <h2 id="hist" className="mb-2 font-serif text-xl font-semibold">ისტორია</h2>
        <ul className="divide-y divide-line rounded-lg border border-line bg-white text-sm">
          {history.map((h) => (
            <li key={h.id} className="p-2">
              {fmtAdmin(h.createdAt)} · {h.user?.name ?? h.actorLabel ?? "—"} · {h.action}
              {h.details && h.action === "enrollment.status" ? ` (${statusLabel[(h.details as { from?: string }).from ?? ""] ?? "—"} → ${statusLabel[(h.details as { to?: string }).to ?? ""]})` : ""}
            </li>
          ))}
          {history.length === 0 && <li className="p-2 text-muted">ჩანაწერები არ არის.</li>}
        </ul>
      </section>
    </div>
  );
}
