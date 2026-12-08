import Link from "next/link";
import { signOut } from "@/auth";
import { requireUser } from "@/lib/session";
import { AdminNav } from "@/components/admin/AdminNav";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  async function logout() {
    "use server";
    await signOut({ redirectTo: "/admin/login" });
  }
  const items = [
    { href: "/admin", label: "მთავარი" },
    { href: "/admin/registrations", label: "განაცხადები" },
    { href: "/admin/courses", label: "კურსები და ჯგუფები" },
    { href: "/admin/inbox", label: "შემოსული" },
    { href: "/admin/content", label: "კონტენტი" },
    { href: "/admin/mado", label: "მადო" },
    ...(user.role === "ADMIN"
      ? [
          { href: "/admin/settings", label: "პარამეტრები" },
          { href: "/admin/users", label: "მომხმარებლები" },
          { href: "/admin/audit", label: "აუდიტი" },
        ]
      : []),
  ];
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      <AdminNav items={items} userName={user.name} role={user.role} logout={logout} />
      <main className="min-w-0 p-4 md:p-6 lg:p-8">{children}</main>
      <Link href="/ka" className="sr-only">საიტზე დაბრუნება</Link>
    </div>
  );
}
