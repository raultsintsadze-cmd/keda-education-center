import { redirect } from "next/navigation";
import { revalidatePath, revalidateTag } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { audit } from "@/lib/audit";
import { i18n, int, str } from "@/lib/admin-form";
import { getSettingsFresh, type SiteSettings } from "@/lib/settings";
import { normalizePhone } from "@/lib/phone";
import { Flash, I18nField, SubmitButton } from "@/components/admin/ui";
import type { Prisma } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

const I18N_KEYS = ["orgName", "address", "openingHours", "heroTitle", "heroSubtitle", "mission", "vision", "values", "history"] as const;

async function save(fd: FormData) {
  "use server";
  const user = await requireUser("ADMIN");
  const phone = str(fd, "phone");
  const normalized = phone ? normalizePhone(phone) : null;
  if (phone && !normalized) redirect(`/admin/settings?error=${encodeURIComponent("ტელეფონის ფორმატი არასწორია.")}`);
  const lat = str(fd, "mapLat");
  const lng = str(fd, "mapLng");
  const values: Partial<SiteSettings> = {
    legalForm: str(fd, "legalForm") ?? "",
    phone: normalized ?? "",
    email: str(fd, "email") ?? "",
    whatsapp: str(fd, "whatsapp") ?? "",
    idCode: str(fd, "idCode") ?? "",
    facebook: str(fd, "facebook") ?? "",
    instagram: str(fd, "instagram") ?? "",
    youtube: str(fd, "youtube") ?? "",
    notifyEmails: str(fd, "notifyEmails") ?? "",
    mapLat: lat ? Number(lat) : null,
    mapLng: lng ? Number(lng) : null,
    retentionYears: int(fd, "retentionYears") ?? 3,
    reportSuppressionThreshold: Math.max(2, int(fd, "reportSuppressionThreshold") ?? 5),
  };
  for (const k of I18N_KEYS) (values as Record<string, unknown>)[k] = i18n(fd, k) ?? {};
  await db.$transaction(
    Object.entries(values).map(([key, value]) =>
      db.setting.upsert({ where: { key }, create: { key, value: value as Prisma.InputJsonValue }, update: { value: value as Prisma.InputJsonValue } }),
    ),
  );
  await audit({ userId: user.id, action: "settings.update", entity: "Setting" });
  revalidateTag("settings", "max");
  revalidatePath("/[locale]", "layout");
  redirect("/admin/settings?ok=1");
}

export default async function Settings({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireUser("ADMIN");
  const sp = await searchParams;
  const s = await getSettingsFresh();
  const text = (name: keyof SiteSettings, label: string, type = "text", hint?: string) => (
    <div>
      <label htmlFor={name} className="field-label">{label}</label>
      <input id={name} name={name} type={type} className="input" defaultValue={(s[name] as string | number | null) ?? ""} step={type === "number" ? "any" : undefined} />
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
  return (
    <div className="max-w-4xl">
      <h1 className="mb-4 font-serif text-3xl font-semibold">პარამეტრები</h1>
      <Flash ok={sp.ok ? "შენახულია. საიტი განახლდა." : undefined} error={sp.error} />
      <form action={save} className="space-y-6">
        <section className="space-y-4">
          <h2 className="font-serif text-xl font-semibold">ორგანიზაცია და კონტაქტი</h2>
          <I18nField name="orgName" label="ორგანიზაციის სახელი" value={s.orgName} required />
          <I18nField name="address" label="მისამართი" value={s.address} />
          <I18nField name="openingHours" label="სამუშაო საათები" value={s.openingHours} />
          <div className="grid gap-4 sm:grid-cols-2">
            {text("legalForm", "სამართლებრივი ფორმა")}
            {text("idCode", "საიდენტიფიკაციო კოდი")}
            {text("phone", "ტელეფონი")}
            {text("email", "ელფოსტა", "email")}
            {text("whatsapp", "WhatsApp ნომერი")}
            {text("notifyEmails", "ახალი განაცხადის შეტყობინება (ელფოსტები, მძიმით)")}
            {text("facebook", "Facebook ბმული", "url")}
            {text("instagram", "Instagram ბმული", "url")}
            {text("youtube", "YouTube ბმული", "url")}
            {text("mapLat", "რუკა: განედი (lat)", "number", "მაგ. 41.6")}
            {text("mapLng", "რუკა: გრძედი (lng)", "number")}
          </div>
        </section>
        <section className="space-y-4">
          <h2 className="font-serif text-xl font-semibold">მთავარი გვერდი და „ჩვენ შესახებ“</h2>
          <I18nField name="heroTitle" label="მთავარი სათაური" value={s.heroTitle} />
          <I18nField name="heroSubtitle" label="ქვესათაური" value={s.heroSubtitle} multiline rows={2} />
          <I18nField name="mission" label="მისია" value={s.mission} multiline />
          <I18nField name="vision" label="ხედვა" value={s.vision} multiline />
          <I18nField name="values" label="ღირებულებები" value={s.values} multiline />
          <I18nField name="history" label="ისტორია" value={s.history} multiline rows={6} />
        </section>
        <section className="space-y-4">
          <h2 className="font-serif text-xl font-semibold">მონაცემები</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {text("retentionYears", "განაცხადების შენახვის ვადა (წელი)", "number")}
            {text("reportSuppressionThreshold", "ანონიმური ანგარიშის ზღვარი (მცირე რიცხვების დამალვა)", "number")}
          </div>
        </section>
        <SubmitButton>შენახვა</SubmitButton>
      </form>
    </div>
  );
}
