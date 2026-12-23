import type { ReactNode } from "react";

/**
 * Flat, colour-coded inline-SVG tool icons (iLovePDF / iLoveIMG style).
 * No images, no icon packages — everything is drawn in a 40×40 viewBox.
 *
 *  - "tile" icons : one solid rounded-square badge (rx 6) with a white glyph
 *  - "convert" icons : overlapping dual tiles — a light-tint tile behind a
 *    solid tile carrying bold white letters. An arrow in the free corner shows
 *    direction (always source → target).
 */

// ── Category palette ─────────────────────────────────────────────────────────
const CORAL   = "#F05A28"; // organize
const GREEN   = "#7CB342"; // optimize / OCR / upscale / remove bg
const WORD    = "#4A7BD0";
const EXCEL   = "#2F8F5B";
const PPT     = "#E86A33";
const AMBER   = "#F4C430"; // JPG / HTML / web
const PLUM    = "#9E5184"; // edit / rotate / crop / numbers / photo editor
const CYAN    = "#29ABE2"; // resize / crop image
const STEEL   = "#3B6EA5"; // security / sign / watermark
const INDIGO  = "#6366F1"; // extract / markdown / AI

// ── Glyphs (24×24 grid, stroked in white) ────────────────────────────────────
const GLYPHS: Record<string, ReactNode> = {
  merge: <path d="M4 7h6l4 5-4 5H4M14 12h7M18 9l3 3-3 3" />,
  split: (
    <>
      <path d="M12 3v18" strokeDasharray="2.5 2.5" />
      <path d="M7 8l-4 4 4 4M17 8l4 4-4 4" />
    </>
  ),
  removePages: <path d="M6 3h8l4 4v14H6zM14 3v4h4M9.5 14h5" />,
  reorder: <path d="M8 20V4M4 8l4-4 4 4M16 4v16M12 16l4 4 4-4" />,
  organize: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.6" />
      <rect x="13" y="4" width="7" height="7" rx="1.6" />
      <rect x="4" y="13" width="7" height="7" rx="1.6" />
      <rect x="13" y="13" width="7" height="7" rx="1.6" />
    </>
  ),
  rotate: <path d="M21 12a9 9 0 1 1-3-6.7M21 4v5h-5" />,
  crop: <path d="M6 2v14a2 2 0 0 0 2 2h14M18 22V8a2 2 0 0 0-2-2H2" />,
  compress: <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" />,
  wrench: (
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z" />
  ),
  scan: (
    <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10" />
  ),
  ocr: (
    <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M8 9.5h8M8 14.5h5" />
  ),
  archive: <path d="M3 4h18v4H3zM5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
    </>
  ),
  pencil: <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />,
  hash: <path d="M4 9h16M4 15h16M10 3L8 21M16 3l-2 18" />,
  drop: <path d="M12 2.7s7 6.3 7 11.3a7 7 0 0 1-14 0c0-5 7-11.3 7-11.3z" />,
  clipboard: <path d="M9 3h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h6" />,
  pen: (
    <>
      <path d="M12 19l7-7 3 3-7 7zM18 13l-1.5-7.5L2 2l3.5 14.5L13 18z" />
      <path d="M2 2l7.6 7.6" />
      <circle cx="11" cy="11" r="2" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </>
  ),
  unlock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 7.6-1.7" />
    </>
  ),
  eyeOff: (
    <path d="M17.9 17.9A10 10 0 0 1 12 20C5 20 1 12 1 12a18.5 18.5 0 0 1 5.1-5.9M9.9 4.2A9 9 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.2 3.2M1 1l22 22" />
  ),
  copy: (
    <>
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </>
  ),
  compare: <path d="M8 3L4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4" />,
  extract: <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />,
  translate: <path d="M5 8l6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6" />,
  zap: <path d="M13 2L3 14h9l-1 8 10-12h-9z" />,
  chat: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  upscale: <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />,
  wand: <path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5" />,
  sliders: <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />,
  smile: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" />
    </>
  ),
  resize: <path d="M15 3h6v6M9 21H3v-6M21 3l-7.5 7.5M3 21l7.5-7.5" />,
  code: <path d="M16 18l6-6-6-6M8 6l-6 6 6 6" />,
  blur: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" strokeDasharray="2 2.4" />
    </>
  ),
  file: <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5" />,
  office: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </>
  ),
};

