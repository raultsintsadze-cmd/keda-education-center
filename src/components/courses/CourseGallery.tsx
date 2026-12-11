"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { PublicPhoto } from "@/lib/course-media";

/**
 * Course photo gallery: lazy thumbnails, and a lightbox built on <dialog> (focus trap, Esc to close)
 * with arrow keys, on-screen buttons and swipe on touch screens. Focus returns to the opening thumbnail.
 */
export function CourseGallery({ photos, title }: { photos: PublicPhoto[]; title: string }) {
  const t = useTranslations("course");
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const startX = useRef<number | null>(null);
  const [index, setIndex] = useState<number | null>(null);

  const open = (i: number, el: HTMLButtonElement) => {
    opener.current = el;
    setIndex(i);
  };
  const go = (step: number) => setIndex((i) => (i == null ? i : (i + step + photos.length) % photos.length));

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (index != null && !d.open) d.showModal();
  }, [index]);

  if (photos.length === 0) return null;
  const current = index != null ? photos[index] : null;

  return (
    <section className="mt-10" aria-labelledby="photos-title">
      <h2 id="photos-title" className="text-h3">{title}</h2>
      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {photos.map((p, i) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={(e) => open(i, e.currentTarget)}
              className="group relative block aspect-[4/3] w-full overflow-hidden rounded-md border border-line bg-forest-tint focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ochre"
              aria-label={t("photoEnlarge", { alt: p.alt })}
            >
              <Image
                src={p.url}
                alt=""
                fill
                sizes="(min-width: 1024px) 19vw, (min-width: 640px) 31vw, 48vw"
                placeholder={p.blurDataUrl ? "blur" : "empty"}
                blurDataURL={p.blurDataUrl ?? undefined}
                className="object-cover transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transition-none"
              />
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        className="lightbox m-auto max-h-none max-w-none bg-transparent p-0 text-white"
        aria-label={title}
        onClose={() => {
          setIndex(null);
          opener.current?.focus();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(1);
          else if (e.key === "ArrowLeft") go(-1);
        }}
        onPointerDown={(e) => (startX.current = e.clientX)}
        onPointerUp={(e) => {
          if (startX.current == null) return;
          const dx = e.clientX - startX.current;
          startX.current = null;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        }}
      >
        {current && (
          <div className="flex h-[100dvh] w-[100vw] flex-col items-center justify-center gap-3 p-3 sm:p-6">
            <div className="flex w-full max-w-6xl items-center justify-between gap-3">
              <p className="text-sm tabular-nums" aria-live="polite">{t("photoCounter", { n: index! + 1, total: photos.length })}</p>
              <button type="button" className="btn min-h-11 bg-white/10 text-white hover:bg-white/20" onClick={() => dialog.current?.close()} aria-label={t("photoClose")}>
                <X aria-hidden className="h-6 w-6" />
              </button>
            </div>
            <figure className="relative flex min-h-0 w-full max-w-6xl flex-1 items-center justify-center">
              <Image
                key={current.id}
                src={current.url}
                alt={current.alt}
                width={current.width}
                height={current.height}
                sizes="100vw"
                loading="eager"
                placeholder={current.blurDataUrl ? "blur" : "empty"}
                blurDataURL={current.blurDataUrl ?? undefined}
                className="max-h-full w-auto max-w-full select-none object-contain"
                draggable={false}
              />
            </figure>
            <p className="max-w-3xl text-center text-sm">{current.alt}</p>
            {photos.length > 1 && (
              <div className="flex gap-3">
                <button type="button" className="btn min-h-11 bg-white/10 text-white hover:bg-white/20" onClick={() => go(-1)} aria-label={t("photoPrev")}>
                  <ChevronLeft aria-hidden className="h-6 w-6" />
                </button>
                <button type="button" className="btn min-h-11 bg-white/10 text-white hover:bg-white/20" onClick={() => go(1)} aria-label={t("photoNext")}>
                  <ChevronRight aria-hidden className="h-6 w-6" />
                </button>
              </div>
            )}
          </div>
        )}
      </dialog>
    </section>
  );
}
