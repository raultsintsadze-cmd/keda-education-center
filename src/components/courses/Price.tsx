"use client";

import { useTranslations } from "next-intl";
import type { CourseDTO } from "@/lib/dto";

/** "უფასო", "105 ₾ / თვე" or "65–125 ₾ / თვე". Paid courses with no known fee fall back to the paid label. */
export function usePriceText() {
  const c = useTranslations("common");
  const t = useTranslations("courses");
  return (course: Pick<CourseDTO, "type" | "price">) => {
    if (course.type === "FREE") return c("free");
    const p = course.price;
    if (!p) return t("filterPaid");
    return p.min === p.max ? c("perMonth", { price: p.min }) : c("priceRange", { min: p.min, max: p.max });
  };
}
