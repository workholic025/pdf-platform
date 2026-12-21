"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Globe, RefreshCw, Download, AlertCircle, FileText,
  ChevronDown, Loader2, ArrowLeft,
} from "lucide-react";
import { webToPdf, webPreview, getDownloadUrl } from "@/lib/api-client";

type State = "idle" | "loading-preview" | "preview" | "processing" | "done" | "error";

const SCREEN_SIZES = [
  { label: "Your screen",          value: "screen",  w: 0,    h: 0    },
  { label: "Desktop HD (1920px)",  value: "hd",      w: 1920, h: 1080 },
  { label: "Desktop (1440px)",     value: "desktop", w: 1440, h: 900  },
  { label: "Tablet (768px)",       value: "tablet",  w: 768,  h: 1024 },
  { label: "Mobile (375px)",       value: "mobile",  w: 375,  h: 812  },
];

const PAGE_SIZES = [
  { label: "A4  (210 × 297 mm)",      value: "A4"     },
  { label: "A3  (297 × 420 mm)",      value: "A3"     },
  { label: "A5  (148 × 210 mm)",      value: "A5"     },
  { label: 'US Letter  (8.5 × 11")',  value: "Letter" },
];

export default function WebToPdfPage() {
  const [urlInput,   setUrlInput]   = useState("");
  const [liveUrl,    setLiveUrl]    = useState("");
  const [state,      setState]      = useState<State>("idle");
  const [dlUrl,      setDlUrl]      = useState<string | null>(null);
  const [err,        setErr]        = useState<string | null>(null);
  const [screenSize, setScreenSize] = useState("desktop");
  const [pageSize,   setPageSize]   = useState("A4");
  const [landscape,  setLandscape]  = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Revoke object URL on unmount
  useEffect(() => {
    return () => { if (previewUrl) URL.revokeObjectURL(previewUrl); };
  }, [previewUrl]);

  const getViewport = () => {
    const s = SCREEN_SIZES.find(x => x.value === screenSize)!;
    if (s.value === "screen") {
      return {
        w: typeof window !== "undefined" ? window.innerWidth  : 1440,
        h: typeof window !== "undefined" ? window.innerHeight : 900,
      };
    }
    return { w: s.w, h: s.h };
  };

  const normaliseUrl = (u: string) =>
    u.startsWith("http://") || u.startsWith("https://") ? u : `https://${u}`;

  const takeScreenshot = async (full: string) => {
    setState("loading-preview");
    if (previewUrl) { URL.revokeObjectURL(previewUrl); setPreviewUrl(null); }
    const vp = getViewport();
    // Cap preview width at 1440 — wider than that adds no visual value
    const pw = Math.min(vp.w || 1440, 1440);
    const ph = vp.h || 900;
    try {
      const blobUrl = await webPreview(full, pw, ph);
      setPreviewUrl(blobUrl);
    } catch {
      // Fall back gracefully — still show URL card
    }
    setState("preview");
  };

  const openPreview = async () => {
    const u = urlInput.trim();
    if (!u) return;
    const full = normaliseUrl(u);
    setUrlInput(full);
    setLiveUrl(full);
    setDlUrl(null);
    setErr(null);
    await takeScreenshot(full);
  };

  const reload = async () => {
    if (!urlInput.trim() || state === "processing") return;
    const full = normaliseUrl(urlInput.trim());
    setUrlInput(full);
    setLiveUrl(full);
    await takeScreenshot(full);
  };

  const handleConvert = async () => {
    setState("processing");
    setErr(null);
    const vp = getViewport();
    try {
      const data = await webToPdf(urlInput, {
        viewportWidth:  vp.w,
        viewportHeight: vp.h,
        pageFormat:     pageSize,
        landscape,
      });
      setDlUrl(getDownloadUrl(data.download_url));
      setState("done");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Conversion failed");
      setState(previewUrl ? "preview" : "error");
    }
  };

  const reset = () => {
    if (previewUrl) { URL.revokeObjectURL(previewUrl); setPreviewUrl(null); }
    setUrlInput(""); setLiveUrl(""); setDlUrl(null);
    setState("idle"); setErr(null);
  };

  const urlHost = (() => { try { return new URL(urlInput).hostname; } catch { return "webpage"; } })();
  const outputName = `${urlHost.replace(/[^a-z0-9.-]/gi, "_")}.pdf`;

  /* ── Idle entry card ─────────────────────────────────── */
  if (state === "idle") {
    return (
      <main className="tool-page">
        <div className="tool-breadcrumb">
          <Link href="/">DoxPDF</Link><span>›</span><span>Web to PDF</span>
        </div>

        <div className="tool-shell">
          <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#4f46e5,#7c3aed)" }} />
          <div className="tool-header">
            <div className="tool-icon" style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)" }}>
              <Globe size={26} color="#fff" strokeWidth={2.2} />
            </div>
            <div className="tool-info">
              <h1>Web to PDF</h1>
              <span className="tool-badge" style={{ background: "rgba(79,70,229,0.1)", color: "#4f46e5" }}>
                <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#4f46e5", flexShrink: 0 }} />
                Server-side · Headless Chromium
              </span>
              <p className="tool-desc">Save any public webpage as a pixel-perfect PDF — JavaScript rendered, all CSS applied, your chosen viewport &amp; paper size.</p>
            </div>
          </div>

          <div className="tool-body">
            <div className="tool-options">
              <span className="tool-opt-label">Web page URL</span>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  ref={inputRef}
                  type="url"
                  className="tool-input"
                  value={urlInput}
                  onChange={e => setUrlInput(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") openPreview(); }}
                  placeholder="https://example.com/article"
                  autoFocus
                />
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Paste any public URL — JavaScript executed, all styles captured before converting.
              </p>
            </div>

            <button
              className="tool-cta"
              onClick={openPreview}
              disabled={!urlInput.trim()}
              style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)" }}
            >
              <Globe size={16} /> Open Preview →
            </button>

            <p className="tool-priv">🔒 Rendered server-side via headless Chromium. Output PDF auto-deleted within 10 minutes.</p>
          </div>
        </div>

        <div className="tool-how">
          <h2 className="tool-how-title">How it works</h2>
          <div className="tool-steps">
            {[
              { n: "1", t: "Enter URL",          d: "Paste any public URL — blog posts, articles, docs, landing pages." },
              { n: "2", t: "Preview & configure", d: "See a live screenshot, pick your screen size, page format, and orientation." },
              { n: "3", t: "Download PDF",        d: "Get a full-fidelity PDF rendered by headless Chromium — JS executed, all CSS applied." },
            ].map(s => (
              <div className="tool-step" key={s.n}>
                <div className="tool-step-n" style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)" }}>{s.n}</div>
                <h3>{s.t}</h3><p>{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </main>
    );
  }

  /* ── Workspace (split-screen) ────────────────────────── */
  return (
    <div className="w2p-workspace">

      {/* ── Left: browser preview ── */}
      <div className="w2p-preview">

        {/* Fake browser chrome address bar */}
        <div className="w2p-preview-bar">
          <div className="w2p-browser-dots">
            <span /><span /><span />
          </div>
          <div className="w2p-browser-addr">
            <Globe size={11} style={{ color: "#6366f1", flexShrink: 0 }} />
            <span className="w2p-preview-url">{liveUrl}</span>
          </div>
          {state === "done" && (
            <span className="w2p-preview-pill w2p-preview-pill--ok">✓ PDF ready</span>
          )}
        </div>

        {/* Page body */}
        <div className="w2p-preview-frame">

          {/* Screenshot */}
          {previewUrl && (
            <div className="w2p-screenshot-wrap">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt={`Preview of ${urlHost}`}
                className="w2p-screenshot-img"
              />
            </div>
          )}

          {/* Fallback URL card — only when no screenshot and not currently loading */}
          {!previewUrl && state !== "loading-preview" && (
            <div className="w2p-url-card-wrap">
              <div className="w2p-url-card">
                <div className="w2p-url-card-fav">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`https://www.google.com/s2/favicons?domain=${urlHost}&sz=64`}
                    alt=""
                    className="w2p-url-card-fav-img"
                    onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
                  />
                </div>
                <div className="w2p-url-card-domain">{urlHost}</div>
                <div className="w2p-url-card-url">{liveUrl}</div>
                <a
                  href={liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w2p-url-card-open"
                >
                  Open in browser ↗
                </a>
              </div>

              <div className="w2p-preview-info">
                <Globe size={13} style={{ flexShrink: 0, opacity: 0.5, marginTop: 1 }} />
                <span>
                  Screenshot preview unavailable for this site. The PDF conversion
                  still runs server-side via headless Chromium and works with any public URL.
                </span>
              </div>
            </div>
          )}

          {/* Screenshot loading overlay */}
          {state === "loading-preview" && (
            <div className="w2p-preview-loading">
              <div className="w2p-preview-loading-inner">
                <div className="w2p-loading-ring">
                  <Loader2 size={30} className="w2p-spin" />
                </div>
                <span className="w2p-loading-title">Taking screenshot…</span>
                <span className="w2p-preview-loading-sub">
                  Rendering <strong>{urlHost}</strong> with headless Chromium.
                  <br />Usually 10–20 seconds.
                </span>
                <div className="w2p-loading-steps">
                  <span className="w2p-loading-step w2p-loading-step--active">⟳ Loading page…</span>
                  <span className="w2p-loading-step">○ Capture screenshot</span>
                </div>
              </div>
            </div>
          )}

          {/* PDF conversion overlay */}
          {state === "processing" && (
            <div className="w2p-preview-loading">
              <div className="w2p-preview-loading-inner">
                <div className="w2p-loading-ring">
                  <Loader2 size={30} className="w2p-spin" />
                </div>
                <span className="w2p-loading-title">Rendering page…</span>
                <span className="w2p-preview-loading-sub">
                  Headless Chromium is loading and capturing the page.
                  <br />Usually 10–30 seconds.
                </span>
                <div className="w2p-loading-steps">
                  <span className="w2p-loading-step w2p-loading-step--done">✓ URL validated</span>
                  <span className="w2p-loading-step w2p-loading-step--active">⟳ Rendering…</span>
                  <span className="w2p-loading-step">○ Generate PDF</span>
                </div>
              </div>
            </div>
          )}

          {/* Done overlay */}
          {state === "done" && (
            <div className="w2p-preview-done">
              <div className="w2p-preview-done-inner">
                <div className="w2p-done-check-big">✓</div>
                <span className="w2p-done-title">PDF generated</span>
                <span className="w2p-done-sub">{outputName}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Right: sidebar ── */}
      <aside className="w2p-sidebar">

        {/* Header */}
        <div className="w2p-sidebar-head">
          <div className="w2p-sidebar-icon">
            <Globe size={17} color="#fff" strokeWidth={2.3} />
          </div>
          <div>
            <div className="w2p-sidebar-title">Web to PDF</div>
            <div className="w2p-sidebar-sub">Headless Chromium</div>
          </div>
          <button className="w2p-back-icon" onClick={reset} title="Start over">
            <ArrowLeft size={15} />
          </button>
        </div>

        <div className="w2p-sidebar-scroll">

          {/* URL input */}
          <div className="w2p-ctrl">
            <label className="w2p-label">Website URL</label>
            <div className="w2p-url-row">
              <input
                type="url"
                className="w2p-url-input"
                value={urlInput}
                onChange={e => setUrlInput(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") openPreview(); }}
                placeholder="https://example.com"
                disabled={state === "processing" || state === "loading-preview"}
              />
              <button
                className="w2p-reload-btn"
                onClick={reload}
                disabled={state === "processing" || state === "loading-preview"}
                title="Reload preview"
              >
                {state === "loading-preview"
                  ? <Loader2 size={13} className="w2p-spin" />
                  : <RefreshCw size={13} />
                }
              </button>
            </div>
          </div>

          {/* Screen size */}
          <div className="w2p-ctrl">
            <label className="w2p-label">Screen size</label>
            <div className="w2p-select-wrap">
              <select
                className="w2p-select"
                value={screenSize}
                onChange={e => setScreenSize(e.target.value)}
                disabled={state === "processing" || state === "loading-preview"}
              >
                {SCREEN_SIZES.map(s => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
              <ChevronDown size={13} className="w2p-select-caret" />
            </div>
          </div>

          {/* Page size */}
          <div className="w2p-ctrl">
            <label className="w2p-label">Page size</label>
            <div className="w2p-select-wrap">
              <select
                className="w2p-select"
                value={pageSize}
                onChange={e => setPageSize(e.target.value)}
                disabled={state === "processing" || state === "loading-preview"}
              >
                {PAGE_SIZES.map(s => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
              <ChevronDown size={13} className="w2p-select-caret" />
            </div>
          </div>

          {/* Orientation */}
          <div className="w2p-ctrl">
            <label className="w2p-label">Orientation</label>
            <div className="w2p-orient-toggle">
              <button
                className={`w2p-orient-btn${!landscape ? " active" : ""}`}
                onClick={() => setLandscape(false)}
                disabled={state === "processing" || state === "loading-preview"}
              >
                <span className="w2p-page-icon w2p-page-portrait" />
                Portrait
              </button>
              <button
                className={`w2p-orient-btn${landscape ? " active" : ""}`}
                onClick={() => setLandscape(true)}
                disabled={state === "processing" || state === "loading-preview"}
              >
                <span className="w2p-page-icon w2p-page-landscape" />
                Landscape
              </button>
            </div>
          </div>

          {/* Error */}
          {state === "error" && err && (
            <div className="w2p-err">
              <AlertCircle size={13} style={{ flexShrink: 0, marginTop: 1 }} />
              {err}
            </div>
          )}

        </div>{/* end scroll */}

        {/* ── Footer actions ── */}
        <div className="w2p-sidebar-footer">
          {state === "done" && dlUrl ? (
            <div className="w2p-done">
              <div className="w2p-done-badge">✓ PDF generated successfully</div>
              <a href={dlUrl} download={outputName} className="w2p-dl-btn">
                <Download size={15} /> Download {outputName}
              </a>
              <button className="w2p-another-btn" onClick={reset}>
                Convert another URL
              </button>
            </div>
          ) : (
            <button
              className="w2p-convert-btn"
              onClick={handleConvert}
              disabled={state === "processing" || state === "loading-preview" || !urlInput.trim()}
            >
              {state === "processing" ? (
                <><Loader2 size={16} className="w2p-spin" /> Converting…</>
              ) : (
                <><FileText size={16} /> Convert to PDF</>
              )}
            </button>
          )}
          <p className="w2p-footer-note">🔒 Auto-deleted within 10 minutes</p>
        </div>
      </aside>
    </div>
  );
}
