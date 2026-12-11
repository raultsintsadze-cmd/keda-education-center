"use client";

import { useEffect, useRef, useState } from "react";

/** Animated counter; renders the final number for SSR, no-JS and reduced-motion users. */
export function Counter({ value, locale }: { value: number; locale: string }) {
  const [shown, setShown] = useState(value);
  const ref = useRef<HTMLSpanElement>(null);
  const fmt = new Intl.NumberFormat(locale === "de" ? "de-DE" : "en-US");

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      obs.disconnect();
      const start = performance.now();
      const dur = 900;
      const step = (now: number) => {
        const p = Math.min(1, (now - start) / dur);
        setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(step);
      };
      setShown(0);
      requestAnimationFrame(step);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, [value]);

  // One value in the DOM. Only while the count-up runs is the moving number hidden from screen readers,
  // with the final value beside it for them.
  const animating = shown !== value;
  return (
    <span ref={ref}>
      <span aria-hidden={animating || undefined}>{fmt.format(shown)}</span>
      {animating && <span className="sr-only">{fmt.format(value)}</span>}
    </span>
  );
}
