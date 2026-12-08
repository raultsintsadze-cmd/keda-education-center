import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath, revalidateTag } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { audit } from "@/lib/audit";
import { bool, i18n, int } from "@/lib/admin-form";
import { tr, type I18nText } from "@/lib/i18n-text";
import { getSettingsFresh } from "@/lib/settings";
import { madoConfigured } from "@/lib/mado/config";
import { currentMonth, purgeMadoLogs } from "@/lib/mado/usage";
import { fmtAdmin } from "@/lib/admin-labels";
import { Flash, I18nField, SubmitButton } from "@/components/admin/ui";
import type { Prisma } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";
const QQ = 5;

async function saveMado(fd: FormData) {
  "use server";
  const user = await requireUser();
  const quick: I18nText[] = [];
  for (let i = 0; i < QQ; i++) {
    const q = i18n(fd, `qq${i}`);
    if (q?.ka) quick.push(q);
  }
  const values: Record<string, Prisma.InputJsonValue> = {
    madoEnabled: bool(fd, "madoEnabled"),
    madoGreeting: i18n(fd, "madoGreeting") ?? {},
    madoQuickQuestions: quick as Prisma.InputJsonValue,
    madoRetentionDays: Math.min(3650, Math.max(1, int(fd, "madoRetentionDays") ?? 90)),
    madoMonthlyTokenBudget: Math.max(0, int(fd, "madoMonthlyTokenBudget") ?? 2_000_000),
  };
  await db.$transaction(
    Object.entries(values).map(([key, value]) => db.setting.upsert({ where: { key }, create: { key, value }, update: { value } })),
  );
  await audit({ userId: user.id, action: "mado.settings", entity: "Setting", details: { enabled: values.madoEnabled as boolean } });
  revalidateTag("settings", "max");
  revalidatePath("/[locale]", "layout");
  redirect("/admin/mado?ok=1");
}

async function purgeNow() {
  "use server";
  const user = await requireUser();
  const s = await getSettingsFresh();
  const n = await purgeMadoLogs(s.madoRetentionDays);
  await audit({ userId: user.id, action: "mado.purge", entity: "MadoLog", details: { deleted: n } });
  redirect(`/admin/mado?purged=${n}`);
}

