"use client";

import ToolIcon from "@/components/ToolIcon";
import { useState, useRef } from "react";
import Link from "next/link";
import { Download, AlertCircle, RefreshCw, Code2 } from "lucide-react";
import { useConversionHistory, timeAgo } from "@/hooks/useConversionHistory";

type State = "idle" | "processing" | "done" | "error";
type Preset = "og" | "square" | "wide" | "custom";

const PRESETS: Record<Preset, { w: number; h: number; label: string }> = {
  og:     { w: 1200, h: 630,  label: "1200×630 — OG / Social Card" },
  square: { w: 1080, h: 1080, label: "1080×1080 — Square Post" },
  wide:   { w: 1920, h: 1080, label: "1920×1080 — Wallpaper / Banner" },
  custom: { w: 800,  h: 600,  label: "Custom" },
};

const DEFAULT_HTML = `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:60px;background:linear-gradient(135deg,#4f46e5,#7c3aed);font-family:'Inter',sans-serif;text-align:center;">
  <div style="font-size:72px;margin-bottom:20px;">🚀</div>
  <h1 style="font-size:52px;font-weight:900;color:#fff;margin:0 0 16px;letter-spacing:-0.03em;">Hello World</h1>
  <p style="font-size:22px;color:rgba(255,255,255,0.75);margin:0;max-width:600px;">Edit this HTML to create your own social card, OG image, or banner.</p>
</div>`;

function baseName(f: string) { return f.replace(/\.[^/.]+$/, ""); }

