import { getTranslations } from "next-intl/server";
import type { PublicIntake } from "@/lib/intake";

const cls: Record<string, string> = {
  OPEN: "badge-open",
  SCHEDULED: "badge-scheduled",
  CLOSED: "badge-closed",
  FULL: "badge-full",
  DRAFT: "badge-closed",
};

export async function IntakeBadge({ state }: { state: PublicIntake }) {
  const t = await getTranslations("intake");
  const label = state === "DRAFT" ? t("CLOSED") : t(state);
  return (
    <span className={`badge ${cls[state]}`} data-intake={state}>
      <span aria-hidden className="inline-block h-2 w-2 rounded-full bg-current opacity-70" />
      {label}
    </span>
  );
}
