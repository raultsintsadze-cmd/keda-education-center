/** Placeholder mark (open book + thread) until the center's logo is provided. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <rect width="48" height="48" rx="12" fill="#155849" />
      <path d="M10 15c5-2 10-1.5 14 1.5v19c-4-3-9-3.5-14-1.5z" fill="#FAF8F2" />
      <path d="M38 15c-5-2-10-1.5-14 1.5v19c4-3 9-3.5 14-1.5z" fill="#FAF8F2" opacity="0.85" />
      <path d="M13 21c3-1 6-.6 8 .6M13 25.5c3-1 6-.6 8 .6" stroke="#155849" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <circle cx="35" cy="34" r="5" fill="#E8B968" />
      <path d="M31 33c2.5-1.5 5.5-1.5 8 0M31.5 35.8c2.3-1.2 4.8-1.2 7 0" stroke="#172622" strokeWidth="0.9" fill="none" />
    </svg>
  );
}
