"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

/**
 * Small self-contained pieces with their own animation state.
 *
 * These used to be hooks inside the 1,700-line HomePage component, so every animation frame of
 * a count-up (and every verb swap) re-rendered the whole homepage — ~100 cards — dozens of times
 * a second. Keeping the state down here re-renders only a single <span> / <b> / <p>.
 */

export function CountUp({
  target, duration = 1200, suffix = "", as: Tag = "span", style, className,
}: {
  target: number; duration?: number; suffix?: string;
  as?: "span" | "b" | "p"; style?: CSSProperties; className?: string;
}) {
  const [value, setValue] = useState(0);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      setValue(target);
      return;
    }
    let raf = 0;
    const obs = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      obs.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const p = Math.min((now - start) / duration, 1);
        setValue(Math.round((1 - Math.pow(1 - p, 3)) * target));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    obs.observe(el);
    return () => { obs.disconnect(); cancelAnimationFrame(raf); };
  }, [target, duration]);

  return <Tag ref={ref as never} style={style} className={className}>{value}{suffix}</Tag>;
}

const HEAD_VERBS = ["Merge it.", "Compress it.", "Sign it.", "Convert it.", "Translate it.", "Protect it."];

export function RotatingVerb() {
  const [idx, setIdx] = useState(0);
  const [out, setOut] = useState(false);

  useEffect(() => {
    let swap: ReturnType<typeof setTimeout>;
    const t = setInterval(() => {
      setOut(true);                                         // fade the old word out…
      swap = setTimeout(() => {                             // …then bring the next one in
        setIdx((i) => (i + 1) % HEAD_VERBS.length);
        setOut(false);
      }, 320);
    }, 2600);
    return () => { clearInterval(t); clearTimeout(swap); };
  }, []);

  return (
    <span className="lum-verb-slot" aria-live="polite">
      <span key={idx} className={`lum-verb${out ? " is-out" : ""}`}>{HEAD_VERBS[idx]}</span>
    </span>
  );
}
