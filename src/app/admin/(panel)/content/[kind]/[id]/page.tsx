import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { toTbilisiInput } from "@/lib/time";
import { findKind } from "@/lib/content-config";
import { Flash, I18nField, SubmitButton } from "@/components/admin/ui";
import { deleteContent, saveContent } from "../../actions";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type FindUnique = { findUnique: (a: any) => Promise<Record<string, unknown> | null> };
type I18n = { ka?: string; en?: string; de?: string };

export default async function ContentEditor({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string; id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireUser();
  const { kind: key, id } = await params;
  const sp = await searchParams;
  const kind = findKind(key);
  if (!kind) notFound();
  const isNew = id === "new";
  const item = isNew ? null : await (db as unknown as Record<string, FindUnique>)[kind.model].findUnique({ where: { id } });
  if (!isNew && !item) notFound();
  const back = kind.key === "mado-faq" ? "/admin/mado" : `/admin/content/${kind.key}`;

  return (
    <div className="max-w-3xl">
      <p className="mb-2"><Link href={back} className="link">← {kind.label}</Link></p>
      <h1 className="mb-4 font-serif text-3xl font-semibold">{isNew ? "ახალი ჩანაწერი" : "რედაქტირება"}</h1>
      <Flash error={sp.error} />
      <form action={saveContent} className="space-y-4">
        <input type="hidden" name="kind" value={kind.key} />
        {!isNew && <input type="hidden" name="id" value={id} />}
        {kind.fields.map((f) => {
          const v = item?.[f.name];
          switch (f.type) {
            case "i18n":
            case "i18nText":
              return <I18nField key={f.name} name={f.name} label={f.label} value={v as I18n | undefined} multiline={f.type === "i18nText"} rows={f.name === "body" ? 10 : 4} required={f.required} />;
            case "bool":
              return (
                <label key={f.name} className="flex min-h-11 items-center gap-2">
                  <input type="checkbox" name={f.name} defaultChecked={isNew ? true : Boolean(v)} className="size-5" /> {f.label}
                </label>
              );
            case "select":
              return (
                <div key={f.name}>
                  <label htmlFor={f.name} className="field-label">{f.label}</label>
                  <select id={f.name} name={f.name} className="input" defaultValue={(v as string) ?? f.options?.[0]?.value} required={f.required}>
                    {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
              );
            case "image":
            case "file":
              return (
                <div key={f.name}>
                  <label htmlFor={f.name} className="field-label">{f.label}{f.required && " *"}</label>
                  {typeof v === "string" && v && (
                    <p className="mb-1 text-sm">
                      ამჟამინდელი: <a className="link" href={v} target="_blank" rel="noreferrer">ნახვა</a>
                      {!f.required && (
                        <label className="ml-3 inline-flex items-center gap-1"><input type="checkbox" name={`${f.name}.remove`} className="size-4" /> წაშლა</label>
                      )}
                    </p>
                  )}
                  <input
                    id={f.name}
                    name={f.name}
                    type="file"
                    className="input"
                    accept={f.type === "image" ? "image/jpeg,image/png,image/webp,image/avif" : ".pdf,.doc,.docx,image/*"}
                  />
                </div>
              );
            default: {
              const inputType = f.type === "int" ? "number" : f.type === "date" ? "date" : f.type === "datetime" ? "datetime-local" : "text";
              const dv =
                v instanceof Date ? toTbilisiInput(v, f.type === "datetime") : v == null ? "" : String(v);
              return (
                <div key={f.name}>
                  <label htmlFor={f.name} className="field-label">{f.label}{f.required && " *"}</label>
                  <input id={f.name} name={f.name} type={inputType} className="input" defaultValue={dv} required={f.required} />
                  {f.type === "slug" && <p className="field-hint">ცარიელის შემთხვევაში შეიქმნება სათაურიდან.</p>}
                  {f.hint && <p className="field-hint">{f.hint}</p>}
                </div>
              );
            }
          }
        })}
        <SubmitButton>შენახვა</SubmitButton>
      </form>
      {!isNew && (
        <form action={deleteContent} className="mt-8 border-t border-line pt-4">
          <input type="hidden" name="kind" value={kind.key} />
          <input type="hidden" name="id" value={id} />
          <SubmitButton className="btn btn-ghost text-danger" confirm="ნამდვილად წავშალოთ? ეს ქმედება შეუქცევადია.">წაშლა</SubmitButton>
        </form>
      )}
    </div>
  );
}
