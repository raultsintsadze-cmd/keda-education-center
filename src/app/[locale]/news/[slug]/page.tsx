import { notFound } from "next/navigation";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { tr } from "@/lib/i18n-text";
import { formatDate } from "@/lib/time";
import { alternates } from "@/lib/seo";

export const revalidate = 120;

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const p = await db.newsPost.findFirst({ where: { slug, published: true } });
  if (!p) return {};
  return { title: tr(p.title, locale), description: tr(p.excerpt, locale), alternates: alternates(locale, `/news/${slug}`) };
}

export default async function NewsPost({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("news");
  const p = await db.newsPost.findFirst({ where: { slug, published: true } });
  if (!p) notFound();
  return (
    <article className="container-page py-8 md:py-12 max-w-3xl">
      <Link href="/news" className="link text-sm">← {t("title")}</Link>
      <p className="mt-4 text-sm text-muted">{formatDate(p.publishedAt, locale)}</p>
      <h1 className="mt-1 text-display">{tr(p.title, locale)}</h1>
      {p.eventDate && (
        <p className="mt-3 rounded-md bg-forest-tint p-3">
          <strong>{t("eventDate")}:</strong> {formatDate(p.eventDate, locale)}
          {tr(p.eventLocation, locale) ? <> · <strong>{t("location")}:</strong> {tr(p.eventLocation, locale)}</> : null}
        </p>
      )}
      {p.coverUrl && <Image src={p.coverUrl} alt="" width={1200} height={750} className="mt-6 w-full rounded-lg" />}
      <div className="mt-6 prose-k whitespace-pre-line">{tr(p.body, locale)}</div>
    </article>
  );
}