// ── Icon definitions ─────────────────────────────────────────────────────────
interface TileDef { color: string; glyph: keyof typeof GLYPHS }
interface ConvertDef {
  color: string;
  back: string;          // text on the light-tint tile
  front: string;         // bold white text on the solid tile (ignored if frontGlyph)
  frontGlyph?: keyof typeof GLYPHS;
  /** arrow direction: "from" = back → front, "to" = front → back */
  dir: "from" | "to";
  ocr?: boolean;
}
type IconDef = TileDef | ConvertDef;

const t = (color: string, glyph: keyof typeof GLYPHS): TileDef => ({ color, glyph });
const toPdf = (color: string, front: string, extra: Partial<ConvertDef> = {}): ConvertDef =>
  ({ color, back: "PDF", front, dir: "to", ...extra });
const fromPdf = (color: string, front: string, extra: Partial<ConvertDef> = {}): ConvertDef =>
  ({ color, back: "PDF", front, dir: "from", ...extra });

const ICONS: Record<string, IconDef> = {
  // Organize
  "merge-pdf":     t(CORAL, "merge"),
  "split-pdf":     t(CORAL, "split"),
  "remove-pages":  t(CORAL, "removePages"),
  "reorder-pages": t(CORAL, "reorder"),
  "organize-pdf":  t(CORAL, "organize"),
  "scan-to-pdf":   t(CORAL, "scan"),

  // Optimize
  "compress-pdf":  t(GREEN, "compress"),
  "repair-pdf":    t(GREEN, "wrench"),
  "ocr-pdf":       t(GREEN, "ocr"),
  "pdf-to-pdfa":   t(GREEN, "archive"),

  // Convert → PDF
  "office-to-pdf":     toPdf(WORD, "", { frontGlyph: "office" }),
  "word-to-pdf":       toPdf(WORD, "W"),
  "powerpoint-to-pdf": toPdf(PPT, "P"),
  "excel-to-pdf":      toPdf(EXCEL, "X"),
  "jpg-to-pdf":        toPdf(AMBER, "JPG"),
  "web-to-pdf":        toPdf(AMBER, "", { frontGlyph: "globe" }),

  // Convert ← PDF
  "pdf-to-word":       fromPdf(WORD, "W"),
  "pdf-to-word-ocr":   fromPdf(WORD, "W", { ocr: true }),
  "pdf-to-powerpoint": fromPdf(PPT, "P"),
  "pdf-to-excel":      fromPdf(EXCEL, "X"),
  "pdf-to-excel-ocr":  fromPdf(EXCEL, "X", { ocr: true }),
  "pdf-to-jpg":        fromPdf(AMBER, "JPG"),
  "pdf-to-markdown":   fromPdf(INDIGO, "MD"),

  // Edit
  "edit-pdf":         t(PLUM, "pencil"),
  "add-page-numbers": t(PLUM, "hash"),
  "crop-pdf":         t(PLUM, "crop"),
  "rotate-pdf":       t(PLUM, "rotate"),
  "pdf-forms":        t(PLUM, "clipboard"),

  // Security
  "watermark-pdf": t(STEEL, "drop"),
  "esign-pdf":     t(STEEL, "pen"),
  "protect-pdf":   t(STEEL, "lock"),
  "unlock-pdf":    t(STEEL, "unlock"),
  "redact-pdf":    t(STEEL, "eyeOff"),

  // Extract / workflow / AI
  "copy-pdf":      t(INDIGO, "copy"),
  "compare-pdf":   t(INDIGO, "compare"),
  "pdf-extract":   t(INDIGO, "extract"),
  "translate-pdf": t(INDIGO, "translate"),
  "workflows":     t(INDIGO, "zap"),
  "chat-pdf":      t(INDIGO, "chat"),

  // ── Image tools ──
  "compress-image":    t(GREEN, "compress"),
  "upscale-image":     t(GREEN, "upscale"),
  "remove-background": t(GREEN, "wand"),
  "photo-editor":      t(PLUM, "sliders"),
  "meme-generator":    t(AMBER, "smile"),
  "resize-image":      t(CYAN, "resize"),
  "crop-image":        t(CYAN, "crop"),
  "rotate-image":      t(PLUM, "rotate"),
  "convert-to-jpg":    { color: AMBER, back: "IMG", front: "JPG", dir: "from" },
  "convert-from-jpg":  { color: AMBER, back: "JPG", front: "PNG", dir: "from" },
  "html-to-image":     t(AMBER, "code"),
  "watermark-image":   t(STEEL, "drop"),
  "blur-face":         t(INDIGO, "blur"),
};

