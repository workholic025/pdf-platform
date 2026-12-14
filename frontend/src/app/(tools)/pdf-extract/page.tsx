"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Copy, Check } from "lucide-react";
import { extractPdf, getDownloadUrl } from "@/lib/api-client";
import CloudPickButtons from "@/components/CloudPickButtons";
import RelatedTools from "@/components/RelatedTools";
import { usePdfMeta } from "@/hooks/usePdfMeta";
import { useConversionHistory, timeAgo } from "@/hooks/useConversionHistory";

type State = "idle" | "processing" | "done" | "error";
function fmt(b: number) { return b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

export default function PdfExtractPage() {
  const [file,     setFile]     = useState<File | null>(null);
  const [over,     setOver]     = useState(false);
  const [state,    setState]    = useState<State>("idle");
  const [dlUrl,    setDlUrl]    = useState<string | null>(null);
  const [preview,  setPreview]  = useState<string | null>(null);
  const [err,      setErr]      = useState<string | null>(null);
  const [copied,   setCopied]   = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const { pageCount } = usePdfMeta(file);
  const { addEntry, history, clearHistory } = useConversionHistory();

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setDlUrl(null); setPreview(null); setState("idle"); setErr(null);
  };
  const reset = () => { setFile(null); setDlUrl(null); setPreview(null); setState("idle"); setErr(null); setCopied(false); };

  const handleExtract = async () => {
    if (!file) return;
    setState("processing"); setErr(null);
    try {
      const data = await extractPdf(file);
      if (data.download_url) setDlUrl(getDownloadUrl(data.download_url));
      if (data.text_preview) setPreview(data.text_preview);
      setState("done");
      addEntry({ toolSlug: "pdf-extract", toolName: "PDF Extract", inputName: file.name, outputName: `${baseName(file)}_extracted.json` });
    } catch (e) { setErr(e instanceof Error ? e.message : "Extraction failed"); setState("error"); }
  };

  const copyText = async () => {
    if (!preview) return;
    try {
      await navigator.clipboard.writeText(preview);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard unavailable */ }
  };

  const outputName = file ? `${baseName(file)}_extracted.json` : "extracted.json";

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>PDF Extract</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#0ea5e9,#10b981)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#0ea5e9,#10b981)" }}>
            <Download size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>PDF Extract</h1>
            <span className="tool-badge" style={{ background: "rgba(14,165,233,0.1)", color: "#0ea5e9" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#0ea5e9", flexShrink: 0 }} />
              Server-side · pdfplumber
            </span>
            <p className="tool-desc">Pull text and tables from any PDF document. Returns structured JSON with per-page text content and extracted tables.</p>
          </div>
        </div>
        <div className="tool-body">
          {!file && (
            <div role="button" tabIndex={0} className={`lum-dropzone py-8 px-5 flex flex-col items-center text-center ${over ? "is-over" : ""}`}
              onClick={() => inputRef.current?.click()}
              onKeyDown={e => e.key === "Enter" && inputRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={e => { e.preventDefault(); setOver(false); setFileInput(e.dataTransfer.files[0] ?? null); }}>
              <div className="w-11 h-11 rounded-2xl bg-white border border-sky-100 shadow-sm flex items-center justify-center text-sky-500 mb-3"><Upload size={20} strokeWidth={2.2} /></div>
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop PDF now!" : "Drop a PDF or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">Extracts text and tables into structured JSON</p>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 16 }} onClick={e => e.stopPropagation()}>
                <button type="button" onClick={e => { e.stopPropagation(); inputRef.current?.click(); }} className="lum-btn-primary text-xs px-5 py-2">Select File</button>
                <CloudPickButtons onFile={setFileInput} />
              </div>
              <input ref={inputRef} type="file" accept="application/pdf" className="hidden" onChange={e => setFileInput(e.target.files?.[0] ?? null)} onClick={e => e.stopPropagation()} />
            </div>
          )}
          {file && (
            <div className="tool-file-list">
              <div className="tool-file-row">
                <span className="tool-file-badge">PDF</span>
                <span className="tool-file-name">{file.name}</span>
                <span className="tool-file-meta">{fmt(file.size)}</span>
                {pageCount > 0 && <span className="tool-file-pages">{pageCount}p</span>}
                <button className="tool-file-rm" onClick={reset}><X size={13} /></button>
              </div>
            </div>
          )}
          {state === "processing" && (
            <div className="tool-progress">
              <div className="tool-progress-label"><span>Extracting content…</span></div>
              <div className="tool-progress-track"><div className="tool-progress-fill indeterminate" style={{ background: "linear-gradient(90deg,#0ea5e9,#10b981)" }} /></div>
            </div>
          )}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Content extracted successfully</span></div>
              <div className="tool-result-body">
                {preview && (
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: "var(--lum-ink-muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Text preview</span>
                      <button className={`tool-copy-btn ${copied ? "copied" : ""}`} onClick={copyText}>
                        {copied ? <><Check size={12} /> Copied!</> : <><Copy size={12} /> Copy text</>}
                      </button>
                    </div>
                    <div className="tool-text-out">{preview.slice(0, 500)}{preview.length > 500 ? "…" : ""}</div>
                  </div>
                )}
                <div className="tool-result-btns">
                  {dlUrl && <a href={dlUrl} download={outputName} className="tool-dl-btn"><Download size={15} /> Download {outputName}</a>}
                  <button className="tool-ghost-btn" onClick={reset}>Extract another</button>
                </div>
              </div>
              <RelatedTools currentSlug="pdf-extract" />
            </div>
          )}
          {file && state !== "done" && <button className="tool-cta" onClick={handleExtract} disabled={state === "processing"} style={{ background: "linear-gradient(135deg,#0ea5e9,#10b981)" }}>{state === "processing" ? <><span className="tool-spinner" />Extracting…</> : "Extract content →"}</button>}
          {!file && <button className="tool-cta" disabled style={{ background: "linear-gradient(135deg,#0ea5e9,#10b981)" }}>Select a PDF first</button>}
          <p className="tool-priv">🔒 Processed via pdfplumber. File auto-deleted from server within 10 minutes.</p>

          {history.length > 0 && (
            <div className="tool-history">
              <div className="tool-history-header">
                <p className="tool-history-title">Recent extractions</p>
                <button className="tool-history-clear" onClick={clearHistory}>Clear</button>
              </div>
              {history.filter(h => h.toolSlug === "pdf-extract").slice(0, 4).map(h => (
                <div key={h.id} className="tool-history-row">
                  <div className="tool-history-icon">
                    <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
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
          {[{ n: "1", c: "#0ea5e9", t: "Upload PDF", d: "Drop any PDF — text documents, reports, or mixed content." }, { n: "2", c: "#10b981", t: "pdfplumber extracts", d: "Text and table data are extracted page by page with structure preserved." }, { n: "3", c: "#059669", t: "Download JSON", d: "Get a structured JSON file with per-page text and table data." }].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background: s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
