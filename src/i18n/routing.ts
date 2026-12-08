import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["ka", "en", "de"],
  defaultLocale: "ka",
  localePrefix: "always",
  localeDetection: true,
});
