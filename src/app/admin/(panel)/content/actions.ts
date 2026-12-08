"use server";

import { redirect } from "next/navigation";
import { revalidatePath, revalidateTag } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { audit } from "@/lib/audit";
import { bool, i18n, int, slugify, str } from "@/lib/admin-form";
import { fromTbilisiInput } from "@/lib/time";
import { uploadFromForm } from "@/lib/upload";
import { findKind } from "@/lib/content-config";

// The generic editor works across several models with the same CRUD shape.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyDelegate = { create: (a: any) => Promise<{ id: string }>; update: (a: any) => Promise<{ id: string }>; delete: (a: any) => Promise<unknown> };
const delegate = (model: string) => (db as unknown as Record<string, AnyDelegate>)[model];

function backTo(kind: string) {
  return kind === "mado-faq" ? "/admin/mado" : `/admin/content/${kind}`;
}

export async function saveContent(fd: FormData) {
  const user = await requireUser();
  const kind = findKind(str(fd, "kind") ?? "");
  if (!kind) redirect("/admin/content");
  const id = str(fd, "id");
  const editUrl = `/admin/content/${kind!.key}/${id ?? "new"}`;
  const data: Record<string, unknown> = {};
  try {
    for (const f of kind!.fields) {
      switch (f.type) {
        case "i18n":
        case "i18nText": {
          const v = i18n(fd, f.name);
          if (f.required && !v?.ka) throw new Error(`„${f.label}“ ქართულად სავალდებულოა.`);
          data[f.name] = v ?? (f.required ? undefined : null);
          break;
        }
        case "text":
          data[f.name] = str(fd, f.name);
          break;
        case "select":
          data[f.name] = str(fd, f.name);
          break;
        case "slug": {
          const titleKa = (i18n(fd, kind!.titleField)?.ka ?? "") as string;
          data[f.name] = slugify(str(fd, f.name) ?? titleKa) || `item-${Date.now().toString(36)}`;
          break;
        }
        case "int": {
          const v = int(fd, f.name);
          if (f.required && v == null) throw new Error(`„${f.label}“ სავალდებულოა.`);
          data[f.name] = v ?? (f.name === "sortOrder" ? 0 : null);
          break;
        }
        case "bool":
          data[f.name] = bool(fd, f.name);
          break;
        case "date":
        case "datetime": {
          const v = fromTbilisiInput(str(fd, f.name));
          if (v) data[f.name] = v;
          else if (f.name !== "publishedAt") data[f.name] = null;
          break;
        }
        case "image":
        case "file": {
          const url = await uploadFromForm(fd, f.name, kind!.key, f.type === "image" ? "image" : "document");
          if (url) data[f.name] = url;
          else if (bool(fd, `${f.name}.remove`)) data[f.name] = null;
          else if (f.required && !id) throw new Error(`„${f.label}“ სავალდებულოა.`);
          break;
        }
      }
    }
  } catch (e) {
    redirect(`${editUrl}?error=${encodeURIComponent((e as Error).message)}`);
  }
  const d = delegate(kind!.model);
  let saved: { id: string };
  try {
    saved = id ? await d.update({ where: { id }, data }) : await d.create({ data });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") redirect(`${editUrl}?error=${encodeURIComponent("ასეთი ჩანაწერი (slug/წელი) უკვე არსებობს.")}`);
    throw e;
  }
  await audit({ userId: user.id, action: `content.${id ? "update" : "create"}`, entity: kind!.model, entityId: saved!.id });
  for (const p of kind!.publicPaths) revalidatePath(p, "page");
  revalidatePath("/[locale]", "layout");
  revalidateTag("content", "max");
  redirect(`${backTo(kind!.key)}?ok=1`);
}

export async function deleteContent(fd: FormData) {
  const user = await requireUser();
  const kind = findKind(str(fd, "kind") ?? "");
  const id = str(fd, "id");
  if (!kind || !id) redirect("/admin/content");
  await delegate(kind!.model).delete({ where: { id } });
  await audit({ userId: user.id, action: "content.delete", entity: kind!.model, entityId: id });
  revalidatePath("/[locale]", "layout");
  redirect(`${backTo(kind!.key)}?ok=deleted`);
}
