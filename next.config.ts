import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { assertNotProductionDb } from "./src/lib/prod-guard";

// next dev / next build / next start on a developer machine must not use the production database.
assertNotProductionDb("next");

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const isDev = process.env.NODE_ENV !== "production";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://challenges.cloudflare.com https://va.vercel-scripts.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.public.blob.vercel-storage.com https://*.tile.openstreetmap.org",
  "font-src 'self' data:",
  "connect-src 'self' https://challenges.cloudflare.com https://*.public.blob.vercel-storage.com https://vercel.com https://va.vercel-scripts.com",
  "frame-src https://challenges.cloudflare.com https://www.openstreetmap.org",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    // Course photos are stored as 1600px WebP in Blob; the optimizer serves AVIF/WebP at the right width.
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
  },
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
  /**
   * Old course slugs → current slug, 301. Read from the database at build time (migrations run first in
   * vercel-build). Slugs renamed after a deploy are still redirected at runtime by the course page.
   */
  async redirects() {
    if (!process.env.DATABASE_URL) return [];
    try {
      const { Client } = await import("pg");
      const client = new Client({ connectionString: process.env.DATABASE_URL });
      await client.connect();
      try {
        const { rows } = await client.query<{ slug: string; previousSlugs: string[] }>(
          `SELECT slug, "previousSlugs" FROM "Course" WHERE cardinality("previousSlugs") > 0`,
        );
        return rows.flatMap((r) =>
          r.previousSlugs.map((old) => ({
            source: `/:locale(ka|en|de)/courses/${encodeURIComponent(old)}`,
            destination: `/:locale/courses/${encodeURIComponent(r.slug)}`,
            statusCode: 301 as const,
          })),
        );
      } finally {
        await client.end();
      }
    } catch {
      return [];
    }
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
};

export default withNextIntl(nextConfig);
