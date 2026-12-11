"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { uploadCoursePhotoAction } from "@/app/admin/(panel)/courses/media-actions";

const MAX_SIDE = 2400;

/**
 * Shrinks each photo in the browser (max 2400px, JPEG) before sending, so large phone photos stay below
 * the server's request limit. Drawing to a canvas also drops the original EXIF/GPS data; the server then
 * makes the final WebP/AVIF renditions. Photos are sent one at a time.
 */
async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", 0.9));
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
}

export function PhotoUploader({ courseId }: { courseId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);

  async function upload() {
    const files = Array.from(input.current?.files ?? []);
    if (files.length === 0) return;
    setBusy(true);
    setLog([]);
    for (const [n, f] of files.entries()) {
      setLog((l) => [...l, `${n + 1}/${files.length}: ${f.name} — იტვირთება…`]);
      let msg: string;
      try {
        const small = await shrink(f);
        const fd = new FormData();
        fd.set("courseId", courseId);
        fd.set("photo", small);
        if (consent) fd.set("consentConfirmed", "on");
        const r = await uploadCoursePhotoAction(fd);
        msg = r.ok ? "✓ ატვირთულია" : `✗ ${r.error}`;
      } catch {
        msg = "✗ ფოტოს წაკითხვა ვერ მოხერხდა (HEIC ფაილისთვის სცადე Safari ან გადაიყვანე JPG-ად).";
      }
      setLog((l) => [...l.slice(0, -1), `${n + 1}/${files.length}: ${f.name} — ${msg}`]);
    }
    if (input.current) input.current.value = "";
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="rounded-lg border border-dashed border-line bg-white p-4">
      <label htmlFor="photo-files" className="field-label">ფოტოების ატვირთვა (JPG, PNG, WebP, HEIC)</label>
      <input id="photo-files" ref={input} type="file" accept="image/*,.heic,.heif,.jfif" multiple className="input" disabled={busy} />
      <label className="mt-3 flex min-h-11 items-start gap-2">
        <input type="checkbox" className="mt-1 size-5" checked={consent} onChange={(e) => setConsent(e.target.checked)} disabled={busy} />
        <span>
          თანხმობა დადასტურებულია — ფოტოზე გამოსახული პირების (არასრულწლოვნის შემთხვევაში მშობლის) წერილობითი თანხმობა გვაქვს.
          <span className="block text-sm text-muted">თანხმობის გარეშე ფოტო საიტზე არ გამოჩნდება.</span>
        </span>
      </label>
      <button type="button" className="btn btn-primary mt-3" onClick={upload} disabled={busy} aria-busy={busy}>
        {busy ? "იტვირთება…" : "ატვირთვა"}
      </button>
      {log.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm" aria-live="polite">
          {log.map((l, i) => <li key={i}>{l}</li>)}
        </ul>
      )}
    </div>
  );
}