export default function HtmlToImagePage() {
  const [htmlInput, setHtmlInput] = useState(DEFAULT_HTML);
  const [preset, setPreset] = useState<Preset>("og");
  const [customW, setCustomW] = useState(800);
  const [customH, setCustomH] = useState(600);
  const [bgColor, setBgColor] = useState("#ffffff");
  const [state, setState] = useState<State>("idle");
  const [dlUrl, setDlUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const { addEntry, history, clearHistory } = useConversionHistory();

  const width  = preset === "custom" ? customW : PRESETS[preset].w;
  const height = preset === "custom" ? customH : PRESETS[preset].h;

  const handleGenerate = async () => {
    setState("processing"); setErr(null);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    try {
      const svgString = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <foreignObject width="100%" height="100%">
    <div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px;height:${height}px;background:${bgColor};overflow:hidden;box-sizing:border-box;">
      ${htmlInput}
    </div>
  </foreignObject>
</svg>`;

      const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
      const svgUrl = URL.createObjectURL(svgBlob);

      const img = new window.Image();
      img.width = width;
      img.height = height;

      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Failed to render HTML. Check for syntax errors or external resources."));
        img.src = svgUrl;
      });

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(svgUrl);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(b => b ? resolve(b) : reject(new Error("PNG export failed")), "image/png");
      });

      const url = URL.createObjectURL(blob);
      setDlUrl(url);
      setState("done");
      addEntry({ toolSlug: "html-to-image", toolName: "HTML to Image", inputName: `${width}×${height} HTML`, outputName: `html-image-${width}x${height}.png` });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Rendering failed");
      setState("error");
    }
  };

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb">
        <Link href="/">DoxPDF</Link><span>›</span><Link href="/#image-tools">Image Tools</Link><span>›</span><span>HTML to Image</span>
      </div>

      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#4f46e5,#6366f1)" }} />
        <div className="tool-header">
          <div className="tool-icon"><ToolIcon slug="html-to-image" size={48} /></div>
          <div className="tool-info">
            <h1>HTML to Image</h1>
            <span className="tool-badge" style={{ background: "rgba(99,102,241,0.1)", color: "#6366f1" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#6366f1", flexShrink: 0 }} />
              Browser-only · Zero upload
            </span>
            <p className="tool-desc">Render HTML and CSS as a PNG image. Perfect for creating OG images, social cards, banners, and thumbnails without any design tools.</p>
          </div>
        </div>

        <div className="tool-body">
          {/* Preset selector */}
          <div className="img-controls">
            <div>
              <p style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>Canvas Size</p>
              <div className="img-fmt-row">
                {(Object.entries(PRESETS) as [Preset, typeof PRESETS[Preset]][]).map(([key, p]) => (
                  <button key={key} className={`img-fmt-btn ${preset === key ? "active" : ""}`} onClick={() => setPreset(key)}>
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {preset === "custom" && (
              <div className="img-ctrl-row" style={{ gap: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: "#64748b" }}>W</span>
                  <input type="number" aria-label="Custom width in pixels" value={customW} min={100} max={4000} onChange={e => setCustomW(Number(e.target.value))}
                    style={{ width: 80, padding: "6px 10px", borderRadius: 8, border: "1.5px solid #e2e8f0", fontSize: 13 }} />
                  <span style={{ fontSize: 12, color: "#94a3b8" }}>px</span>
                </div>
                <span style={{ color: "#94a3b8" }}>×</span>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: "#64748b" }}>H</span>
                  <input type="number" aria-label="Custom height in pixels" value={customH} min={100} max={4000} onChange={e => setCustomH(Number(e.target.value))}
                    style={{ width: 80, padding: "6px 10px", borderRadius: 8, border: "1.5px solid #e2e8f0", fontSize: 13 }} />
                  <span style={{ fontSize: 12, color: "#94a3b8" }}>px</span>
                </div>
              </div>
            )}

            <div className="img-ctrl-row">
              <span className="img-ctrl-label">Background</span>
              <input type="color" aria-label="Background colour" value={bgColor} onChange={e => setBgColor(e.target.value)}
                style={{ width: 36, height: 28, borderRadius: 6, border: "1.5px solid #e2e8f0", cursor: "pointer", padding: 2 }} />
              <span style={{ fontSize: 12, color: "#64748b" }}>{bgColor}</span>
            </div>
          </div>

          {/* HTML editor */}
          <div style={{ marginTop: 14 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <p style={{ fontSize: 12, fontWeight: 700, color: "#334155" }}>HTML Code</p>
              <button onClick={() => setHtmlInput(DEFAULT_HTML)}
                style={{ fontSize: 11, color: "#6366f1", background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}>
                <RefreshCw size={11} /> Reset to example
              </button>
            </div>
            <textarea
              value={htmlInput}
              onChange={e => { setHtmlInput(e.target.value); setState("idle"); setErr(null); }}
              rows={12}
              spellCheck={false}
              style={{
                width: "100%", padding: "12px 14px", borderRadius: 12, border: "1.5px solid #e2e8f0",
                fontFamily: "ui-monospace, 'Cascadia Code', 'Fira Code', monospace", fontSize: 12.5,
                lineHeight: 1.6, color: "#334155", background: "#f8fafc", resize: "vertical",
                outline: "none", boxSizing: "border-box",
              }}
              onFocus={e => { e.currentTarget.style.borderColor = "#4f46e5"; }}
              onBlur={e => { e.currentTarget.style.borderColor = "#e2e8f0"; }}
            />
            <p style={{ fontSize: 11, color: "#94a3b8", marginTop: 6 }}>
              Tip: Use inline styles. External fonts and images won't load. The canvas size above sets the outer container dimensions.
            </p>
          </div>

          {state === "processing" && (
            <div className="tool-progress" style={{ marginTop: 14 }}>
              <div className="tool-progress-label"><span>Rendering HTML to PNG…</span></div>
              <div className="tool-progress-track"><div className="tool-progress-fill indeterminate" /></div>
            </div>
          )}

          {state === "error" && err && (
            <div className="tool-err"><AlertCircle size={16} />{err}</div>
          )}

          {state === "done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head">
                <span className="tool-result-check">✓</span>
                <span>Rendered {width}×{height} PNG successfully</span>
              </div>
              <div className="tool-result-body">
                <div style={{ marginBottom: 14 }}>
                  <img src={dlUrl} alt="Preview" style={{ maxWidth: "100%", maxHeight: 300, borderRadius: 10, border: "1px solid #e2e8f0", display: "block" }} />
                </div>
                <div className="tool-result-btns">
                  <a href={dlUrl} download={`html-image-${width}x${height}.png`} className="tool-dl-btn">
                    <Download size={15} /> Download PNG ({width}×{height})
                  </a>
                  <button className="tool-ghost-btn" onClick={() => { setState("idle"); }}>Edit & re-render</button>
                </div>
              </div>
            </div>
          )}

          {state !== "done" && (
            <button className="tool-cta" onClick={handleGenerate}
              disabled={!htmlInput.trim() || state === "processing"}
              style={{ background: "linear-gradient(135deg,#4f46e5,#6366f1)", marginTop: 16 }}>
              {state === "processing"
                ? <><span className="tool-spinner" />Rendering…</>
                : `Render to ${width}×${height} PNG →`}
            </button>
          )}

          <p className="tool-priv">🔒 Rendered entirely in your browser via SVG foreignObject. No server upload.</p>

          {history.filter(h => h.toolSlug === "html-to-image").length > 0 && (
            <div className="tool-history">
              <div className="tool-history-header">
                <p className="tool-history-title">Recent renders</p>
                <button className="tool-history-clear" onClick={clearHistory}>Clear</button>
              </div>
              {history.filter(h => h.toolSlug === "html-to-image").slice(0, 4).map(h => (
                <div key={h.id} className="tool-history-row">
                  <div className="tool-history-icon"><Code2 size={12} /></div>
                  <div className="tool-history-info">
                    <span className="tool-history-out">{h.outputName}</span>
                    <span className="tool-history-meta">{h.inputName} · {timeAgo(h.ts)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[
            { n: "1", c: "#4f46e5", t: "Write HTML", d: "Paste or write HTML with inline styles. Use the preset size or enter custom dimensions." },
            { n: "2", c: "#6366f1", t: "Render", d: "Your browser converts the HTML to a PNG using the SVG foreignObject API — no server needed." },
            { n: "3", c: "#7c3aed", t: "Download PNG", d: "Preview the result and download the PNG at exact pixel dimensions specified." },
          ].map(s => (
            <div className="tool-step" key={s.n}>
              <div className="tool-step-n" style={{ background: s.c }}>{s.n}</div>
              <h3>{s.t}</h3><p>{s.d}</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
