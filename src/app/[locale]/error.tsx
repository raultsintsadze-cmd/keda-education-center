"use client";

import { useTranslations } from "next-intl";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("error");
  return (
    <div className="container-page py-16 max-w-2xl" role="alert">
      <h1 className="text-h2">{t("title")}</h1>
      <p className="mt-3">{t("text")}</p>
      <p className="mt-2"><a href="tel:+995599279562" className="link">+995 599 27 95 62</a></p>
      <button type="button" className="btn btn-primary mt-6" onClick={reset}>{t("retry")}</button>
    </div>
  );
}
