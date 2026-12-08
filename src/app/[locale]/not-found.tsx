import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations("notFound");
  const n = await getTranslations("nav");
  return (
    <div className="container-page py-16 max-w-2xl">
      <p className="font-serif text-6xl text-forest">404</p>
      <h1 className="mt-2 text-h2">{t("title")}</h1>
      <p className="mt-3">{t("text")}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/courses" className="btn btn-primary">{n("courses")}</Link>
        <Link href="/" className="btn btn-secondary">{t("home")}</Link>
      </div>
    </div>
  );
}
