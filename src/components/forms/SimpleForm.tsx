"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import type { FormResult } from "@/app/[locale]/forms-actions";

export interface SimpleField {
  name: string;
  label: string;
  type?: "text" | "tel" | "email" | "textarea";
  required?: boolean;
  autoComplete?: string;
  group?: string;
}

/** Small accessible form used by Contact and the two community entry points. */
export function SimpleForm({
  fields,
  action,
  submitLabel,
  successTitle,
  successText,
  errorText,
  locale,
  groupTitles = {},
  testId,
}: {
  fields: SimpleField[];
  action: (input: unknown) => Promise<FormResult>;
  submitLabel: string;
  successTitle: string;
  successText: (reference?: string) => string;
  errorText: string;
  locale: string;
  groupTitles?: Record<string, string>;
  testId?: string;
}) {
  const v = useTranslations("validation");
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<{ reference?: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  if (done) {
    return (
      <div role="status" className="rounded-lg border-2 border-forest bg-white p-6" data-testid={testId ? `${testId}-receipt` : undefined}>
        <p className="font-serif text-h3">{successTitle}</p>
        <p className="mt-2">{successText(done.reference)}</p>
      </div>
    );
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setFailed(false);
    const missing: Record<string, string> = {};
    for (const f of fields) if (f.required && !values[f.name]?.trim()) missing[f.name] = "required";
    if (Object.keys(missing).length) {
      setErrors(missing);
      document.getElementById(`f-${Object.keys(missing)[0]}`)?.focus();
      return;
    }
    start(async () => {
      const res = await action({ ...values, locale });
      if (res.ok) setDone({ reference: res.reference });
      else if (res.fieldErrors) {
        setErrors(res.fieldErrors);
        document.getElementById(`f-${Object.keys(res.fieldErrors)[0]}`)?.focus();
      } else setFailed(true);
    });
  };

  let lastGroup: string | undefined;
  return (
    <form onSubmit={submit} noValidate className="space-y-4" data-testid={testId}>
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden">
        <input tabIndex={-1} autoComplete="off" name="website" onChange={(e) => setValues({ ...values, website: e.target.value })} />
      </div>
      {fields.map((f) => {
        const heading = f.group && f.group !== lastGroup ? groupTitles[f.group] : null;
        lastGroup = f.group;
        const id = `f-${f.name}`;
        const err = errors[f.name];
        const common = {
          id,
          name: f.name,
          className: `input ${f.type === "textarea" ? "min-h-32" : ""}`,
          value: values[f.name] ?? "",
          "aria-invalid": Boolean(err),
          "aria-describedby": err ? `${id}-err` : undefined,
          autoComplete: f.autoComplete,
          onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues({ ...values, [f.name]: e.target.value }),
        };
        return (
          <div key={f.name}>
            {heading && <p className="mt-6 mb-2 font-semibold">{heading}</p>}
            <label htmlFor={id} className="field-label">{f.label}</label>
            {f.type === "textarea" ? <textarea {...common} /> : <input {...common} type={f.type ?? "text"} />}
            {err && <span id={`${id}-err`} role="alert" className="field-error">{v(err as "required")}</span>}
          </div>
        );
      })}
      {failed && <p role="alert" className="rounded-md border-l-4 border-danger bg-danger-tint p-3">{errorText}</p>}
      <button type="submit" className="btn btn-primary" disabled={pending} aria-busy={pending}>{submitLabel}</button>
    </form>
  );
}
