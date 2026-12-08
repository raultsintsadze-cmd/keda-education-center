import { getTranslations, setRequestLocale } from "next-intl/server";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { tr } from "@/lib/i18n-text";
import { formatDate } from "@/lib/time";
import { alternates } from "@/lib/seo";

export const revalidate = 120;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "news" });
  return { title: t("title"), alternates: alternates(locale, "/news") };
}

export default async function NewsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("news");
  const posts = await db.newsPost.findMany({ where: { published: true }, orderBy: { publishedAt: "desc" }, take: 50 });
  return (
    <div className="container-page py-8 md:py-12">
      <h1 className="text-display">{t("title")}</h1>
      {posts.length === 0 ? (
        <p className="mt-6">{t("empty")}</p>
      ) : (
        <ul className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => (
            <li key={p.id} className="rounded-lg border border-line bg-white overflow-hidden">
              {p.coverUrl && <Image src={p.coverUrl} alt="" width={640} height={400} className="aspect-[16/10] w-full object-cover" />}
              <div className="p-5">
                <p className="text-sm text-muted">{formatDate(p.publishedAt, locale)}</p>
                <h2 className="mt-1 text-h3">
                  <Link href={`/news/${p.slug}`} className="no-underline hover:underline">{tr(p.title, locale)}</Link>
                </h2>
                {tr(p.excerpt, locale) && <p className="mt-2">{tr(p.excerpt, locale)}</p>}
                {p.eventDate && <p className="mt-2 text-sm font-semibold">{t("eventDate")}: {formatDate(p.eventDate, locale)}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