const FALLBACK: TileDef = t(INDIGO, "file");

const STROKE = {
  fill: "none",
  stroke: "#fff",
  strokeWidth: 2.1,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function isConvert(d: IconDef): d is ConvertDef {
  return "back" in d;
}

export function hasToolIcon(slug: string): boolean {
  return slug in ICONS;
}

export interface ToolIconProps {
  slug: string;
  size?: number;
}

export default function ToolIcon({ slug, size = 40 }: ToolIconProps) {
  const def = ICONS[slug] ?? FALLBACK;
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 40 40",
    "aria-hidden": true,
    focusable: false,
    style: { display: "block", flexShrink: 0 },
  } as const;

  if (!isConvert(def)) {
    return (
      <svg {...common}>
        <rect x="2" y="2" width="36" height="36" rx="6" fill={def.color} />
        <g transform="translate(9 9) scale(0.9167)" {...STROKE}>
          {GLYPHS[def.glyph]}
        </g>
      </svg>
    );
  }

  const c = def.color;
  const letterSize = def.front.length >= 3 ? 9.5 : def.front.length === 2 ? 11.5 : 15;
  // arrow sits in the free top-right corner
  const arrow =
    def.dir === "from" ? (
      <path d="M32 4v8M29 9l3 3 3-3" />
    ) : (
      <path d="M36 8h-8M31 5l-3 3 3 3" />
    );

  return (
    <svg {...common}>
      {/* back: light tint tile */}
      <rect x="2" y="2" width="24" height="24" rx="6" fill={c} fillOpacity="0.22" />
      <text
        x="14" y="17.2" textAnchor="middle" fill={c}
        fontFamily="system-ui, -apple-system, 'Segoe UI', Arial, sans-serif"
        fontSize="8.5" fontWeight="800" letterSpacing="0.2"
      >
        {def.back}
      </text>

      {/* direction arrow */}
      <g fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {arrow}
      </g>

      {/* front: solid tile */}
      <rect x="14" y="14" width="24" height="24" rx="6" fill={c} stroke="#fff" strokeWidth="1.6" />
      {def.frontGlyph ? (
        <g transform="translate(19.6 19.6) scale(0.5)" {...STROKE} strokeWidth={2.6}>
          {GLYPHS[def.frontGlyph]}
        </g>
      ) : (
        <text
          x="26" y={26 + letterSize * 0.36} textAnchor="middle" fill="#fff"
          fontFamily="system-ui, -apple-system, 'Segoe UI', Arial, sans-serif"
          fontSize={letterSize} fontWeight="800"
        >
          {def.front}
        </text>
      )}
      {def.ocr && (
        <path
          d="M17.5 21v-2.5a1 1 0 0 1 1-1H21M31 17.5h2.5a1 1 0 0 1 1 1V21M34.5 31v2.5a1 1 0 0 1-1 1H31M21 34.5h-2.5a1 1 0 0 1-1-1V31"
          fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.2" strokeLinecap="round"
        />
      )}
    </svg>
  );
}
