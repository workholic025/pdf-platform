"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Monitor } from "lucide-react";
import { pdfToPowerpoint, getDownloadUrl } from "@/lib/api-client";
import CloudPickButtons from "@/components/CloudPickButtons";

type State = "idle" | "processing" | "done" | "error";
function fmt(b: number) { return b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

export default function PdfToPowerpointPage() {
  const [file,  setFile]  = useState<File | null>(null);
  const [over,  setOver]  = useState(false);
  const [state, setState] = useState<State>("idle");
  const [dlUrl, setDlUrl] = useState<string | null>(null);
  const [err,   setErr]   = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null);
  };
  const reset = () => { setFile(null); setDlUrl(null); setState("idle"); setErr(null); };

  const handleConvert = async () => {
    if (!file) return;
    setState("processing"); setErr(null);
    try {
      const data = await pdfToPowerpoint(file);
      setDlUrl(getDownloadUrl(data.download_url));
      setState("done");
    } catch (e) { setErr(e instanceof Error ? e.message : "Conversion failed"); setState("error"); }
  };

  const outputName = file ? `${baseName(file)}.pptx` : "presentation.pptx";

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>PDF to PowerPoint</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#4f46e5,#6366f1)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#4f46e5,#6366f1)" }}>
            <Monitor size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>PDF to PowerPoint</h1>
            <span className="tool-badge" style={{ background: "rgba(79,70,229,0.1)", color: "#4f46e5" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#4f46e5", flexShrink: 0 }} />
              Server-side · Auto-purged 10 min
            </span>
            <p className="tool-desc">Convert PDF slides into editable PowerPoint format. Text, images, and layout are extracted per page — text is selectable and editable, not a flat screenshot.</p>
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
              <div className="w-11 h-11 rounded-2xl bg-white border border-orange-100 shadow-sm flex items-center justify-center text-orange-500 mb-3"><Upload size={20} strokeWidth={2.2} /></div>
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop PDF now!" : "Drop a PDF or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">Each page becomes an editable PowerPoint slide</p>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 16 }} onClick={e => e.stopPropagation()}>
                <button type="button" onClick={e => { e.stopPropagation(); inputRef.current?.click(); }} className="lum-btn-primary text-xs px-5 py-2">Select File</button>
                <CloudPickButtons onFile={setFileInput} accept={[".ppt", ".pptx"]} />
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
                <button className="tool-file-rm" onClick={reset}><X size={13} /></button>
              </div>
            </div>
          )}
          {state === "processing" && <div className="tool-progress"><div className="tool-progress-label"><span>Converting to PowerPoint…</span></div><div className="tool-progress-track"><div className="tool-progress-fill indeterminate" style={{ background: "linear-gradient(90deg,#4f46e5,#6366f1)" }} /></div></div>}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Converted to PowerPoint</span></div>
              <div className="tool-result-body"><div className="tool-result-btns">
                <a href={dlUrl} download={outputName} className="tool-dl-btn"><Download size={15} /> Download {outputName}</a>
                <button className="tool-ghost-btn" onClick={reset}>Convert another</button>
              </div></div>
            </div>
          )}
          {file && state !== "done" && <button className="tool-cta" onClick={handleConvert} disabled={state === "processing"} style={{ background: "linear-gradient(135deg,#4f46e5,#6366f1)" }}>{state === "processing" ? <><span className="tool-spinner" />Converting…</> : "Convert to .pptx →"}</button>}
          {!file && <button className="tool-cta" disabled style={{ background: "linear-gradient(135deg,#4f46e5,#6366f1)" }}>Select a PDF first</button>}
          <p className="tool-priv">🔒 Processed server-side. File auto-deleted from server within 10 minutes.</p>
        </div>
      </div>
      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[{ n: "1", c: "#4f46e5", t: "Upload PDF", d: "Drop any PDF — presentation PDFs work best." }, { n: "2", c: "#6366f1", t: "Page-to-slide", d: "Each PDF page is rendered as a full-resolution slide in the .pptx." }, { n: "3", c: "#6366f1", t: "Download PPTX", d: "Open in PowerPoint, add overlays, or repurpose as a template." }].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background: s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
