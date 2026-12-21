"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Gauge } from "lucide-react";
import { compressPdfRemote, getDownloadUrl } from "@/lib/api-client";
import CloudPickButtons from "@/components/CloudPickButtons";
import RelatedTools from "@/components/RelatedTools";
import { usePdfMeta } from "@/hooks/usePdfMeta";
import { useSimulatedProgress } from "@/hooks/useSimulatedProgress";
import { useConversionHistory, timeAgo } from "@/hooks/useConversionHistory";

type Quality  = "extreme" | "recommended" | "high";
type State    = "idle" | "compressing" | "done" | "error";
interface CompressResult {
  original_bytes: number;
  compressed_bytes: number;
  saved_percent: number;
  quality: string;
  download_url: string;
}

function fmt(b: number) {
  return b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`;
}
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

const PRESETS: { id: Quality; label: string; badge: string; desc: string; saving: string }[] = [
  {
    id:     "extreme",
    label:  "Extreme Compression",
    badge:  "Max reduction",
    desc:   "Aggressively resamples images. Best for upload limits or tight email quotas.",
    saving: "~55–80% saved",
  },
  {
    id:     "recommended",
    label:  "Recommended",
    badge:  "Best balance",
    desc:   "Resamples large images while keeping text and vectors perfectly crisp.",
    saving: "~30–55% saved",
  },
  {
    id:     "high",
    label:  "High Quality",
    badge:  "Least reduction",
    desc:   "Deflate / garbage-collect only — never modifies a single pixel. Great for archiving.",
    saving: "~5–25% saved",
  },
];

export default function CompressPdfPage() {
  const [file,    setFile]    = useState<File | null>(null);
  const [over,    setOver]    = useState(false);
  const [quality, setQuality] = useState<Quality>("recommended");
  const [state,   setState]   = useState<State>("idle");
  const [result,  setResult]  = useState<CompressResult | null>(null);
  const [err,     setErr]     = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { pageCount, thumbUrl } = usePdfMeta(file, true);
  const prog = useSimulatedProgress();
  const { addEntry, history, clearHistory } = useConversionHistory();

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setResult(null); setState("idle"); setErr(null); prog.reset();
  };
  const reset = () => { setFile(null); setResult(null); setState("idle"); setErr(null); prog.reset(); };

  const handleCompress = async () => {
    if (!file) return;
    setState("compressing"); setResult(null); setErr(null);
    prog.start();
    try {
      const data = await compressPdfRemote(file, quality);
      prog.finish();
      setResult(data); setState("done");
      addEntry({
        toolSlug:   "compress-pdf",
        toolName:   "Compress PDF",
        inputName:  file.name,
        outputName: `${baseName(file)}_compressed.pdf`,
      });
    } catch (e) {
      prog.reset();
      setErr(e instanceof Error ? e.message : "Compression failed"); setState("error");
    }
  };

  const outputName = file ? `${baseName(file)}_compressed.pdf` : "compressed.pdf";

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>Compress PDF</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#4f46e5,#7c3aed)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)" }}>
            <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 14h4v7H4zM10 9h4v12h-4zM16 4h4v17h-4z" />
            </svg>
          </div>
          <div className="tool-info">
            <h1>Compress PDF</h1>
            <span className="tool-badge" style={{ background: "rgba(79,70,229,0.1)", color: "#4f46e5" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#4f46e5", flexShrink: 0 }} />
              Server-side · Auto-purged 10 min
            </span>
            <p className="tool-desc">
              Reduce PDF file size without rasterising text. Choose your quality level — vectors and
              fonts stay crisp; only oversized raster images are resampled.
            </p>
          </div>
        </div>

        <div className="tool-body">
          {/* Drop zone */}
          {!file && (
            <div
              role="button" tabIndex={0} aria-label="Drop a PDF to compress"
              className={`lum-dropzone py-8 px-5 flex flex-col items-center text-center ${over ? "is-over" : ""}`}
              onClick={() => inputRef.current?.click()}
              onKeyDown={e => e.key === "Enter" && inputRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={e => { e.preventDefault(); setOver(false); setFileInput(e.dataTransfer.files[0] ?? null); }}
            >
              <div className="w-11 h-11 rounded-2xl bg-white border border-indigo-100 shadow-sm flex items-center justify-center text-indigo-600 mb-3">
                <Upload size={20} strokeWidth={2.2} />
              </div>
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop PDF now!" : "Drop a PDF or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">Single PDF — server compresses and returns a smaller version</p>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 16 }} onClick={e => e.stopPropagation()}>
                <button type="button" onClick={e => { e.stopPropagation(); inputRef.current?.click(); }} className="lum-btn-primary text-xs px-5 py-2">Select File</button>
                <CloudPickButtons onFile={setFileInput} />
              </div>
              <input ref={inputRef} type="file" accept="application/pdf" className="hidden"
                onChange={e => setFileInput(e.target.files?.[0] ?? null)} onClick={e => e.stopPropagation()} />
            </div>
          )}

          {/* File row */}
          {file && (
            <div className="tool-file-list">
              <div className="tool-file-row">
                {thumbUrl && <img src={thumbUrl} alt="" className="tool-thumb" />}
                <span className="tool-file-badge">PDF</span>
                <span className="tool-file-name">{file.name}</span>
                <span className="tool-file-meta">{fmt(file.size)}</span>
                {pageCount > 0 && <span className="tool-file-pages">{pageCount}p</span>}
                <button className="tool-file-rm" onClick={reset}><X size={13} /></button>
              </div>
            </div>
          )}

          {/* Quality preset cards */}
          {file && state !== "done" && (
            <div className="tool-options" style={{ paddingBottom: 0 }}>
              <p style={{ fontSize: 12, fontWeight: 600, color: "#64748b", marginBottom: 10, letterSpacing: "0.03em", textTransform: "uppercase" }}>
                Quality preset
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
                {PRESETS.map(p => {
                  const active = quality === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={state === "compressing"}
                      onClick={() => setQuality(p.id)}
                      style={{
                        textAlign: "left",
                        padding: "12px 14px",
                        borderRadius: 12,
                        border: active ? "2px solid #4f46e5" : "1.5px solid #e2e8f0",
                        background: active ? "rgba(79,70,229,0.05)" : "#fff",
                        cursor: state === "compressing" ? "default" : "pointer",
                        transition: "border 0.15s, background 0.15s",
                        outline: "none",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 5 }}>
                        <Gauge size={13} color={active ? "#4f46e5" : "#94a3b8"} strokeWidth={2.2} />
                        <span style={{ fontSize: 12, fontWeight: 700, color: active ? "#4f46e5" : "#334155" }}>
                          {p.label}
                        </span>
                      </div>
                      <span style={{
                        display: "inline-block",
                        fontSize: 10,
                        fontWeight: 600,
                        padding: "2px 7px",
                        borderRadius: 20,
                        marginBottom: 6,
                        background: active ? "rgba(79,70,229,0.1)" : "#f1f5f9",
                        color: active ? "#4f46e5" : "#64748b",
                      }}>
                        {p.badge}
                      </span>
                      <p style={{ fontSize: 11, color: "#64748b", lineHeight: 1.5, marginBottom: 5 }}>
                        {p.desc}
                      </p>
                      <p style={{ fontSize: 11, fontWeight: 600, color: active ? "#4f46e5" : "#94a3b8" }}>
                        {p.saving}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Progress */}
          {state === "compressing" && (
            <div className="tool-progress">
              <div className="tool-progress-row">
                <span>{prog.label}</span>
                <span className="tool-progress-pct">{prog.pct}%</span>
              </div>
              <div className="tool-progress-track">
                <div className="tool-progress-fill pct-mode" style={{ width: `${prog.pct}%`, background: "linear-gradient(90deg,#4f46e5,#7c3aed)" }} />
              </div>
            </div>
          )}

          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}

          {/* Result */}
          {state === "done" && result && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Compression complete</span></div>
              <div className="tool-result-body">
                {/* Before → After size badge */}
                <div style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "14px 18px",
                  borderRadius: 12,
                  background: "linear-gradient(135deg,rgba(79,70,229,0.06),rgba(124,58,237,0.06))",
                  border: "1px solid rgba(79,70,229,0.15)",
                  marginBottom: 14,
                  flexWrap: "wrap",
                }}>
                  <div style={{ textAlign: "center", minWidth: 70 }}>
                    <div style={{ fontSize: 20, fontWeight: 800, color: "#334155" }}>{fmt(result.original_bytes)}</div>
                    <div style={{ fontSize: 10, color: "#94a3b8", fontWeight: 600, letterSpacing: "0.03em", textTransform: "uppercase" }}>Original</div>
                  </div>
                  <div style={{ fontSize: 20, color: "#cbd5e1", fontWeight: 300, flexShrink: 0 }}>→</div>
                  <div style={{ textAlign: "center", minWidth: 70 }}>
                    <div style={{ fontSize: 20, fontWeight: 800, color: "#4f46e5" }}>{fmt(result.compressed_bytes)}</div>
                    <div style={{ fontSize: 10, color: "#94a3b8", fontWeight: 600, letterSpacing: "0.03em", textTransform: "uppercase" }}>Compressed</div>
                  </div>
                  <div style={{
                    marginLeft: "auto",
                    padding: "6px 14px",
                    borderRadius: 20,
                    background: "linear-gradient(135deg,#4f46e5,#7c3aed)",
                    color: "#fff",
                    fontSize: 15,
                    fontWeight: 800,
                    whiteSpace: "nowrap",
                  }}>
                    {result.saved_percent}% saved
                  </div>
                </div>

                <div className="tool-result-btns">
                  <a href={getDownloadUrl(result.download_url)} download={outputName} className="tool-dl-btn">
                    <Download size={15} /> Download {outputName}
                  </a>
                  <button className="tool-ghost-btn" onClick={reset}>Compress another</button>
                </div>
              </div>
              <RelatedTools currentSlug="compress-pdf" />
            </div>
          )}

          {/* CTA */}
          {file && state !== "done" && (
            <button
              className="tool-cta"
              onClick={handleCompress}
              disabled={state === "compressing"}
              style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)" }}
            >
              {state === "compressing"
                ? <><span className="tool-spinner" />Compressing…</>
                : `Compress PDF (${PRESETS.find(p => p.id === quality)?.label}) →`
              }
            </button>
          )}
          {!file && (
            <button className="tool-cta" disabled style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)" }}>
              Select a PDF to compress
            </button>
          )}
          <p className="tool-priv">🔒 Processed server-side via PyMuPDF. Text and vectors are never rasterised. File auto-deleted within 10 minutes.</p>

          {/* History */}
          {history.filter(h => h.toolSlug === "compress-pdf").length > 0 && (
            <div className="tool-history">
              <div className="tool-history-header">
                <p className="tool-history-title">Recent compressions</p>
                <button className="tool-history-clear" onClick={clearHistory}>Clear</button>
              </div>
              {history.filter(h => h.toolSlug === "compress-pdf").slice(0, 4).map(h => (
                <div key={h.id} className="tool-history-row">
                  <div className="tool-history-icon">
                    <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 14h4v7H4zM10 9h4v12h-4zM16 4h4v17h-4z" />
                    </svg>
                  </div>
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
            { n: "1", c: "#4f46e5", t: "Upload PDF",        d: "Drop any PDF. Sent over HTTPS to the server." },
            { n: "2", c: "#6366f1", t: "Pick quality level", d: "Extreme resamples images aggressively. High Quality deflates streams only — text stays razor-sharp." },
            { n: "3", c: "#7c3aed", t: "Download & done",   d: "Compressed PDF returned. Original deleted from server within 10 min." },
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
