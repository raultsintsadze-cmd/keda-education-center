"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Phone } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { CourseDTO } from "@/lib/dto";
import { registrationSchema, type RegistrationInput } from "@/lib/validation";
import { formatPhone, telHref } from "@/lib/phone";
import { submitRegistration, type SubmitResult } from "@/app/[locale]/register/actions";
import { useSelection } from "@/components/courses/selection";
import { IntakeDetail, IntakeLabel } from "@/components/courses/IntakeLabel";
import { Field } from "./Field";
import { Turnstile } from "./Turnstile";

type Step = 1 | 2 | 3;
const STEP2_FIELDS: FieldPath<RegistrationInput>[] = [
  "firstName", "lastName", "phone", "email", "ageBand", "grade", "guardianName", "guardianPhone",
  "guardianConsent", "settlementId", "settlementOther", "gender", "idpStatus", "heardFrom", "comment", "consent",
];

function newKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function RegisterForm({
  locale,
  courses,
  settlements,
  phone,
  preselectGroupId,
  turnstileSiteKey,
}: {
  locale: "ka" | "en" | "de";
  courses: CourseDTO[];
  settlements: { id: string; name: string }[];
  phone: string;
  preselectGroupId?: string;
  turnstileSiteKey?: string;
}) {
  const t = useTranslations("register");
  const v = useTranslations("validation");
  const c = useTranslations("common");
  const s = useTranslations("success");
  const it = useTranslations("intake");
  const { items, set: setSelection, clear: clearSelection } = useSelection();
  const [step, setStep] = useState<Step>(1);
  const [result, setResult] = useState<Extract<SubmitResult, { ok: true }> | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [turnstileToken, setTurnstileToken] = useState<string>();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  const groupIndex = useMemo(() => {
    const m = new Map<string, { course: CourseDTO; group: CourseDTO["groups"][number] }>();
    for (const course of courses) for (const group of course.groups) m.set(group.id, { course, group });
    return m;
  }, [courses]);

  const form = useForm<RegistrationInput>({
    resolver: zodResolver(registrationSchema),
    mode: "onTouched",
    defaultValues: {
      groupIds: [],
      waitlistGroupIds: [],
      locale,
      idempotencyKey: "",
      guardianConsent: false,
      consent: undefined as unknown as true,
      website: "",
    },
  });
  const { register, handleSubmit, watch, setValue, trigger, formState, getValues, setFocus } = form;
  const errors = formState.errors;

  // Selected groups: from the catalogue basket, plus ?group= preselection.
  useEffect(() => {
    const valid = items.filter((i) => groupIndex.has(i.groupId));
    let next = valid;
    if (preselectGroupId && groupIndex.has(preselectGroupId) && !valid.some((i) => i.groupId === preselectGroupId)) {
      const { course, group } = groupIndex.get(preselectGroupId)!;
      next = [...valid.filter((i) => i.courseId !== course.id), { groupId: group.id, courseId: course.id, waitlist: group.state === "FULL" }];
      setSelection(next);
    }
    setValue("groupIds", next.filter((i) => isSelectable(i.groupId)).map((i) => i.groupId));
    setValue("waitlistGroupIds", next.filter((i) => groupIndex.get(i.groupId)?.group.state === "FULL").map((i) => i.groupId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, groupIndex, preselectGroupId]);

  // One idempotency key per attempt (survives reloads in this tab until success).
  useEffect(() => {
    const k = sessionStorage.getItem("keda.register.key") ?? newKey();
    sessionStorage.setItem("keda.register.key", k);
    setValue("idempotencyKey", k);
  }, [setValue]);

  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  function isSelectable(groupId: string) {
    const st = groupIndex.get(groupId)?.group.state;
    return st === "OPEN" || st === "FULL";
  }

  const selectedIds = watch("groupIds") ?? [];
  const ageBand = watch("ageBand");
  const settlementId = watch("settlementId");

  const toggleGroup = (courseId: string, groupId: string) => {
    const has = items.some((i) => i.groupId === groupId);
    const next = has
      ? items.filter((i) => i.groupId !== groupId)
      : [...items.filter((i) => i.courseId !== courseId), { groupId, courseId, waitlist: groupIndex.get(groupId)?.group.state === "FULL" }];
    setSelection(next);
  };

  const errMsg = (key?: string) => (key ? (["required", "phone", "email", "consent", "guardianConsent", "chooseGroup", "tooMany", "grade", "tooLong", "tooShort", "personalId", "spam"].includes(key) ? v(key as "required") : v("required")) : undefined);

  async function next() {
    setServerError(null);
    if (step === 1) {
      const ok = await trigger("groupIds");
      if (ok) setStep(2);
      else errorRef.current?.focus();
      return;
    }
    if (step === 2) {
      // Zod skips object-level rules (guardian for minors, settlement) while any field fails, so check consent
      // separately and show every problem on this step at once.
      const r = registrationSchema.safeParse({ ...getValues(), consent: true });
      const stepErrors: { path: PropertyKey[]; message: string }[] = r.success
        ? []
        : r.error.issues.filter((i) => STEP2_FIELDS.includes(i.path[0] as FieldPath<RegistrationInput>));
      if (getValues("consent") !== true) stepErrors.push({ path: ["consent"], message: "consent" });
      form.clearErrors();
      if (stepErrors.length === 0) {
        setStep(3);
        return;
      }
      for (const i of stepErrors) form.setError(i.path[0] as FieldPath<RegistrationInput>, { message: i.message });
      const first = STEP2_FIELDS.find((f) => stepErrors.some((i) => i.path[0] === f));
      if (first) setFocus(first);
    }
  }

  const onSubmit = handleSubmit((data) => {
    setServerError(null);
    startTransition(async () => {
      const res = await submitRegistration({ ...data, turnstileToken });
      if (res.ok) {
        setResult(res);
        sessionStorage.removeItem("keda.register.key");
        clearSelection();
        window.scrollTo({ top: 0 });
      } else if (res.error === "validation" && res.fieldErrors) {
        for (const [k, msg] of Object.entries(res.fieldErrors)) form.setError(k as FieldPath<RegistrationInput>, { message: msg });
        setServerError("validation");
        setStep(2);
      } else {
        setServerError(res.error);
        if (res.error === "groupNotOpen" || res.error === "groupFull") setStep(1);
      }
    });
  });

  if (result) {
    const waitlisted = result.waitlistGroupIds.map((id) => groupIndex.get(id)?.course.title).filter(Boolean);
    const anyPaid = getValues("groupIds").some((id) => groupIndex.get(id)?.course.type === "PAID");
    return (
      <section className="mt-6 rounded-lg border-2 border-forest bg-white p-6 md:p-8" aria-labelledby="success-title" data-testid="registration-success">
        <h2 id="success-title" ref={headingRef} tabIndex={-1} className="text-h2">{s("title")}</h2>
        <p className="mt-4 text-muted">{s("reference")}</p>
        <p className="font-mono text-3xl font-bold tracking-wider" data-testid="reference">{result.reference}</p>
        <p className="mt-3">{s("keep")}</p>
        <p className="mt-2">{result.emailQueued ? s("emailSent") : s("noEmail")}</p>
        {waitlisted.length > 0 && <p className="mt-2 font-semibold">{s("waitlisted", { courses: waitlisted.join(", ") })}</p>}
        <h3 className="mt-6 text-h3">{s("next")}</h3>
        <ol className="mt-2 list-decimal pl-5 space-y-2">
          <li>{s("step1")}</li>
          {anyPaid && <li>{s("step2")}</li>}
        </ol>
        <p className="mt-6">
          <a href={telHref(phone)} className="link font-semibold">{formatPhone(phone)}</a>
        </p>
        <div className="mt-6 flex flex-wrap gap-3 print:hidden">
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>{s("print")}</button>
          <Link href="/" className="btn btn-ghost">{s("home")}</Link>
        </div>
      </section>
    );
  }

  const stepTitles = { 1: t("step1"), 2: t("step2"), 3: t("step3") } as const;
  const hasErrors = Object.keys(errors).length > 0;

  return (
    <form onSubmit={onSubmit} noValidate className="mt-6" aria-describedby="step-indicator">
      <p id="step-indicator" className="text-sm font-semibold text-forest-dark">
        {t("stepOf", { step })} — {stepTitles[step]}
      </p>
      <h2 ref={headingRef} tabIndex={-1} className="mt-1 text-h2 outline-none">{stepTitles[step]}</h2>

      {/* Honeypot for bots: invisible, unreachable by keyboard, hidden from assistive tech, no visible label text. */}
      <div aria-hidden="true" inert className="sr-only" data-hp>
        <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" {...register("website")} />
      </div>

      <div ref={errorRef} tabIndex={-1} aria-live="assertive" className="outline-none">
        {serverError && serverError !== "validation" && (
          <div role="alert" className="mt-4 rounded-md border-l-4 border-danger bg-danger-tint p-4">
            <p>{t(`error.${serverError}` as "error.generic")}</p>
            <a href={telHref(phone)} className="link mt-1 inline-block">{c("helpRegister")}: {formatPhone(phone)}</a>
          </div>
        )}
        {(hasErrors || serverError === "validation") && step !== 1 && (
          <p role="alert" className="mt-4 rounded-md border-l-4 border-danger bg-danger-tint p-4">{t("errorSummary")}</p>
        )}
      </div>

      {step === 1 && (
        <fieldset className="mt-4">
          <legend className="text-muted">{t("chooseIntro")}</legend>
          {errors.groupIds && <p role="alert" className="field-error">{errMsg(errors.groupIds.message as string)}</p>}
          {courses.length === 0 && <p className="mt-4">{t("noneOpen")}</p>}
          <ul className="mt-4 space-y-4">
            {courses.map((course) => (
              <li key={course.id} className="rounded-lg border border-line bg-white p-4">
                <p className="font-serif text-h3">{course.title}</p>
                <ul className="mt-2 space-y-2">
                  {course.groups.map((g) => {
                    const checked = selectedIds.includes(g.id);
                    const disabled = !(g.state === "OPEN" || g.state === "FULL");
                    const id = `g-${g.id}`;
                    return (
                      <li key={g.id} className={`rounded-md border p-3 ${checked ? "border-forest bg-forest-tint" : "border-line"} ${disabled ? "opacity-75" : ""}`}>
                        <div className="flex items-start gap-3">
                          <input
                            id={id}
                            type="checkbox"
                            className="mt-1 h-5 w-5 shrink-0 accent-[#155849]"
                            checked={checked}
                            disabled={disabled}
                            onChange={() => toggleGroup(course.id, g.id)}
                            data-group-id={g.id}
                          />
                          <label htmlFor={id} className="flex-1 cursor-pointer">
                            <span className="font-semibold">{g.label}</span>{" "}
                            <span className={`badge ${g.fee != null || g.requiresPlacementTest ? "badge-paid" : "badge-free"} ml-1`}>
                              {g.fee != null || g.requiresPlacementTest ? t("paidBadge") : t("freeBadge")}
                            </span>
                            <span className="block text-sm mt-1">
                              {g.fee != null ? `${c("perMonth", { price: g.fee })} · ` : ""}
                              {g.timetable || c("tba")}
                              {g.startDate ? ` · ${g.startDate}` : ""}
                            </span>
                            {g.state === "FULL" && <span className="block text-sm font-semibold mt-1">{t("waitlistOption")}</span>}
                          </label>
                        </div>
                        <div className="mt-2 ml-8 flex flex-col gap-1">
                          <IntakeLabel state={g.state} />
                          <IntakeDetail state={g.state} opensAt={g.opensAt} closesAt={g.closesAt} />
                          {g.state === "CLOSED" && <a href={telHref(phone)} className="link text-sm">{it("closedHelp")}</a>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      {step === 2 && (
        <div className="mt-4 space-y-5">
          <p className="rounded-md bg-forest-tint p-3 text-sm">{t("onsiteNote")}</p>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t("firstName")} error={errMsg(errors.firstName?.message)} id="firstName">
              {(p) => <input {...p} {...register("firstName")} className="input" autoComplete="given-name" />}
            </Field>
            <Field label={t("lastName")} error={errMsg(errors.lastName?.message)} id="lastName">
              {(p) => <input {...p} {...register("lastName")} className="input" autoComplete="family-name" />}
            </Field>
          </div>
          <Field label={t("phone")} hint={t("phoneHint")} error={errMsg(errors.phone?.message)} id="phone">
            {(p) => <input {...p} {...register("phone")} className="input" type="tel" inputMode="tel" autoComplete="tel" />}
          </Field>
          <Field label={t("email")} hint={t("emailHint")} error={errMsg(errors.email?.message)} id="email">
            {(p) => <input {...p} {...register("email")} className="input" type="email" autoComplete="email" />}
          </Field>

          <fieldset>
            <legend className="field-label">{t("ageBand")}</legend>
            <div className="flex flex-wrap gap-2" role="radiogroup">
              {(["UNDER_18", "AGE_18_35", "AGE_36_PLUS"] as const).map((a) => (
                <label key={a} className="chip cursor-pointer has-[:checked]:bg-forest has-[:checked]:text-white has-[:checked]:border-forest">
                  <input type="radio" value={a} {...register("ageBand")} className="sr-only" />
                  {t(`age.${a}`)}
                </label>
              ))}
            </div>
            {errors.ageBand && <p className="field-error" role="alert">{errMsg(errors.ageBand.message)}</p>}
          </fieldset>

          <Field label={t("grade")} hint={t("gradeHint")} error={errMsg(errors.grade?.message as string)} id="grade">
            {(p) => (
              <select {...p} {...register("grade")} className="input sm:max-w-40">
                <option value="">—</option>
                {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            )}
          </Field>

          {ageBand === "UNDER_18" && (
            <fieldset className="rounded-lg border-2 border-ochre bg-ochre-tint p-4 space-y-4" data-testid="guardian-fields">
              <legend className="px-1 font-serif text-h3">{t("guardianTitle")}</legend>
              <p className="text-sm">{t("guardianIntro")}</p>
              <Field label={t("guardianName")} error={errMsg(errors.guardianName?.message)} id="guardianName">
                {(p) => <input {...p} {...register("guardianName")} className="input" />}
              </Field>
              <Field label={t("guardianPhone")} error={errMsg(errors.guardianPhone?.message)} id="guardianPhone">
                {(p) => <input {...p} {...register("guardianPhone")} className="input" type="tel" inputMode="tel" />}
              </Field>
              <div>
                <label className="flex items-start gap-3 min-h-11">
                  <input type="checkbox" {...register("guardianConsent")} className="mt-1 h-5 w-5 shrink-0 accent-[#155849]" aria-invalid={Boolean(errors.guardianConsent)} />
                  <span>{t("guardianConsent")}</span>
                </label>
                {errors.guardianConsent && <p className="field-error" role="alert">{errMsg(errors.guardianConsent.message)}</p>}
              </div>
            </fieldset>
          )}

          <Field label={t("settlement")} error={errMsg(errors.settlementId?.message)} id="settlementId">
            {(p) => (
              <select {...p} {...register("settlementId")} className="input">
                <option value="">{t("chooseSettlement")}</option>
                {settlements.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                <option value="__other">{t("other")}</option>
              </select>
            )}
          </Field>
          {(settlementId === "__other" || settlements.length === 0) && (
            <Field label={t("settlementOther")} error={errMsg(errors.settlementOther?.message)} id="settlementOther">
              {(p) => <input {...p} {...register("settlementOther")} className="input" />}
            </Field>
          )}

          <details className="rounded-lg border border-line bg-white p-4">
            <summary className="cursor-pointer font-semibold min-h-11 flex items-center">{t("optionalTitle")}</summary>
            <p className="text-sm text-muted">{t("optionalIntro")}</p>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <Field label={t("gender")} id="gender">
                {(p) => (
                  <select {...p} {...register("gender")} className="input">
                    <option value="">—</option>
                    {(["FEMALE", "MALE", "OTHER", "SKIP"] as const).map((g) => <option key={g} value={g}>{t(`genders.${g}`)}</option>)}
                  </select>
                )}
              </Field>
              <Field label={t("idp")} id="idpStatus">
                {(p) => (
                  <select {...p} {...register("idpStatus")} className="input">
                    <option value="">—</option>
                    {(["YES", "NO", "SKIP"] as const).map((g) => <option key={g} value={g}>{t(`idps.${g}`)}</option>)}
                  </select>
                )}
              </Field>
            </div>
            <div className="mt-5 space-y-5">
              <Field label={t("heardFrom")} id="heardFrom">
                {(p) => <input {...p} {...register("heardFrom")} className="input" />}
              </Field>
              <Field label={t("comment")} error={errMsg(errors.comment?.message)} id="comment">
                {(p) => <textarea {...p} {...register("comment")} className="input min-h-28" />}
              </Field>
            </div>
          </details>

          <div>
            <label className="flex items-start gap-3 min-h-11">
              <input type="checkbox" {...register("consent")} id="consent" className="mt-1 h-5 w-5 shrink-0 accent-[#155849]" aria-invalid={Boolean(errors.consent)} aria-describedby={errors.consent ? "consent-error" : undefined} />
              <span>
                {t.rich("consent", { link: (chunks) => <Link href="/privacy" className="link" target="_blank">{chunks}</Link> })}
              </span>
            </label>
            {errors.consent && <p id="consent-error" className="field-error" role="alert">{errMsg(errors.consent.message)}</p>}
          </div>
        </div>
      )}

      {step === 3 && <Review getValues={getValues} groupIndex={groupIndex} settlements={settlements} onEdit={(s) => setStep(s)} />}

      {step === 3 && turnstileSiteKey && <div className="mt-4"><Turnstile siteKey={turnstileSiteKey} onToken={setTurnstileToken} /></div>}

      {/* Actions stay in the document flow so they never cover errors, focus or the final control. */}
      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between border-t border-line pt-5">
        {step > 1 ? (
          <button type="button" className="btn btn-secondary" onClick={() => setStep((step - 1) as Step)}>{c("back")}</button>
        ) : <span />}
        {step < 3 ? (
          // Distinct keys: React must not turn the clicked "next" button into the submit button mid-click.
          <div className="flex flex-col items-stretch gap-2 sm:items-end">
            <button
              key="next"
              type="button"
              className="btn btn-primary"
              onClick={next}
              data-testid="next-step"
              disabled={step === 1 && selectedIds.length === 0}
              aria-describedby={step === 1 && selectedIds.length === 0 ? "choose-first" : undefined}
            >
              {c("next")}
            </button>
            {step === 1 && selectedIds.length === 0 && <p id="choose-first" className="text-sm text-muted">{t("chooseFirst")}</p>}
          </div>
        ) : (
          <button key="submit" type="submit" className="btn btn-primary" disabled={pending} aria-busy={pending} data-testid="submit-registration">
            {pending ? t("submitting") : t("submit")}
          </button>
        )}
      </div>
      <p className="mt-4 text-center">
        <a href={telHref(phone)} className="link inline-flex items-center gap-2 min-h-11"><Phone aria-hidden className="h-4 w-4" />{c("helpRegister")}: {formatPhone(phone)}</a>
      </p>
    </form>
  );
}

function Review({
  getValues,
  groupIndex,
  settlements,
  onEdit,
}: {
  getValues: () => RegistrationInput;
  groupIndex: Map<string, { course: CourseDTO; group: CourseDTO["groups"][number] }>;
  settlements: { id: string; name: string }[];
  onEdit: (s: Step) => void;
}) {
  const t = useTranslations("register");
  const c = useTranslations("common");
  const v = getValues();
  const settlement = v.settlementId && v.settlementId !== "__other" ? settlements.find((s) => s.id === v.settlementId)?.name : v.settlementOther;
  const rows: [string, string | undefined][] = [
    [t("firstName"), v.firstName],
    [t("lastName"), v.lastName],
    [t("phone"), v.phone],
    [t("email"), v.email],
    [t("ageBand"), v.ageBand ? t(`age.${v.ageBand}`) : undefined],
    [t("grade"), v.grade ? String(v.grade) : undefined],
    [t("guardianName"), v.ageBand === "UNDER_18" ? v.guardianName : undefined],
    [t("guardianPhone"), v.ageBand === "UNDER_18" ? v.guardianPhone : undefined],
    [t("settlement"), settlement],
  ];
  return (
    <div className="mt-4 space-y-6">
      <section className="rounded-lg border border-line bg-white p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-h3">{t("step1")}</h3>
          <button type="button" className="btn btn-ghost" onClick={() => onEdit(1)}>{t("edit")}</button>
        </div>
        <ul className="mt-2 space-y-1">
          {v.groupIds.map((id) => {
            const x = groupIndex.get(id);
            if (!x) return null;
            return (
              <li key={id}>
                <span className="font-semibold">{x.course.title}</span> — {x.group.label}
                {x.group.fee != null ? ` · ${c("perMonth", { price: x.group.fee })}` : ` · ${c("free")}`}
                {x.group.state === "FULL" ? ` · ${t("waitlistOption")}` : ""}
              </li>
            );
          })}
        </ul>
      </section>
      <section className="rounded-lg border border-line bg-white p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-h3">{t("step2")}</h3>
          <button type="button" className="btn btn-ghost" onClick={() => onEdit(2)}>{t("edit")}</button>
        </div>
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          {rows.filter(([, val]) => val).map(([k, val]) => (
            <div key={k} className="contents">
              <dt className="text-muted">{k}</dt>
              <dd className="font-medium break-words">{val}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
