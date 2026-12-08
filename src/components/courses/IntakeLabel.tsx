"use client";

import { useTranslations } from "next-intl";

const cls: Record<string, string> = {
  OPEN: "badge-open",
  SCHEDULED: "badge-scheduled",
  CLOSED: "badge-closed",
  FULL: "badge-full",
  DRAFT: "badge-closed",
};

export function IntakeLabel({ state }: { state: string }) {
  const t = useTranslations("intake");
  const s = state === "DRAFT" ? "CLOSED" : state;
  return (
    <span className={`badge ${cls[s]}`} data-intake={s}>
      <span aria-hidden className="inline-block h-2 w-2 rounded-full bg-current opacity-70" />
      {t(s as "OPEN")}
    </span>
  );
}

/** One line under a group explaining when registration opens/closes. */
export function IntakeDetail({ state, opensAt, closesAt }: { state: string; opensAt: string; closesAt: string }) {
  const t = useTranslations("intake");
  if (state === "SCHEDULED") return <p className="text-sm text-muted">{opensAt ? t("opensAt", { when: opensAt }) : t("notScheduled")}</p>;
  if (state === "OPEN" && closesAt) return <p className="text-sm text-muted">{t("closesAt", { when: closesAt })}</p>;
  return null;
}
