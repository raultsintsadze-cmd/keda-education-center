import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { audit } from "@/lib/audit";
import { bool, str } from "@/lib/admin-form";
import { formatPhone, telHref } from "@/lib/phone";
import { fmtAdmin } from "@/lib/admin-labels";
import { SubmitButton } from "@/components/admin/ui";
import type { Prisma } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

async function updateCommunity(fd: FormData) {
  "use server";
  const user = await requireUser();
  const id = str(fd, "id")!;
  await db.communitySubmission.update({ where: { id }, data: { reviewed: bool(fd, "reviewed"), staffNote: str(fd, "staffNote") } });
  await audit({ userId: user.id, action: "community.review", entity: "CommunitySubmission", entityId: id });
  revalidatePath("/admin/inbox");
}

async function updateContact(fd: FormData) {
  "use server";
  const user = await requireUser();
  const id = str(fd, "id")!;
  await db.contactMessage.update({ where: { id }, data: { reviewed: bool(fd, "reviewed"), note: str(fd, "note") } });
  await audit({ userId: user.id, action: "contact.review", entity: "ContactMessage", entityId: id });
  revalidatePath("/admin/inbox");
}

const tabs = [
  { key: "learn", label: "„რა გინდა ისწავლო?“" },
  { key: "teach", label: "„ერთმანეთს ვასწავლით“" },
  { key: "contact", label: "კონტაქტის ფორმა" },
];

export default async function Inbox({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; village?: string; topic?: string; show?: string }>;
}) {
  await requireUser();
  const sp = await searchParams;
  const tab = sp.tab ?? "learn";
  const showAll = sp.show === "all";

  const communityWhere: Prisma.CommunitySubmissionWhereInput = {
    type: tab === "teach" ? "TEACH_OFFER" : "LEARN_WISH",
    ...(showAll ? {} : { reviewed: false }),
    ...(sp.village ? { village: { contains: sp.village, mode: "insensitive" } } : {}),
    ...(sp.topic ? { topic: { contains: sp.topic, mode: "insensitive" } } : {}),
  };
  const [community, contacts, counts] = await Promise.all([
    tab === "contact" ? [] : db.communitySubmission.findMany({ where: communityWhere, orderBy: { createdAt: "desc" }, take: 200 }),
    tab === "contact" ? db.contactMessage.findMany({ where: showAll ? {} : { reviewed: false }, orderBy: { createdAt: "desc" }, take: 200 }) : [],
    Promise.all([
      db.communitySubmission.count({ where: { type: "LEARN_WISH", reviewed: false } }),
      db.communitySubmission.count({ where: { type: "TEACH_OFFER", reviewed: false } }),
      db.contactMessage.count({ where: { reviewed: false } }),
    ]),
  ]);

  return (
    <div className="max-w-5xl">
      <h1 className="mb-4 font-serif text-3xl font-semibold">შემოსული</h1>
      <nav aria-label="კატეგორიები" className="mb-4 flex flex-wrap gap-2">
        {tabs.map((t, i) => (
          <a key={t.key} href={`/admin/inbox?tab=${t.key}`} aria-current={tab === t.key ? "page" : undefined} className={`btn ${tab === t.key ? "btn-primary" : "btn-ghost"}`}>
            {t.label} ({counts[i]})
          </a>
        ))}
      </nav>

      <form method="get" className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-line bg-white p-3">
        <input type="hidden" name="tab" value={tab} />
        {tab !== "contact" && (
          <>
            <div>
              <label htmlFor="village" className="field-label">სოფელი</label>
              <input id="village" name="village" className="input" defaultValue={sp.village ?? ""} />
            </div>
            <div>
              <label htmlFor="topic" className="field-label">თემა</label>
              <input id="topic" name="topic" className="input" defaultValue={sp.topic ?? ""} />
            </div>
          </>
        )}
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" name="show" value="all" defaultChecked={showAll} className="size-5" /> განხილულების ჩვენებაც
        </label>
        <button type="submit" className="btn btn-primary">ფილტრი</button>
      </form>

      <ul className="space-y-3" data-testid="inbox-list">
        {community.map((c) => (
          <li key={c.id} className="rounded-lg border border-line bg-white p-4">
            <p className="text-sm text-muted">{c.reference} · {fmtAdmin(c.createdAt)} · ენა: {c.locale}</p>
            <p className="font-serif text-lg font-semibold">{c.topic}</p>
            <dl className="text-sm">
              {c.village && <div><dt className="inline font-semibold">სოფელი: </dt><dd className="inline">{c.village}</dd></div>}
              {c.preferredTime && <div><dt className="inline font-semibold">სასურველი დრო: </dt><dd className="inline">{c.preferredTime}</dd></div>}
              {c.audience && <div><dt className="inline font-semibold">ვისთვის: </dt><dd className="inline">{c.audience}</dd></div>}
              {c.details && <div><dt className="inline font-semibold">დეტალები: </dt><dd className="inline whitespace-pre-line">{c.details}</dd></div>}
              {c.contactName && <div><dt className="inline font-semibold">კონტაქტი: </dt><dd className="inline">{c.contactName}</dd></div>}
              {c.contactPhone && <div><dt className="inline font-semibold">ტელეფონი: </dt><dd className="inline"><a className="link" href={telHref(c.contactPhone)}>{formatPhone(c.contactPhone)}</a></dd></div>}
              {c.contactMethod && <div><dt className="inline font-semibold">დაკავშირების გზა: </dt><dd className="inline">{c.contactMethod}</dd></div>}
            </dl>
            <form action={updateCommunity} className="mt-3 flex flex-wrap items-end gap-3">
              <input type="hidden" name="id" value={c.id} />
              <div className="min-w-64 flex-1">
                <label htmlFor={`n-${c.id}`} className="field-label">შენიშვნა</label>
                <input id={`n-${c.id}`} name="staffNote" className="input" defaultValue={c.staffNote ?? ""} />
              </div>
              <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="reviewed" defaultChecked={c.reviewed} className="size-5" /> განხილულია</label>
              <SubmitButton className="btn btn-secondary">შენახვა</SubmitButton>
            </form>
          </li>
        ))}
        {contacts.map((m) => (
          <li key={m.id} className="rounded-lg border border-line bg-white p-4">
            <p className="text-sm text-muted">{fmtAdmin(m.createdAt)} · ენა: {m.locale}</p>
            <p className="font-semibold">{m.name}</p>
            <p className="text-sm">
              {m.phone && <a className="link" href={telHref(m.phone)}>{formatPhone(m.phone)}</a>} {m.email && <a className="link" href={`mailto:${m.email}`}>{m.email}</a>}
            </p>
            <p className="mt-2 whitespace-pre-line">{m.message}</p>
            <form action={updateContact} className="mt-3 flex flex-wrap items-end gap-3">
              <input type="hidden" name="id" value={m.id} />
              <div className="min-w-64 flex-1">
                <label htmlFor={`cn-${m.id}`} className="field-label">შენიშვნა</label>
                <input id={`cn-${m.id}`} name="note" className="input" defaultValue={m.note ?? ""} />
              </div>
              <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="reviewed" defaultChecked={m.reviewed} className="size-5" /> განხილულია</label>
              <SubmitButton className="btn btn-secondary">შენახვა</SubmitButton>
            </form>
          </li>
        ))}
        {community.length === 0 && contacts.length === 0 && <li className="text-muted">ახალი შეტყობინებები არ არის.</li>}
      </ul>
    </div>
  );
}
