"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, FileText } from "lucide-react";
import { pdfToWord, getDownloadUrl } from "@/lib/api-client";
import CloudPickButtons from "@/components/CloudPickButtons";
import RelatedTools from "@/components/RelatedTools";
import { usePdfMeta } from "@/hooks/usePdfMeta";
import { useSimulatedProgress } from "@/hooks/useSimulatedProgress";
import { useConversionHistory, timeAgo } from "@/hooks/useConversionHistory";

type State = "idle" | "processing" | "done" | "error";
function fmt(b: number) { return b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

export default function PdfToWordPage() {
  const [file,  setFile]  = useState<File | null>(null);
  const [over,  setOver]  = useState(false);
  const [state, setState] = useState<State>("idle");
  const [dlUrl, setDlUrl] = useState<string | null>(null);
  const [err,   setErr]   = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { pageCount } = usePdfMeta(file);
  const prog = useSimulatedProgress();
  const { addEntry, history, clearHistory } = useConversionHistory();

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null); prog.reset();
  };
  const reset = () => { setFile(null); setDlUrl(null); setState("idle"); setErr(null); prog.reset(); };

  const handleConvert = async () => {
    if (!file) return;
    setState("processing"); setErr(null);
    prog.start();
    try {
      const data = await pdfToWord(file);
      prog.finish();
      setDlUrl(getDownloadUrl(data.download_url));
      setState("done");
      addEntry({ toolSlug: "pdf-to-word", toolName: "PDF to Word", inputName: file.name, outputName: `${baseName(file)}.docx` });
    } catch (e) {
      prog.reset();
      setErr(e instanceof Error ? e.message : "Conversion failed"); setState("error");
    }
  };

  const outputName = file ? `${baseName(file)}.docx` : "document.docx";

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>PDF to Word</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#f59e0b,#f97316)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#f59e0b,#f97316)" }}>
            <FileText size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>PDF to Word</h1>
            <span className="tool-badge" style={{ background: "rgba(245,158,11,0.1)", color: "#f59e0b" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#f59e0b", flexShrink: 0 }} />
              Server-side · Auto-purged 10 min
            </span>
            <p className="tool-desc">Convert PDF to an editable .docx file with pdf2docx. Formatting, tables, and images are preserved. File auto-deleted after 10 min.</p>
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
              <div className="w-11 h-11 rounded-2xl bg-white border border-amber-100 shadow-sm flex items-center justify-center text-amber-500 mb-3"><Upload size={20} strokeWidth={2.2} /></div>
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop PDF now!" : "Drop a PDF or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">Converts to .docx preserving layout and tables</p>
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
              <div className="tool-progress-row">
                <span>{prog.label}</span>
                <span className="tool-progress-pct">{prog.pct}%</span>
              </div>
              <div className="tool-progress-track">
                <div className="tool-progress-fill pct-mode" style={{ width:`${prog.pct}%`, background: "linear-gradient(90deg,#f59e0b,#f97316)" }} />
              </div>
            </div>
          )}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Converted to Word successfully</span></div>
              <div className="tool-result-body">
                <div className="tool-result-btns">
                  <a href={dlUrl} download={outputName} className="tool-dl-btn"><Download size={15} /> Download {outputName}</a>
                  <button className="tool-ghost-btn" onClick={reset}>Convert another</button>
                </div>
              </div>
              <RelatedTools currentSlug="pdf-to-word" />
            </div>
          )}
          {file && state !== "done" && <button className="tool-cta" onClick={handleConvert} disabled={state === "processing"} style={{ background: "linear-gradient(135deg,#f59e0b,#f97316)" }}>{state === "processing" ? <><span className="tool-spinner" />Converting…</> : "Convert to .docx →"}</button>}
          {!file && <button className="tool-cta" disabled style={{ background: "linear-gradient(135deg,#f59e0b,#f97316)" }}>Select a PDF first</button>}
          <p className="tool-priv">🔒 Processed via pdf2docx. File auto-deleted from server within 10 minutes.</p>

          {history.filter(h => h.toolSlug === "pdf-to-word").length > 0 && (
            <div className="tool-history">
              <div className="tool-history-header">
                <p className="tool-history-title">Recent conversions</p>
                <button className="tool-history-clear" onClick={clearHistory}>Clear</button>
              </div>
              {history.filter(h => h.toolSlug === "pdf-to-word").slice(0, 4).map(h => (
                <div key={h.id} className="tool-history-row">
                  <div className="tool-history-icon">
                    <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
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
          {[{ n: "1", c: "#f59e0b", t: "Upload PDF", d: "Drop any PDF. Sent securely over HTTPS to our server." }, { n: "2", c: "#f97316", t: "pdf2docx converts", d: "Python's pdf2docx preserves layout, tables, and images in the .docx file." }, { n: "3", c: "#10b981", t: "Download & purge", d: "Download the .docx file. The PDF is auto-deleted within 10 minutes." }].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background: s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
