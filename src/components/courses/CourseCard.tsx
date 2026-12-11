"use client";

import { useId, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Check, Plus } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { CourseDTO } from "@/lib/dto";
import { IntakeDetail, IntakeLabel } from "./IntakeLabel";
import { useSelection } from "./selection";
import { usePriceText } from "./Price";
import { ThreadMark } from "@/components/site/Illustrations";

export function CourseCard({ course, phone: _phone, priority = false }: { course: CourseDTO; phone: string; priority?: boolean }) {
  const t = useTranslations("courses");
  const c = useTranslations("common");
  const it = useTranslations("intake");
  const priceText = usePriceText();
  const { items, toggle } = useSelection();
  const pickId = useId();
  const selectable = course.groups.filter((g) => g.state === "OPEN" || g.state === "FULL");
  const selected = items.find((i) => i.courseId === course.id);
  const [groupId, setGroupId] = useState<string>(selected?.groupId ?? selectable[0]?.id ?? course.groups[0]?.id ?? "");
  const group = course.groups.find((g) => g.id === groupId) ?? course.groups[0];
  const isAdded = Boolean(selected && selected.groupId === group?.id);
  const canAdd = group && (group.state === "OPEN" || group.state === "FULL");

  return (
    <article className="flex w-full flex-col rounded-lg border border-line bg-white p-5 shadow-[0_1px_0_#ddd6c6]">
      {/* Fixed aspect box: the photo never shifts the layout. Cards without a photo keep the grid even on wider screens. */}
      {course.cover ? (
        <div className="relative -mx-5 -mt-5 mb-4 aspect-[16/9] overflow-hidden rounded-t-lg bg-forest-tint sm:aspect-[4/3]">
          <Image
            src={course.cover.url}
            alt={course.cover.alt}
            fill
            sizes="(min-width: 1024px) 31vw, (min-width: 640px) 46vw, 100vw"
            placeholder={course.cover.blurDataUrl ? "blur" : "empty"}
            blurDataURL={course.cover.blurDataUrl ?? undefined}
            priority={priority}
            className="object-cover"
          />
        </div>
      ) : (
        <div aria-hidden className="-mx-5 -mt-5 mb-4 hidden aspect-[4/3] items-center justify-center rounded-t-lg bg-forest-tint sm:flex">
          <ThreadMark className="h-6 w-28 opacity-70" />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <span className={`badge ${course.type === "FREE" ? "badge-free" : "badge-paid"}`}>
          {priceText(course)}
        </span>
        <IntakeLabel state={group?.state ?? course.state} />
      </div>
      <h3 className="mt-3 text-h3">
        <Link href={`/courses/${course.slug}`} className="no-underline hover:underline underline-offset-4">
          {course.title}
        </Link>
      </h3>
      {course.outcome ? <p className="mt-2 text-ink">{course.outcome}</p> : course.summary ? <p className="mt-2 text-muted">{course.summary}</p> : null}
      <p className="mt-2 text-sm text-muted">
        {course.audiences.map((a) => t(`audience.${a}`)).join(" · ")}
        {course.durationMonths ? ` · ${c("months", { count: course.durationMonths })}` : ""}
        {course.sessionsPerWeek ? ` · ${c("sessionsPerWeek", { count: course.sessionsPerWeek })}` : ""}
      </p>
      {course.requiresPlacementTest && <p className="mt-1 text-sm font-medium">{t("placementTest")}</p>}

      <div className="mt-4 flex-1">
        {course.groups.length > 1 ? (
          <div>
            <label htmlFor={pickId} className="field-label text-sm">{t("chooseGroup")}</label>
            <select id={pickId} className="input" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
              {course.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                  {g.fee != null ? ` — ${c("perMonth", { price: g.fee })}` : ""}
                </option>
              ))}
            </select>
          </div>
        ) : group ? (
          <p className="text-sm">
            <span className="font-semibold">{t("nextGroup")}:</span> {group.label}
          </p>
        ) : null}
        {group && (
          <div className="mt-2 text-sm">
            <p>{group.timetable || c("tba")}{group.startDate ? ` · ${group.startDate}` : ""}</p>
            {group.seatsLeft != null && group.state === "OPEN" && <p className="text-muted">{c("seatsLeft", { count: group.seatsLeft })}</p>}
            <IntakeDetail state={group.state} opensAt={group.opensAt} closesAt={group.closesAt} />
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-col gap-2">
        {canAdd && (
          <button
            type="button"
            className={`btn ${isAdded ? "btn-secondary" : "btn-primary"}`}
            aria-pressed={isAdded}
            onClick={() => toggle({ groupId: group.id, courseId: course.id, waitlist: group.state === "FULL" })}
          >
            {isAdded ? <Check aria-hidden className="h-5 w-5" /> : <Plus aria-hidden className="h-5 w-5" />}
            {isAdded ? t("added") : group.state === "FULL" ? it("waitlist") : t("add")}
          </button>
        )}
        <Link href={`/courses/${course.slug}`} className="btn btn-ghost">{c("readMore")}</Link>
      </div>
    </article>
  );
}
