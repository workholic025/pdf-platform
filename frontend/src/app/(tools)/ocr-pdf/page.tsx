"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Eye } from "lucide-react";
import { ocrPdf, getDownloadUrl } from "@/lib/api-client";
import CloudPickButtons from "@/components/CloudPickButtons";

type State = "idle" | "processing" | "done" | "error";
function fmt(b: number) { return b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

export default function OcrPdfPage() {
  const [file,  setFile]  = useState<File | null>(null);
  const [over,  setOver]  = useState(false);
  const [lang,  setLang]  = useState("eng");
  const [state, setState] = useState<State>("idle");
  const [dlUrl, setDlUrl] = useState<string | null>(null);
  const [err,   setErr]   = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null);
  };
  const reset = () => { setFile(null); setDlUrl(null); setState("idle"); setErr(null); };

  const handleOcr = async () => {
    if (!file) return;
    setState("processing"); setErr(null);
    try {
      const data = await ocrPdf(file, lang);
      setDlUrl(getDownloadUrl(data.download_url));
      setState("done");
    } catch (e) { setErr(e instanceof Error ? e.message : "OCR failed"); setState("error"); }
  };

  const outputName = file ? `${baseName(file)}_ocr.pdf` : "ocr.pdf";
  const langs = [{ v: "eng", l: "English" }, { v: "hin", l: "Hindi" }, { v: "mar", l: "Marathi" }, { v: "eng+hin", l: "EN + HI" }, { v: "eng+hin+mar", l: "EN + HI + MR" }];

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>OCR PDF</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#7c3aed,#4f46e5)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#7c3aed,#4f46e5)" }}>
            <Eye size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>OCR PDF</h1>
            <span className="tool-badge" style={{ background: "rgba(124,58,237,0.1)", color: "#7c3aed" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#7c3aed", flexShrink: 0 }} />
              Server-side · Tesseract
            </span>
            <p className="tool-desc">Make scanned PDFs text-searchable using Tesseract OCR. Supports English, Hindi, and Marathi — including mixed-language documents.</p>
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
              <div className="w-11 h-11 rounded-2xl bg-white border border-violet-100 shadow-sm flex items-center justify-center text-violet-500 mb-3"><Upload size={20} strokeWidth={2.2} /></div>
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop scanned PDF now!" : "Drop a scanned PDF or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">Makes text searchable and selectable via Tesseract OCR</p>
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
                <button className="tool-file-rm" onClick={reset}><X size={13} /></button>
              </div>
            </div>
          )}
          {file && state !== "done" && (
            <div className="tool-options">
              <span className="tool-opt-label">OCR language</span>
              <div className="tool-seg flex-wrap">
                {langs.map(l => (
                  <button key={l.v} className={`tool-seg-btn ${lang === l.v ? "active" : ""}`} onClick={() => setLang(l.v)}>{l.l}</button>
                ))}
              </div>
            </div>
          )}
          {state === "processing" && <div className="tool-progress"><div className="tool-progress-label"><span>Running OCR (may take 30–60s)…</span></div><div className="tool-progress-track"><div className="tool-progress-fill indeterminate" style={{ background: "linear-gradient(90deg,#7c3aed,#4f46e5)" }} /></div></div>}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>PDF is now text-searchable</span></div>
              <div className="tool-result-body"><div className="tool-result-btns">
                <a href={dlUrl} download={outputName} className="tool-dl-btn"><Download size={15} /> Download {outputName}</a>
                <button className="tool-ghost-btn" onClick={reset}>OCR another</button>
              </div></div>
            </div>
          )}
          {file && state !== "done" && <button className="tool-cta" onClick={handleOcr} disabled={state === "processing"} style={{ background: "linear-gradient(135deg,#7c3aed,#4f46e5)" }}>{state === "processing" ? <><span className="tool-spinner" />Running OCR…</> : "Make text-searchable →"}</button>}
          {!file && <button className="tool-cta" disabled style={{ background: "linear-gradient(135deg,#7c3aed,#4f46e5)" }}>Select a scanned PDF</button>}
          <p className="tool-priv">🔒 Processed via Tesseract OCR. File auto-deleted from server within 10 minutes.</p>
        </div>
      </div>
      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[{ n: "1", c: "#7c3aed", t: "Upload scanned PDF", d: "Drop any scanned or image-based PDF." }, { n: "2", c: "#4f46e5", t: "Tesseract OCR", d: "Tesseract extracts text from each page and embeds it invisibly behind the image." }, { n: "3", c: "#2563eb", t: "Download searchable PDF", d: "The result looks identical but text is now selectable and searchable." }].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background: s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
