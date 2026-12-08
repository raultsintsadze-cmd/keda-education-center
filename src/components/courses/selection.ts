"use client";

import { useCallback, useSyncExternalStore } from "react";

/** The learner's basket of groups, kept in localStorage across pages and language switches. */
export interface SelectionItem {
  groupId: string;
  courseId: string;
  waitlist?: boolean;
}

const KEY = "keda.selection.v1";
const listeners = new Set<() => void>();
let cache: SelectionItem[] | null = null;
let cacheRaw: string | null = null;
const EMPTY: SelectionItem[] = [];

function read(): SelectionItem[] {
  if (typeof window === "undefined") return EMPTY;
  const raw = window.localStorage.getItem(KEY);
  if (raw === cacheRaw && cache) return cache;
  cacheRaw = raw;
  try {
    cache = raw ? (JSON.parse(raw) as SelectionItem[]) : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(items: SelectionItem[]) {
  window.localStorage.setItem(KEY, JSON.stringify(items));
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useSelection() {
  const items = useSyncExternalStore(subscribe, read, () => EMPTY);
  const toggle = useCallback((item: SelectionItem) => {
    const cur = read();
    // One group per course: picking another group of the same course replaces it.
    const exists = cur.some((i) => i.groupId === item.groupId);
    write(exists ? cur.filter((i) => i.groupId !== item.groupId) : [...cur.filter((i) => i.courseId !== item.courseId), item]);
  }, []);
  const set = useCallback((next: SelectionItem[]) => write(next), []);
  const clear = useCallback(() => write([]), []);
  return { items, toggle, set, clear };
}
