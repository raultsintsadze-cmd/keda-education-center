"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, X } from "lucide-react";
import type { CourseDTO } from "@/lib/dto";
import { CourseCard } from "./CourseCard";
import { SelectionBar } from "./SelectionBar";

type TypeFilter = "ALL" | "PAID" | "FREE";
const AUDIENCES = ["SCHOOL", "YOUTH", "ADULT", "EVERYONE"] as const;

export function CourseCatalog({ courses, phone }: { courses: CourseDTO[]; phone: string }) {
  const t = useTranslations("courses");
  const [type, setType] = useState<TypeFilter>("ALL");
  const [aud, setAud] = useState<string[]>([]);

  const [ready, setReady] = useState(false);

  // Filters live in the address (?type=free&for=school,adult): shareable, and kept when going back from a course.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ty = q.get("type")?.toUpperCase();
    if (ty === "PAID" || ty === "FREE") setType(ty);
    const f = (q.get("for") ?? "").toUpperCase().split(",").filter((a) => (AUDIENCES as readonly string[]).includes(a));
    if (f.length) setAud(f);
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    if (type === "ALL") url.searchParams.delete("type");
    else url.searchParams.set("type", type.toLowerCase());
    if (aud.length) url.searchParams.set("for", aud.map((a) => a.toLowerCase()).join(","));
    else url.searchParams.delete("for");
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [ready, type, aud]);

  const shown = useMemo(
    () =>
      courses.filter(
        (c) =>
          (type === "ALL" || c.type === type) &&
          (aud.length === 0 || aud.some((a) => c.audiences.includes(a) || c.audiences.includes("EVERYONE"))),
      ),
    [courses, type, aud],
  );

  const active = [
    ...(type !== "ALL" ? [{ key: "type", label: type === "PAID" ? t("filterPaid") : t("filterFree"), clear: () => setType("ALL") }] : []),
    ...aud.map((a) => ({ key: a, label: t(`audience.${a}`), clear: () => setAud(aud.filter((x) => x !== a)) })),
  ];

  return (
    <>
      <div className="flex flex-col gap-3" role="group" aria-label={t("filterAudience")}>
        <div className="flex flex-wrap gap-2">
          {(["ALL", "PAID", "FREE"] as const).map((v) => (
            <button key={v} type="button" className="chip" aria-pressed={type === v} onClick={() => setType(v)}>
              {type === v && <Check aria-hidden className="h-4 w-4" />}
              {v === "ALL" ? t("filterAll") : v === "PAID" ? t("filterPaid") : t("filterFree")}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {AUDIENCES.map((a) => (
            <button
              key={a}
              type="button"
              className="chip"
              aria-pressed={aud.includes(a)}
              onClick={() => setAud(aud.includes(a) ? aud.filter((x) => x !== a) : [...aud, a])}
            >
              {aud.includes(a) && <Check aria-hidden className="h-4 w-4" />}
              {t(`audience.${a}`)}
            </button>
          ))}
        </div>
        {active.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {active.map((f) => (
              <button key={f.key} type="button" onClick={f.clear} className="badge badge-paid min-h-9" aria-label={t("removeFilter", { name: f.label })}>
                {f.label} <X aria-hidden className="h-3.5 w-3.5" />
              </button>
            ))}
            <button type="button" className="btn-ghost min-h-9" onClick={() => (setType("ALL"), setAud([]))}>
              {t("clearFilters")}
            </button>
          </div>
        )}
      </div>

      <h2 className="sr-only">{t("listTitle")}</h2>
      <p className="sr-only" aria-live="polite">{shown.length}</p>
      {shown.length === 0 ? (
        <div className="mt-10 rounded-lg border border-dashed border-line bg-white p-8 text-center">
          <p className="text-lg">{t("empty")}</p>
          <button type="button" className="btn btn-secondary mt-4" onClick={() => (setType("ALL"), setAud([]))}>
            {t("clearFilters")}
          </button>
        </div>
      ) : (
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((c, i) => (
            <li key={c.id} className="flex">
              <CourseCard course={c} phone={phone} priority={i < 2 && Boolean(c.cover)} />
            </li>
          ))}
        </ul>
      )}
      <SelectionBar courses={courses} />
    </>
  );
}
