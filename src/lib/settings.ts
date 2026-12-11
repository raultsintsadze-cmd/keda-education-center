import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "./db";
import type { I18nText } from "./i18n-text";

/** All DB-backed settings with defaults. Edited in /admin/settings and /admin/mado. */
export interface SiteSettings {
  orgName: I18nText;
  legalForm: string;
  address: I18nText;
  phone: string;
  email: string;
  whatsapp: string;
  idCode: string;
  facebook: string;
  instagram: string;
  youtube: string;
  mapLat: number | null;
  mapLng: number | null;
  openingHours: I18nText;
  notifyEmails: string;
  mission: I18nText;
  vision: I18nText;
  values: I18nText;
  history: I18nText;
  heroTitle: I18nText;
  heroSubtitle: I18nText;
  /** CourseMedia id shown as the home page hero photo; "" = the illustration. */
  heroMediaId: string;
  retentionYears: number;
  reportSuppressionThreshold: number;
  madoEnabled: boolean;
  madoGreeting: I18nText;
  madoQuickQuestions: I18nText[];
  madoRetentionDays: number;
  madoMonthlyTokenBudget: number;
}

export const defaultSettings: SiteSettings = {
  orgName: {
    ka: "ქედის სათემო განათლების ცენტრი",
    en: "Keda Community Education Center",
    de: "Gemeinschaftliches Bildungszentrum Keda",
  },
  legalForm: "ა(ა)იპ",
  address: {
    ka: "ქედის მუნიციპალიტეტი, სოფელი აგარა, ბათუმი–ახალციხის გზატკეცილი",
    en: "Agara village, Keda Municipality, Batumi–Akhaltsikhe highway, Adjara, Georgia",
    de: "Dorf Agara, Gemeinde Keda, an der Fernstraße Batumi–Achalziche, Adscharien, Georgien",
  },
  phone: "+995599279562",
  email: "aec.keda@gmail.com",
  whatsapp: "",
  idCode: "446759026",
  facebook: "",
  instagram: "",
  youtube: "",
  mapLat: null,
  mapLng: null,
  openingHours: {},
  notifyEmails: "aec.keda@gmail.com",
  mission: {},
  vision: {},
  values: {},
  history: {},
  heroTitle: { ka: "რა გინდა ისწავლო ქედაში?", en: "What would you like to learn in Keda?", de: "Was möchtest du in Keda lernen?" },
  heroSubtitle: {
    ka: "იპოვე პრაქტიკული კურსი, შეუერთდი შეხვედრას ან შემოგვთავაზე თემა შენი სოფლისთვის.",
    en: "Find a practical course, join a gathering or suggest a topic for your village.",
    de: "Finde einen praxisnahen Kurs, komm zu einem Treffen oder schlage ein Thema für dein Dorf vor.",
  },
  heroMediaId: "",
  retentionYears: 3,
  reportSuppressionThreshold: 5,
  madoEnabled: true,
  madoGreeting: {
    ka: "გამარჯობა, მე ვარ მადო — ქედის სათემო განათლების ცენტრის ასისტენტი. რით დაგეხმარო?",
    en: "Hello, I'm Mado — the assistant of Keda Community Education Center. How can I help?",
    de: "Hallo, ich bin Mado – die Assistentin des Gemeinschaftlichen Bildungszentrums Keda. Wie kann ich helfen?",
  },
  madoQuickQuestions: [
    { ka: "რა კურსებია ახლა ღია?", en: "Which courses are open now?", de: "Welche Kurse sind gerade offen?" },
    { ka: "როდის იწყება რეგისტრაცია?", en: "When does registration start?", de: "Wann beginnt die Anmeldung?" },
    { ka: "რა ღირს ინგლისური?", en: "How much is English?", de: "Was kostet Englisch?" },
  ],
  madoRetentionDays: 90,
  madoMonthlyTokenBudget: 2_000_000,
};

async function loadSettings(): Promise<SiteSettings> {
  const rows = await db.setting.findMany();
  const out: Record<string, unknown> = { ...defaultSettings };
  for (const r of rows) if (r.key in defaultSettings) out[r.key] = r.value;
  return out as unknown as SiteSettings;
}

export const getSettings = unstable_cache(loadSettings, ["site-settings"], { tags: ["settings"], revalidate: 300 });

/** Uncached read (admin pages, server-side checks). */
export const getSettingsFresh = loadSettings;
