"use client";

import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

const LANGS = [
  { code: "ka", label: "ქართული" },
  { code: "en", label: "English" },
  { code: "de", label: "Deutsch" },
] as const;

type I18n = { ka?: string; en?: string; de?: string } | null | undefined;

/** Translatable field with a tab per language. ka is required where `required`; en/de show a missing-translation warning. */
export function I18nField({
  name,
  label,
  value,
  multiline = false,
  required = false,
  rows = 4,
  hint,
  idPrefix = "",
}: {
  name: string;
  label: string;
  value?: I18n;
  multiline?: boolean;
  required?: boolean;
  rows?: number;
  hint?: string;
  /** Keeps ids unique when the same field name appears several times on one page. */
  idPrefix?: string;
}) {
  const [tab, setTab] = useState<"ka" | "en" | "de">("ka");
  const [vals, setVals] = useState({ ka: value?.ka ?? "", en: value?.en ?? "", de: value?.de ?? "" });
  return (
    <fieldset className="rounded-md border border-line bg-white p-3">
      <legend className="px-1 font-semibold">
        {label}
        {required && <span className="text-danger"> *</span>}
      </legend>
      <div role="tablist" aria-label={label} className="mb-2 flex flex-wrap gap-1">
        {LANGS.map((l) => {
          const missing = l.code !== "ka" && vals.ka && !vals[l.code];
          return (
            <button
              key={l.code}
              type="button"
              role="tab"
              aria-selected={tab === l.code}
              onClick={() => setTab(l.code)}
              className={`rounded px-3 py-1.5 text-sm min-h-9 ${tab === l.code ? "bg-forest text-white" : "bg-forest-tint"}`}
            >
              {l.label}
              {missing ? <span className="ml-1 text-xs" title="თარგმანი აკლია">⚠</span> : null}
            </button>
          );
        })}
      </div>
      {LANGS.map((l) => (
        <div key={l.code} hidden={tab !== l.code}>
          <label className="sr-only" htmlFor={`${idPrefix}${name}.${l.code}`}>{`${label} (${l.label})`}</label>
          {multiline ? (
            <textarea
              id={`${idPrefix}${name}.${l.code}`}
              name={`${name}.${l.code}`}
              rows={rows}
              className="input"
              value={vals[l.code]}
              required={required && l.code === "ka"}
              onChange={(e) => setVals({ ...vals, [l.code]: e.target.value })}
            />
          ) : (
            <input
              id={`${idPrefix}${name}.${l.code}`}
              name={`${name}.${l.code}`}
              className="input"
              value={vals[l.code]}
              required={required && l.code === "ka"}
              onChange={(e) => setVals({ ...vals, [l.code]: e.target.value })}
            />
          )}
          {l.code !== "ka" && vals.ka && !vals[l.code] && <p className="mt-1 text-sm text-[#5c3f05]">⚠ თარგმანი აკლია — საიტზე გამოჩნდება ქართული ტექსტი.</p>}
        </div>
      ))}
      {hint && <p className="field-hint">{hint}</p>}
    </fieldset>
  );
}

export function SubmitButton({ children, className = "btn btn-primary", confirm }: { children: ReactNode; className?: string; confirm?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      aria-busy={pending}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {pending ? "ინახება…" : children}
    </button>
  );
}

export function Flash({ ok, error }: { ok?: string; error?: string }) {
  if (error) return <p role="alert" className="mb-4 rounded-md border-l-4 border-danger bg-danger-tint p-3">{error}</p>;
  if (ok) return <p role="status" className="mb-4 rounded-md border-l-4 border-forest bg-forest-tint p-3">{ok}</p>;
  return null;
}
