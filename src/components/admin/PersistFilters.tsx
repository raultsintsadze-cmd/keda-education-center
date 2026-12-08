"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Remembers the list filters for this browser and restores them when the page is opened without any. */
export function PersistFilters({ storageKey }: { storageKey: string }) {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    const qs = sp.toString();
    if (sp.has("reset")) {
      localStorage.removeItem(storageKey);
      return;
    }
    const clean = new URLSearchParams(qs);
    ["bulk", "bulkFailed", "page"].forEach((k) => clean.delete(k));
    if (qs === "") {
      const saved = localStorage.getItem(storageKey);
      if (saved) router.replace(`${path}?${saved}`);
    } else if (clean.toString()) {
      localStorage.setItem(storageKey, clean.toString());
    }
  }, [sp, router, path, storageKey]);
  return null;
}

export function ClearFilters({ storageKey, href }: { storageKey: string; href: string }) {
  return (
    <a
      href={`${href}?reset=1`}
      className="btn btn-ghost"
      onClick={() => localStorage.removeItem(storageKey)}
    >
      ფილტრების გასუფთავება
    </a>
  );
}

export function SelectAll({ formId }: { formId: string }) {
  return (
    <input
      type="checkbox"
      aria-label="ყველას მონიშვნა"
      className="size-5"
      onChange={(e) => {
        document
          .querySelectorAll<HTMLInputElement>(`#${formId} input[name="enrollmentId"]`)
          .forEach((c) => (c.checked = e.target.checked));
      }}
    />
  );
}
