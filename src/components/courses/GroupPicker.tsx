"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Phone } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import type { CourseDTO } from "@/lib/dto";
import { telHref } from "@/lib/phone";
import { usePriceText } from "./Price";
import { IntakeDetail, IntakeLabel } from "./IntakeLabel";
import { useSelection } from "./selection";

/** Enrollment summary on the course page: group choice, fee, timetable, state and the next action. */
export function GroupPicker({ course, phone }: { course: CourseDTO; phone: string }) {
  const t = useTranslations("course");
  const c = useTranslations("common");
  const it = useTranslations("intake");
  const ct = useTranslations("courses");
  const router = useRouter();
  const priceText = usePriceText();
  const feeOf = (fee: number | null) => (fee != null ? c("perMonth", { price: fee }) : priceText(course));
  const name = useId();
  const { items, toggle } = useSelection();
  const preferred = course.groups.find((g) => g.state === "OPEN") ?? course.groups[0];
  const [groupId, setGroupId] = useState(items.find((i) => i.courseId === course.id)?.groupId ?? preferred?.id);
  const g = course.groups.find((x) => x.id === groupId) ?? preferred;

  if (!g) {
    return (
      <div className="rounded-lg border border-line bg-white p-5" data-testid="enrollment-summary">
        <h2 className="text-h3">{t("enrollment")}</h2>
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[0.95rem]">
          <dt className="text-muted">{t("fee")}</dt>
          <dd className="font-semibold">{priceText(course)}</dd>
        </dl>
        <p className="mt-4">{t("noGroups")}</p>
        <a href={telHref(phone)} className="btn btn-secondary mt-4 w-full"><Phone aria-hidden className="h-5 w-5" /> {c("helpRegister")}</a>
      </div>
    );
  }

  const isAdded = items.some((i) => i.groupId === g.id);
  const go = () => {
    if (!isAdded) toggle({ groupId: g.id, courseId: course.id, waitlist: g.state === "FULL" });
    router.push("/register");
  };

  return (
    <div className="rounded-lg border border-line bg-white p-5" data-testid="enrollment-summary">
      <h2 className="text-h3">{t("enrollment")}</h2>
      {course.groups.length > 1 && (
        <fieldset className="mt-3">
          <legend className="field-label">{ct("chooseGroup")}</legend>
          <div className="flex flex-col gap-2">
            {course.groups.map((x) => (
              <label key={x.id} className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-md border p-3 ${x.id === g.id ? "border-forest bg-forest-tint" : "border-line"}`}>
                <input type="radio" name={name} className="mt-1 h-5 w-5 accent-[#155849]" checked={x.id === g.id} onChange={() => setGroupId(x.id)} />
                <span>
                  <span className="font-semibold">{x.label}</span>
                  <span className="block text-sm">{feeOf(x.fee)}{x.sessionLengthMin ? ` · ${c("minutes", { count: x.sessionLengthMin })}` : ""}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[0.95rem]">
        <dt className="text-muted">{t("fee")}</dt>
        <dd className="font-semibold">{feeOf(g.fee)}</dd>
        <dt className="text-muted">{t("schedule")}</dt>
        <dd>{g.timetable || c("tba")}</dd>
        {g.sessionLengthMin ? (<><dt className="text-muted">{t("sessionLength")}</dt><dd>{c("minutes", { count: g.sessionLengthMin })}</dd></>) : null}
        <dt className="text-muted">{t("startDate")}</dt>
        <dd>{g.startDate || c("tba")}</dd>
        {g.venue ? (<><dt className="text-muted">{t("venue")}</dt><dd>{g.venue}</dd></>) : null}
        {g.instructor ? (<><dt className="text-muted">{t("instructor")}</dt><dd>{g.instructor}</dd></>) : null}
        {g.seatsLeft != null && g.state === "OPEN" ? (<><dt className="text-muted">{t("seats")}</dt><dd>{c("seatsLeft", { count: g.seatsLeft })}</dd></>) : null}
      </dl>
      {g.requiresPlacementTest && <p className="mt-3 text-sm font-medium">{ct("placementTest")}</p>}
      <div className="mt-4 flex flex-col gap-1">
        <IntakeLabel state={g.state} />
        <IntakeDetail state={g.state} opensAt={g.opensAt} closesAt={g.closesAt} />
      </div>
      <div className="mt-5 flex flex-col gap-2">
        {g.state === "OPEN" && <button type="button" onClick={go} className="btn btn-primary">{it("apply")}</button>}
        {g.state === "FULL" && <button type="button" onClick={go} className="btn btn-ochre">{it("waitlist")}</button>}
        {g.state === "SCHEDULED" && <button type="button" className="btn btn-primary" disabled aria-disabled="true">{it("apply")}</button>}
        {g.state === "CLOSED" && <p className="text-sm">{it("closedHelp")}</p>}
        {(g.state === "OPEN" || g.state === "FULL") && (
          <button type="button" className="btn btn-ghost" aria-pressed={isAdded} onClick={() => toggle({ groupId: g.id, courseId: course.id, waitlist: g.state === "FULL" })}>
            {isAdded ? ct("added") : ct("add")}
          </button>
        )}
        <a href={telHref(phone)} className="btn btn-secondary">
          <Phone aria-hidden className="h-5 w-5" /> {c("helpRegister")}
        </a>
        {isAdded && <Link href="/register" className="link text-center">{ct("continue")} →</Link>}
      </div>
    </div>
  );
}
