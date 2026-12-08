"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";

export function AdminNav({
  items,
  userName,
  role,
  logout,
}: {
  items: { href: string; label: string }[];
  userName: string;
  role: string;
  logout: () => Promise<void>;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  return (
    <aside className="border-b border-line bg-forest-dark text-white on-dark lg:min-h-dvh lg:border-b-0">
      <div className="flex items-center justify-between p-4 lg:block">
        <p className="font-serif font-semibold leading-tight">ქედის სათემო განათლების ცენტრი</p>
        <button type="button" className="btn min-w-11 px-2 lg:hidden" aria-expanded={open} aria-controls="admin-nav" onClick={() => setOpen(!open)}>
          {open ? <X aria-hidden /> : <Menu aria-hidden />}
          <span className="sr-only">მენიუ</span>
        </button>
      </div>
      <nav id="admin-nav" aria-label="ადმინ მენიუ" className={`${open ? "block" : "hidden"} lg:block px-2 pb-4`}>
        <ul className="space-y-0.5">
          {items.map((i) => (
            <li key={i.href}>
              <Link
                href={i.href}
                onClick={() => setOpen(false)}
                aria-current={isActive(i.href) ? "page" : undefined}
                className={`block rounded-md px-3 py-2.5 no-underline ${isActive(i.href) ? "bg-white text-forest-dark font-semibold" : "text-white/90 hover:bg-white/10"}`}
              >
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-6 border-t border-white/20 px-3 pt-4 text-sm">
          <p>{userName}</p>
          <p className="text-white/70">{role === "ADMIN" ? "ადმინისტრატორი" : "თანამშრომელი"}</p>
          <Link href="/admin/password" className="mt-2 block text-white underline">პაროლის შეცვლა</Link>
          <Link href="/ka" className="mt-1 block text-white underline">საიტის ნახვა</Link>
          <form action={logout}>
            <button type="submit" className="mt-3 btn border border-white/50 text-white w-full">გასვლა</button>
          </form>
        </div>
      </nav>
    </aside>
  );
}
