import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/seo";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const staticPaths = ["", "/courses", "/register", "/about", "/programs", "/achievements", "/news", "/documents", "/contact", "/privacy", "/community/learn", "/community/teach"];
  const [courses, posts] = await Promise.all([
    db.course.findMany({ where: { published: true }, select: { slug: true, updatedAt: true } }).catch(() => []),
    db.newsPost.findMany({ where: { published: true }, select: { slug: true, publishedAt: true } }).catch(() => []),
  ]);
  const entry = (path: string, lastModified?: Date): MetadataRoute.Sitemap[number] => ({
    url: `${base}/ka${path}`,
    lastModified,
    alternates: { languages: { ka: `${base}/ka${path}`, en: `${base}/en${path}`, de: `${base}/de${path}` } },
  });
  return [
    ...staticPaths.map((p) => entry(p)),
    ...courses.map((c) => entry(`/courses/${c.slug}`, c.updatedAt)),
    ...posts.map((p) => entry(`/news/${p.slug}`, p.publishedAt)),
  ];
}
