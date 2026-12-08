"use client";

import { useEffect, useRef, useState } from "react";
import { Menu, Phone, X } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { formatPhone, telHref } from "@/lib/phone";

export function MobileMenu({
  items,
  registerLabel,
  menuLabel,
  closeLabel,
  phone,
}: {
  items: { href: string; label: string }[];
  registerLabel: string;
  menuLabel: string;
  closeLabel: string;
  phone: string;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && (setOpen(false), btn.current?.focus());
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="xl:hidden">
      <button
        ref={btn}
        type="button"
        className="btn min-w-11 px-2.5"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X aria-hidden className="h-6 w-6" /> : <Menu aria-hidden className="h-6 w-6" />}
        <span className="sr-only">{open ? closeLabel : menuLabel}</span>
      </button>
      {open && (
        <div id="mobile-menu" className="fixed inset-x-0 top-[4.1rem] bottom-0 z-40 overflow-y-auto bg-ivory border-t border-line">
          <nav aria-label={menuLabel} className="container-page py-4">
            <ul className="flex flex-col">
              {items.map((i) => (
                <li key={i.href} className="border-b border-line">
                  <Link href={i.href} className="block py-3.5 text-lg font-medium no-underline">
                    {i.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-col gap-3">
              <Link href="/courses" className="btn btn-primary">{registerLabel}</Link>
              <a href={telHref(phone)} className="btn btn-secondary">
                <Phone aria-hidden className="h-5 w-5" /> {formatPhone(phone)}
              </a>
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
