import Link from "next/link";
import { requireUser } from "@/lib/session";
import { contentKinds } from "@/lib/content-config";

export default async function ContentIndex() {
  const user = await requireUser();
  return (
    <div className="max-w-3xl">
      <h1 className="mb-4 font-serif text-3xl font-semibold">კონტენტი</h1>
      <ul className="divide-y divide-line rounded-lg border border-line bg-white">
        {contentKinds.map((k) => (
          <li key={k.key}>
            <Link href={`/admin/content/${k.key}`} className="block p-4 no-underline hover:bg-forest-tint">{k.label}</Link>
          </li>
        ))}
        <li>
          <Link href="/admin/courses" className="block p-4 no-underline hover:bg-forest-tint">კურსები და ჯგუფები</Link>
        </li>
        {user.role === "ADMIN" && (
          <li>
            <Link href="/admin/settings" className="block p-4 no-underline hover:bg-forest-tint">მთავარი გვერდის ტექსტი, მისია, კონტაქტები (პარამეტრები)</Link>
          </li>
        )}
      </ul>
    </div>
  );
}
