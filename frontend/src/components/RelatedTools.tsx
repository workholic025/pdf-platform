"use client";
import Link from "next/link";
import { ACTIVE_TOOLS } from "@/config/tools";

const RELATED: Record<string, string[]> = {
  "merge-pdf":          ["split-pdf",     "compress-pdf",  "reorder-pages"],
  "split-pdf":          ["merge-pdf",     "remove-pages",  "organize-pdf"],
  "compress-pdf":       ["pdf-to-word",   "protect-pdf",   "merge-pdf"],
  "pdf-to-word":        ["pdf-to-excel",  "pdf-to-jpg",    "compress-pdf"],
  "word-to-pdf":        ["pdf-to-word",   "compress-pdf",  "protect-pdf"],
  "pdf-to-jpg":         ["jpg-to-pdf",    "pdf-to-word",   "compress-pdf"],
  "jpg-to-pdf":         ["pdf-to-jpg",    "merge-pdf",     "compress-pdf"],
  "rotate-pdf":         ["merge-pdf",     "split-pdf",     "organize-pdf"],
  "protect-pdf":        ["unlock-pdf",    "redact-pdf",    "compress-pdf"],
  "unlock-pdf":         ["protect-pdf",   "compress-pdf",  "repair-pdf"],
  "watermark-pdf":      ["protect-pdf",   "redact-pdf",    "add-page-numbers"],
  "ocr-pdf":            ["pdf-extract",   "pdf-to-word",   "translate-pdf"],
  "pdf-extract":        ["ocr-pdf",       "pdf-to-word",   "pdf-to-excel"],
  "translate-pdf":      ["ocr-pdf",       "pdf-extract",   "pdf-to-word"],
  "redact-pdf":         ["protect-pdf",   "watermark-pdf", "compress-pdf"],
  "pdf-to-excel":       ["pdf-to-word",   "excel-to-pdf",  "pdf-extract"],
  "excel-to-pdf":       ["pdf-to-excel",  "word-to-pdf",   "compress-pdf"],
  "powerpoint-to-pdf":  ["pdf-to-word",   "compress-pdf",  "word-to-pdf"],
  "add-page-numbers":   ["watermark-pdf", "merge-pdf",     "split-pdf"],
  "remove-pages":       ["split-pdf",     "organize-pdf",  "reorder-pages"],
  "organize-pdf":       ["remove-pages",  "reorder-pages", "merge-pdf"],
  "reorder-pages":      ["organize-pdf",  "remove-pages",  "split-pdf"],
  "repair-pdf":         ["compress-pdf",  "unlock-pdf",    "merge-pdf"],
};

const CAT_COLOR: Record<string, string> = {
  "ORGANIZE":            "#2563eb",
  "OPTIMIZE":            "#7c3aed",
  "CONVERT TO PDF":      "#10b981",
  "CONVERT FROM PDF":    "#f59e0b",
  "EDIT & FORMS":        "#ec4899",
  "SECURITY & SIGN":     "#ef4444",
  "EXTRACT & WORKFLOW":  "#0ea5e9",
};

export default function RelatedTools({ currentSlug }: { currentSlug: string }) {
  const slugs = RELATED[currentSlug] ??
    ACTIVE_TOOLS.filter(t => t.slug !== currentSlug).slice(0, 3).map(t => t.slug);

  const tools = slugs
    .map(s => ACTIVE_TOOLS.find(t => t.slug === s))
    .filter((t): t is (typeof ACTIVE_TOOLS)[0] => !!t);

  if (!tools.length) return null;

  return (
    <div className="tool-related">
      <p className="tool-related-title">You might also need</p>
      <div className="tool-related-grid">
        {tools.map(tool => {
          const color = CAT_COLOR[tool.category] ?? "#4f46e5";
          return (
            <Link key={tool.slug} href={`/${tool.slug}`} className="tool-related-card">
              <div className="tool-related-icon" style={{ background: `${color}18`, color }}>
                <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                </svg>
              </div>
              <div className="tool-related-info">
                <span className="tool-related-name">{tool.name}</span>
                <span className="tool-related-desc">
                  {tool.description.length > 54 ? tool.description.slice(0, 54) + "…" : tool.description}
                </span>
              </div>
              <svg className="tool-related-arr" width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
