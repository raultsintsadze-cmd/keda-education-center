"use client";

import { useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { CourseDTO } from "@/lib/dto";
import { useSelection } from "./selection";

/** Sticky bottom bar: "2 courses selected → Continue". Sits in normal flow on desktop. */
export function SelectionBar({ courses }: { courses: CourseDTO[] }) {
  const t = useTranslations("courses");
  const { items } = useSelection();
  const known = items.filter((i) => courses.some((c) => c.groups.some((g) => g.id === i.groupId)));
  if (known.length === 0) return null;
  return (
    <>
      <div aria-hidden className="h-24 md:hidden" />
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/97 shadow-[0_-4px_16px_rgba(23,38,34,0.08)] md:sticky md:bottom-4 md:mt-8 md:rounded-lg md:border">
        <div className="container-page flex items-center justify-between gap-3 py-3 md:px-5">
          <p className="font-semibold" aria-live="polite">{t("selectedCount", { count: known.length })}</p>
          <Link href="/register" className="btn btn-primary">
            {t("continue")} <ArrowRight aria-hidden className="h-5 w-5" />
          </Link>
        </div>
      </div>
    </>
  );
}