export default async function MadoAdmin({ searchParams }: { searchParams: Promise<{ ok?: string; purged?: string; flagged?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const s = await getSettingsFresh();
  const [faq, logs, usage] = await Promise.all([
    db.madoKnowledge.findMany({ orderBy: { sortOrder: "asc" } }),
    db.madoLog.findMany({ where: sp.flagged ? { flagged: { not: null } } : {}, orderBy: { createdAt: "desc" }, take: 100 }),
    db.madoUsage.findUnique({ where: { month: currentMonth() } }),
  ]);
  const used = (usage?.inputTokens ?? 0) + (usage?.outputTokens ?? 0);
  const quick = [...(s.madoQuickQuestions ?? [])];

  return (
    <div className="max-w-4xl space-y-10">
      <div>
        <h1 className="mb-2 font-serif text-3xl font-semibold">მადო — ჩატ-ასისტენტი</h1>
        {!madoConfigured() && (
          <p role="alert" className="mb-4 rounded-md border-l-4 border-ochre bg-ochre-tint p-3">
            AI გასაღები (ANTHROPIC_API_KEY ან AI_GATEWAY_API_KEY) არ არის დაყენებული — მადოს ღილაკი საიტზე არ ჩანს.
          </p>
        )}
        <Flash ok={sp.ok ? "შენახულია." : sp.purged ? `წაიშალა ${sp.purged} ძველი ჩანაწერი.` : undefined} />
        <p className="text-sm text-muted tabular-nums">
          ამ თვის მოხმარება: {used.toLocaleString("ka-GE")} / {s.madoMonthlyTokenBudget.toLocaleString("ka-GE")} ტოკენი
          {used >= s.madoMonthlyTokenBudget && " — ლიმიტი ამოწურულია, მადო აჩვენებს ტელეფონის ნომერს."}
        </p>
      </div>

      <form action={saveMado} className="space-y-4">
        <label className="flex min-h-11 items-center gap-2 font-semibold">
          <input type="checkbox" name="madoEnabled" defaultChecked={s.madoEnabled} className="size-5" /> მადო ჩართულია საიტზე
        </label>
        <I18nField name="madoGreeting" label="მისალმება" value={s.madoGreeting} multiline rows={2} required />
        <fieldset className="space-y-3">
          <legend className="mb-1 font-semibold">სწრაფი კითხვები (ღილაკები ჩატის დასაწყისში)</legend>
          {Array.from({ length: QQ }, (_, i) => (
            <I18nField key={i} name={`qq${i}`} label={`კითხვა ${i + 1}`} value={quick[i]} />
          ))}
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="madoRetentionDays" className="field-label">ჩატის ჩანაწერების შენახვა (დღე)</label>
            <input id="madoRetentionDays" name="madoRetentionDays" type="number" min={1} className="input" defaultValue={s.madoRetentionDays} />
          </div>
          <div>
            <label htmlFor="madoMonthlyTokenBudget" className="field-label">თვიური ლიმიტი (ტოკენი)</label>
            <input id="madoMonthlyTokenBudget" name="madoMonthlyTokenBudget" type="number" min={0} className="input" defaultValue={s.madoMonthlyTokenBudget} />
          </div>
        </div>
        <SubmitButton>შენახვა</SubmitButton>
      </form>

      <section aria-labelledby="faq">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="faq" className="font-serif text-2xl font-semibold">ხშირი კითხვები (მადოს ცოდნა)</h2>
          <Link href="/admin/content/mado-faq/new" className="btn btn-primary">დამატება</Link>
        </div>
        <p className="mb-2 text-sm text-muted">მადო პასუხობს მხოლოდ ამ კითხვებით, კურსების/ჯგუფების მონაცემებით, სიახლეებით და კონტაქტებით.</p>
        <ul className="divide-y divide-line rounded-lg border border-line bg-white">
          {faq.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-2 p-3">
              <Link href={`/admin/content/mado-faq/${f.id}`} className="link">{tr(f.question, "ka")}</Link>
              {!f.active && <span className="badge badge-neutral">გამორთული</span>}
            </li>
          ))}
          {faq.length === 0 && <li className="p-3 text-muted">კითხვები არ არის.</li>}
        </ul>
      </section>

      <section aria-labelledby="logs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="logs" className="font-serif text-2xl font-semibold">საუბრების ჟურნალი</h2>
          <div className="flex gap-2">
            <Link href={sp.flagged ? "/admin/mado" : "/admin/mado?flagged=1"} className="btn btn-ghost">{sp.flagged ? "ყველა" : "მხოლოდ მონიშნული"}</Link>
            <form action={purgeNow}>
              <SubmitButton className="btn btn-secondary" confirm={`წაიშალოს ${s.madoRetentionDays} დღეზე ძველი ჩანაწერები?`}>ძველის წაშლა</SubmitButton>
            </form>
          </div>
        </div>
        <p className="mb-2 text-sm text-muted">პირადი მონაცემები ავტომატურად ჩანაცვლებულია [REDACTED]-ით. ჩანაწერები ავტომატურად იშლება {s.madoRetentionDays} დღის შემდეგ.</p>
        <ul className="space-y-2">
          {logs.map((l) => (
            <li key={l.id} className="rounded-lg border border-line bg-white p-3 text-sm">
              <p className="text-muted">
                {fmtAdmin(l.createdAt)} · {l.locale} · სესია {l.sessionId.slice(0, 8)} · {l.inputTokens + l.outputTokens} ტოკენი
                {l.flagged && <span className="badge badge-ochre ml-2">{l.flagged === "PII" ? "პირადი მონაცემი" : l.flagged}</span>}
              </p>
              <p className="mt-1"><strong>კითხვა:</strong> {l.userText}</p>
              {l.assistantText && <p className="mt-1 whitespace-pre-line"><strong>მადო:</strong> {l.assistantText}</p>}
            </li>
          ))}
          {logs.length === 0 && <li className="text-muted">ჩანაწერები არ არის.</li>}
        </ul>
      </section>
    </div>
  );
}
