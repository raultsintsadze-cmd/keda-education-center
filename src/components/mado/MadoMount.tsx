import { getTranslations } from "next-intl/server";
import { madoConfigured } from "@/lib/mado/config";
import { getSettings } from "@/lib/settings";
import { tr } from "@/lib/i18n-text";
import { formatPhone } from "@/lib/phone";
import { MadoWidget } from "./MadoWidget";

/** Server wrapper: Mado is rendered only when an AI key is configured and staff have it switched on. */
export async function MadoMount({ locale }: { locale: string }) {
  if (!madoConfigured()) return null;
  const settings = await getSettings();
  if (!settings.madoEnabled) return null;
  const t = await getTranslations({ locale, namespace: "mado" });
  const keys = ["label", "open", "title", "subtitle", "placeholder", "send", "close", "privacy", "thinking", "error", "limit", "tooLong", "piiWarning", "reset"] as const;
  // Keep {phone}/{max} placeholders for the client to fill.
  const text = Object.fromEntries(keys.map((k) => [k, t.raw(k) as string])) as Record<(typeof keys)[number], string>;
  return (
    <MadoWidget
      locale={locale}
      greeting={tr(settings.madoGreeting, locale)}
      quickQuestions={(settings.madoQuickQuestions ?? []).map((q) => tr(q, locale)).filter(Boolean)}
      phone={formatPhone(settings.phone)}
      text={text}
    />
  );
}
