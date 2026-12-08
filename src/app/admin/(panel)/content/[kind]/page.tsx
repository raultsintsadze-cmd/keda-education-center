import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { tr } from "@/lib/i18n-text";
import { findKind } from "@/lib/content-config";
import { Flash } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type FindMany = { findMany: (a: any) => Promise<Record<string, unknown>[]> };

export default async function ContentList({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: Promise<{ ok?: string }> }) {
  await requireUser();
  const { kind: key } = await params;
  const sp = await searchParams;
  const kind = findKind(key);
  if (!kind) notFound();
  const items = await (db as unknown as Record<string, FindMany>)[kind.model].findMany({ orderBy: kind.orderBy });
  return (
    <div className="max-w-4xl">
      <p className="mb-2"><Link href="/admin/content" className="link">← კონტენტი</Link></p>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-3xl font-semibold">{kind.label}</h1>
        <Link href={`/admin/content/${kind.key}/new`} className="btn btn-primary">დამატება</Link>
      </div>
      <Flash ok={sp.ok === "deleted" ? "წაიშალა." : sp.ok ? "შენახულია." : undefined} />
      <ul className="divide-y divide-line rounded-lg border border-line bg-white">
        {items.map((it) => {
          const t = it[kind.titleField];
          const title = typeof t === "number" ? String(t) : tr(t, "ka");
          const hidden = it.published === false || it.active === false;
          return (
            <li key={it.id as string} className="flex items-center justify-between gap-2 p-3">
              <Link href={`/admin/content/${kind.key}/${it.id}`} className="link">{title || "(უსათაურო)"}</Link>
              {hidden && <span className="badge badge-neutral">დამალული</span>}
            </li>
          );
        })}
        {items.length === 0 && <li className="p-3 text-muted">ჩანაწერები არ არის.</li>}
      </ul>
    </div>
  );
}
