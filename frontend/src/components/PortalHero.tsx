"use client";

import { useEffect, useRef } from "react";

export default function PortalHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const leftPanelRef = useRef<HTMLDivElement>(null);
  const rightPanelRef = useRef<HTMLDivElement>(null);
  const bgImgRef = useRef<HTMLDivElement>(null);
  const duotoneRef = useRef<HTMLDivElement>(null);
  const dotAmberRef = useRef<HTMLSpanElement>(null);
  const dotTealRef = useRef<HTMLSpanElement>(null);
  const titleWrapRef = useRef<HTMLHeadingElement>(null);
  const spanLeftRef = useRef<HTMLSpanElement>(null);
  const spanRightRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) return;

    let rafId = 0;

    const update = () => {
      const el = sectionRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const scrollable = el.offsetHeight - window.innerHeight;
      const progress = Math.min(1, Math.max(0, -rect.top / Math.max(1, scrollable)));

      // 1. Two opaque panels part past their full width
      const panelShift = progress * 108;
      if (leftPanelRef.current) {
        leftPanelRef.current.style.transform = `translate3d(-${panelShift}%, 0, 0)`;
      }
      if (rightPanelRef.current) {
        rightPanelRef.current.style.transform = `translate3d(${panelShift}%, 0, 0)`;
      }

      // 2. Image settles from overscale 1.15 -> 1.0
      if (bgImgRef.current) {
        const scale = 1.15 - progress * 0.15;
        bgImgRef.current.style.transform = `scale(${scale.toFixed(4)})`;
      }

      // 3. Duotone wash opacity 0 -> 0.32
      if (duotoneRef.current) {
        duotoneRef.current.style.opacity = (progress * 0.32).toFixed(3);
      }

      // 4. Two accent dots travel from centre to opposite corners (>100px travel)
      const dx = progress * (window.innerWidth * 0.42);
      const dy = progress * (window.innerHeight * 0.38);
      if (dotAmberRef.current) {
        dotAmberRef.current.style.transform = `translate3d(-${dx}px, -${dy}px, 0)`;
      }
      if (dotTealRef.current) {
        dotTealRef.current.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      }

      // 5. Split wordmark: scale UP + tighten tracking + separate halves simultaneously
      if (titleWrapRef.current) {
        const titleScale = 1 + progress * 0.18;
        const tracking = 0.04 - progress * 0.075; // +0.04em -> -0.035em
        titleWrapRef.current.style.transform = `scale(${titleScale.toFixed(4)})`;
        titleWrapRef.current.style.letterSpacing = `${tracking.toFixed(4)}em`;
      }
      if (spanLeftRef.current) {
        spanLeftRef.current.style.transform = `translate3d(-${progress * 48}%, 0, 0)`;
      }
      if (spanRightRef.current) {
        spanRightRef.current.style.transform = `translate3d(${progress * 48}%, 0, 0)`;
      }
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative h-[250vh] w-full bg-[#0A0C0E]"
      aria-label="DoxPDF Portal"
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden [isolation:isolate]">
        {/* Layer 1: Full-bleed dark editorial surface/image (replace url with local /hero-studio.jpg) */}
        <div
          ref={bgImgRef}
          className="absolute inset-0 bg-cover bg-center will-change-transform"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=2000&q=80')",
            transform: "scale(1.15)",
          }}
        />

        {/* Layer 2: Duotone wash (amber + teal at mix-blend-mode overlay, starts opacity 0) */}
        <div
          ref={duotoneRef}
          className="pointer-events-none absolute inset-0 mix-blend-overlay opacity-0"
          style={{
            background:
              "linear-gradient(135deg, #E8913C 0%, #2E6B72 100%)",
          }}
        />

        {/* Layer 3: Radial veil darkening edges into ground */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 50% 50%, rgba(10,12,14,0.18) 0%, rgba(10,12,14,0.88) 82%, #0A0C0E 100%)",
          }}
        />

        {/* Layer 4: Two solid panels starting CLOSED in the center */}
        <div
          ref={leftPanelRef}
          className="absolute inset-y-0 left-0 w-[50.5%] bg-[#0A0C0E] border-r border-[rgba(237,231,220,0.13)] will-change-transform"
        />
        <div
          ref={rightPanelRef}
          className="absolute inset-y-0 right-0 w-[50.5%] bg-[#0A0C0E] border-l border-[rgba(237,231,220,0.13)] will-change-transform"
        />

        {/* Layer 5: Two small accent dots at centre travelling outward */}
        <span
          ref={dotAmberRef}
          className="pointer-events-none absolute left-1/2 top-1/2 h-2 w-2 -translate-x-3 -translate-y-1/2 rounded-full bg-[#E8913C] will-change-transform"
        />
        <span
          ref={dotTealRef}
          className="pointer-events-none absolute left-1/2 top-1/2 h-2 w-2 translate-x-1 -translate-y-1/2 rounded-full bg-[#2E6B72] will-change-transform"
        />

        {/* Layer 6: Split Wordmark */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-6">
          <h1
            ref={titleWrapRef}
            className="font-display flex items-baseline text-[clamp(44px,9vw,138px)] font-extrabold leading-none text-[#EDE7DC] will-change-transform"
            style={{ letterSpacing: "0.04em" }}
          >
            <span ref={spanLeftRef} className="inline-block will-change-transform">
              MODERN
            </span>
            <span ref={spanRightRef} className="inline-block will-change-transform">
              PDF<span className="text-[#E8913C]">.</span>
            </span>
          </h1>
        </div>

        {/* Layer 7: Corner Metadata */}
        <div className="micro-label pointer-events-none absolute inset-x-0 top-[76px] flex items-center justify-between px-6 text-[#9EA5A8]">
          <span>38 DOCUMENT TOOLS</span>
          <span>LOCAL + SELF-HOSTED ENGINE</span>
        </div>
        <div className="micro-label pointer-events-none absolute inset-x-0 bottom-6 flex items-center justify-between px-6 text-[#9EA5A8]">
          <span>ZERO-RETENTION PRIVACY</span>
          <span className="text-[#E8913C]">SCROLL TO OPEN ↓</span>
        </div>
      </div>
    </section>
  );
}