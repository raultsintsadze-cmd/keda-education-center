import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { fontVars } from "../fonts";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { MadoMount } from "@/components/mado/MadoMount";
import { getSettings } from "@/lib/settings";
import { tr } from "@/lib/i18n-text";
import { siteUrl } from "@/lib/seo";
import "../globals.css";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: t("siteName"), template: `%s · ${t("siteName")}` },
    description: t("description"),
    openGraph: { siteName: t("siteName"), locale, type: "website" },
    alternates: {
      canonical: `/${locale}`,
      languages: { ka: "/ka", en: "/en", de: "/de", "x-default": "/ka" },
    },
  };
}

export const viewport: Viewport = { themeColor: "#155849", width: "device-width", initialScale: 1 };

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "meta" });
  const settings = await getSettings();

  return (
    <html lang={locale} className={fontVars}>
      <body className="min-h-dvh flex flex-col">
        <NextIntlClientProvider>
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 btn btn-primary">
            {t("skip")}
          </a>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "EducationalOrganization",
                name: tr(settings.orgName, locale),
                alternateName: [tr(settings.orgName, "ka"), tr(settings.orgName, "en"), tr(settings.orgName, "de")],
                url: siteUrl(),
                telephone: settings.phone,
                email: settings.email,
                identifier: settings.idCode,
                address: { "@type": "PostalAddress", addressLocality: "Agara, Keda Municipality", addressRegion: "Adjara", addressCountry: "GE" },
                memberOf: { "@type": "Organization", name: "Georgian Adult Education Network (GAEN)" },
              }).replace(/</g, "\\u003c"),
            }}
          />
          <Header orgName={tr(settings.orgName, locale)} phone={settings.phone} />
          <main id="main" className="flex-1">
            {children}
          </main>
          <Footer locale={locale} settings={settings} />
          <MadoMount locale={locale} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
