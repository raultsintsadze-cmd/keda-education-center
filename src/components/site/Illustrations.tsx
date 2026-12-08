/**
 * Original, locally bundled subject illustrations (not photographs).
 * Hero: hands-free still life of yarn, needles, a notebook and keyboard keys on a table edge.
 */
export function HeroIllustration({ title }: { title: string }) {
  return (
    <svg viewBox="0 0 700 520" role="img" aria-label={title} className="h-full w-full" preserveAspectRatio="xMidYMid slice">
      <title>{title}</title>
      <rect width="700" height="520" fill="#E4EFE9" />
      <rect y="360" width="700" height="160" fill="#D9C9A8" />
      <rect y="356" width="700" height="8" fill="#C4B28D" />
      {/* notebook */}
      <g transform="rotate(-6 250 330)">
        <rect x="120" y="230" width="260" height="190" rx="6" fill="#FAF8F2" stroke="#172622" strokeWidth="3" />
        {[262, 290, 318, 346, 374, 402].map((y) => (
          <line key={y} x1="150" x2="365" y1={y} y2={y} stroke="#9fb3c8" strokeWidth="2" />
        ))}
        <line x1="160" x2="160" y1="235" y2="415" stroke="#c9524a" strokeWidth="2.5" />
        <path d="M178 284c18-10 36 6 54-4s34-6 46 2" stroke="#155849" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M178 312c26-6 50 4 80-2" stroke="#155849" strokeWidth="4" fill="none" strokeLinecap="round" />
      </g>
      {/* yarn ball */}
      <circle cx="470" cy="300" r="92" fill="#E8B968" stroke="#172622" strokeWidth="3" />
      <path d="M392 262c48 22 108 22 156-6M384 302c56 26 120 26 176-4M396 344c44 18 100 18 140-6M430 216c-18 40-18 120 20 172M490 210c26 50 26 130-8 182" stroke="#B9862F" strokeWidth="4" fill="none" />
      {/* needles */}
      <line x1="380" y1="140" x2="560" y2="380" stroke="#155849" strokeWidth="8" strokeLinecap="round" />
      <circle cx="380" cy="140" r="9" fill="#155849" />
      <line x1="590" y1="150" x2="440" y2="390" stroke="#0E3F34" strokeWidth="8" strokeLinecap="round" />
      <circle cx="590" cy="150" r="9" fill="#0E3F34" />
      {/* loose thread to notebook */}
      <path d="M380 330c-40 30-60 90-130 100s-110-20-150 10" stroke="#B9862F" strokeWidth="3.5" fill="none" />
      {/* keyboard keys */}
      <g>
        <rect x="560" y="410" width="58" height="52" rx="8" fill="#FAF8F2" stroke="#172622" strokeWidth="3" />
        <text x="589" y="445" textAnchor="middle" fontSize="24" fontFamily="serif" fill="#172622">ა</text>
        <rect x="625" y="404" width="58" height="52" rx="8" fill="#FAF8F2" stroke="#172622" strokeWidth="3" />
        <text x="654" y="439" textAnchor="middle" fontSize="24" fontFamily="serif" fill="#172622">ბ</text>
        <rect x="40" y="430" width="58" height="52" rx="8" fill="#FAF8F2" stroke="#172622" strokeWidth="3" />
        <text x="69" y="465" textAnchor="middle" fontSize="22" fontFamily="sans-serif" fill="#172622">A</text>
      </g>
      {/* mountains (Adjara) */}
      <path d="M0 150l90-70 70 50 110-90 120 100 90-60 110 80 110-60v-10H0z" fill="#155849" opacity="0.18" />
    </svg>
  );
}

export function ThreadMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 24" className={className} aria-hidden="true" focusable="false">
      <path d="M2 12c12-10 24 10 36 0s24 10 36 0 24 10 36 0" stroke="#E8B968" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}
