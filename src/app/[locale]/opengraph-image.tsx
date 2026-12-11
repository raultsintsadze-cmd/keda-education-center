import { ImageResponse } from "next/og";
import ka from "../../../messages/ka.json";
import en from "../../../messages/en.json";
import de from "../../../messages/de.json";

const ogAlt: Record<string, string> = { ka: ka.home.ogAlt, en: en.home.ogAlt, de: de.home.ogAlt };

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** One image per locale, with the alt text in the page language. */
export async function generateImageMetadata({ params }: { params: { locale: string } | Promise<{ locale: string }> }) {
  const { locale } = await params;
  return [{ id: "og", alt: ogAlt[locale] ?? ogAlt.ka, size, contentType }];
}

const names: Record<string, [string, string]> = {
  ka: ["Keda Community Education Center", "Non-formal education in Keda, Adjara"],
  en: ["Keda Community Education Center", "Non-formal education in Keda, Adjara"],
  de: ["Gemeinschaftliches Bildungszentrum Keda", "Non-formale Bildung in Keda, Adscharien"],
};

// Latin text only: the OG renderer has no bundled Georgian font.
export default async function OG({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const [title, sub] = names[locale] ?? names.ka;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#FAF8F2", padding: 72, borderLeft: "24px solid #155849" }}>
        <div style={{ display: "flex", width: 140, height: 12, background: "#E8B968", borderRadius: 6 }} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 72, fontWeight: 700, color: "#172622", lineHeight: 1.1 }}>{title}</div>
          <div style={{ fontSize: 36, color: "#155849", marginTop: 24 }}>{sub}</div>
        </div>
        <div style={{ fontSize: 28, color: "#4A5A55" }}>kedacec.edu.ge</div>
      </div>
    ),
    size,
  );
}
