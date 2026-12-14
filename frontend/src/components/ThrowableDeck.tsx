"use client";

import { useState, useRef } from "react";
import Link from "next/link";

interface DeckItem {
  code: string;
  title: string;
  engine: string;
  detail: string;
  href: string;
  accent: "amber" | "teal";
}

const DECK_ITEMS: DeckItem[] = [
  {
    code: "SUITE 01",
    title: "Organize & Merge",
    engine: "Client Web Worker",
    detail:
      "Merge, split, reorder, rotate, crop, and remove pages directly inside browser memory.",
    href: "/merge-pdf",
    accent: "teal",
  },
  {
    code: "SUITE 02",
    title: "Office & OCR Convert",
    engine: "LibreOffice + Tesseract",
    detail:
      "Convert Word, Excel, PowerPoint, and multi-language Hindi/Marathi/English scans.",
    href: "/pdf-to-word",
    accent: "amber",
  },
  {
    code: "SUITE 03",
    title: "Digital Signatures",
    engine: "pyHanko PKCS#12",
    detail:
      "Saved visual signatures, certificate-backed digital validation, and signing audit logs.",
    href: "/dashboard/signatures",
    accent: "amber",
  },
  {
    code: "SUITE 04",
    title: "Security & Redaction",
    engine: "pikepdf + PyMuPDF",
    detail:
      "AES-256 open/permission passwords, metadata scrubbing, and permanent text redaction.",
    href: "/redact-pdf",
    accent: "teal",
  },
  {
    code: "SUITE 05",
    title: "Automated Workflows",
    engine: "Celery Task Chain",
    detail:
      "Chain Merge, Compress, Watermark, Protect, and Sign into one repeatable pipeline.",
    href: "/workflows",
    accent: "amber",
  },
];

export default function ThrowableDeck() {
  const [order, setOrder] = useState<number[]>(DECK_ITEMS.map((_, i) => i));
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const [flinging, setFlinging] = useState<null | "left" | "right">(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const startRef = useRef({ x: 0, y: 0 });

  const cycleNext = (direction: "left" | "right") => {
    if (flinging) return;
    setFlinging(direction);
    setTimeout(() => {
      setOrder((prev) => [...prev.slice(1), prev[0]]);
      setFlinging(null);
      setDrag({ x: 0, y: 0, active: false });
    }, 280);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (flinging) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    startRef.current = { x: e.clientX, y: e.clientY };
    setDrag({ x: 0, y: 0, active: true });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.active) return;
    setDrag({
      x: e.clientX - startRef.current.x,
      y: (e.clientY - startRef.current.y) * 0.35,
      active: true,
    });
  };

  const handlePointerUp = () => {
    if (!drag.active) return;
    const width = deckRef.current?.offsetWidth ?? 360;
    const threshold = width * 0.1;
    if (Math.abs(drag.x) > threshold) {
      cycleNext(drag.x > 0 ? "right" : "left");
    } else {
      setDrag({ x: 0, y: 0, active: false });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      cycleNext("right");
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      cycleNext("left");
    }
  };

  const activeIndex = order[0];

  return (
    <div className="flex flex-col items-center">
      <div
        ref={deckRef}
        tabIndex={0}
        role="region"
        aria-label="Interactive PDF capability deck. Use left or right arrow keys or drag cards."
        onKeyDown={handleKeyDown}
        style={{ touchAction: "pan-y" }}
        className="relative aspect-square w-full max-w-[420px] cursor-grab select-none outline-none focus-visible:ring-1 focus-visible:ring-[#E8913C] active:cursor-grabbing"
      >
        {order
          .slice(0, 4)
          .reverse()
          .map((itemIdx, reversedPos, arr) => {
            const stackDepth = arr.length - 1 - reversedPos;
            const isTop = stackDepth === 0;
            const item = DECK_ITEMS[itemIdx];

            let transform = `translate3d(${stackDepth * 10}px, ${-stackDepth * 8}px, 0) scale(${
              1 - stackDepth * 0.045
            }) rotate(${stackDepth * 2.2}deg)`;

            if (isTop && flinging) {
              const dir = flinging === "right" ? 1 : -1;
              transform = `translate3d(${dir * 115}%, -28px, 0) rotate(${dir * 18}deg) scale(1.02)`;
            } else if (isTop && drag.active) {
              const rot = drag.x * 0.06;
              transform = `translate3d(${drag.x}px, ${drag.y}px, 0) rotate(${rot}deg) scale(1.02)`;
            }

            return (
              <div
                key={item.code}
                onPointerDown={isTop ? handlePointerDown : undefined}
                onPointerMove={isTop ? handlePointerMove : undefined}
                onPointerUp={isTop ? handlePointerUp : undefined}
                onPointerCancel={isTop ? handlePointerUp : undefined}
                style={{
                  transform,
                  transition:
                    isTop && drag.active
                      ? "none"
                      : "transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease",
                  opacity: isTop && flinging ? 0 : 1,
                  boxShadow: "0 24px 48px rgba(0, 0, 0, 0.58)",
                }}
                className="hairline-all absolute inset-0 flex flex-col justify-between bg-[#101317] p-8"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`micro-label ${
                      item.accent === "amber" ? "text-[#E8913C]" : "text-[#2E6B72]"
                    }`}
                  >
                    {item.code}
                  </span>
                  <span
                    className={`h-2 w-2 rounded-full ${
                      item.accent === "amber" ? "bg-[#E8913C]" : "bg-[#2E6B72]"
                    }`}
                  />
                </div>

                <div>
                  <h3 className="font-display text-3xl font-bold text-[#EDE7DC]">
                    {item.title}
                  </h3>
                  <p className="mt-4 text-sm leading-relaxed text-[#9EA5A8]">
                    {item.detail}
                  </p>
                </div>

                <div className="hairline-t flex items-center justify-between pt-4">
                  <span className="micro-label text-[#6C7378]">{item.engine}</span>
                  <Link
                    href={item.href}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="micro-label text-[#EDE7DC] transition-colors hover:text-[#E8913C]"
                  >
                    OPEN →
                  </Link>
                </div>
              </div>
            );
          })}
      </div>

      <div className="mt-8 flex w-full max-w-[420px] items-center justify-between">
        <span className="micro-label text-[#6C7378]">DRAG OR USE ← → KEYS</span>
        <div className="flex items-center gap-2">
          {DECK_ITEMS.map((item, idx) => (
            <span
              key={item.code}
              className={`h-1.5 w-1.5 rounded-full transition-colors ${
                idx === activeIndex ? "bg-[#E8913C]" : "bg-[#6C7378]/40"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}