"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, FileSearch } from "lucide-react";
import { pdfToWordOcr, getDownloadUrl, downloadWithAuth } from "@/lib/api-client";
import { useTaskPolling } from "@/hooks/useTaskPolling";
import { usePdfMeta } from "@/hooks/usePdfMeta";
import CloudPickButtons from "@/components/CloudPickButtons";

function fmt(b: number) { return b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

export default function PdfToWordOcrPage() {
  const [file, setFile] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { pct, label, done, failed, result, error: pollErr, reset: resetPoll } = useTaskPolling(taskId);
  const { thumbUrl } = usePdfMeta(file, true);

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setTaskId(null); setSubmitErr(null); resetPoll();
  };
  const reset = () => { setFile(null); setTaskId(null); setSubmitErr(null); resetPoll(); };

  const handleConvert = async () => {
    if (!file) return;
    setSubmitting(true); setSubmitErr(null);
    try {
      const data = await pdfToWordOcr(file);
      setTaskId(data.task_id);
    } catch (e) { setSubmitErr(e instanceof Error ? e.message : "Upload failed"); }
    finally { setSubmitting(false); }
  };

  const isProcessing = submitting || (!!taskId && !done && !failed);
  const dlUrl = done && result?.download_url ? getDownloadUrl(result.download_url as string) : null;
  const outputName = file ? `${baseName(file)}_ocr.docx` : "document_ocr.docx";
  const err = submitErr || (failed ? (pollErr ?? "Conversion failed") : null);

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>PDF to Word (OCR)</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#4f46e5,#7c3aed)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)" }}>
            <FileSearch size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>PDF to Word (OCR)</h1>
            <span className="tool-badge" style={{ background: "rgba(99,102,241,0.1)", color: "#6366f1" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#6366f1", flexShrink: 0 }} />
              Server-side · Tesseract + DOCX
            </span>
            <p className="tool-desc">OCR-powered PDF to Word conversion — works on scanned and image-based PDFs that standard converters can&apos;t handle.</p>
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
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop scanned PDF now!" : "Drop a scanned PDF or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">Uses OCR to extract text from image-based PDFs</p>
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
                {thumbUrl && <img src={thumbUrl} alt="" className="tool-thumb" />}
                <span className="tool-file-badge">PDF</span>
                <span className="tool-file-name">{file.name}</span>
                <span className="tool-file-meta">{fmt(file.size)}</span>
                <button className="tool-file-rm" onClick={reset}><X size={13} /></button>
              </div>
            </div>
          )}
          {isProcessing && (
            <div className="tool-progress">
              <div className="tool-progress-label">
                <span>{label}</span><span>{pct}%</span>
              </div>
              <div className="tool-progress-track">
                <div className="tool-progress-fill" style={{ width: `${pct}%`, background: "linear-gradient(90deg,#4f46e5,#7c3aed)", transition: "width 0.4s ease" }} />
              </div>
              {pct > 15 && <p style={{ fontSize: 11, color: "#94a3b8", marginTop: 6, textAlign: "center" }}>First run may take 30–60s while OCR models load</p>}
            </div>
          )}
          {err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {done && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Scanned PDF converted to Word</span></div>
              <div className="tool-result-body"><div className="tool-result-btns">
                <button className="tool-dl-btn" onClick={() => dlUrl && downloadWithAuth(dlUrl, outputName)}><Download size={15} /> Download {outputName}</button>
                <button className="tool-ghost-btn" onClick={reset}>Convert another</button>
              </div></div>
            </div>
          )}
          {file && !done && <button className="tool-cta" onClick={handleConvert} disabled={isProcessing} style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)" }}>{isProcessing ? <><span className="tool-spinner" />OCR + converting…</> : "Convert to Word →"}</button>}
          {!file && <button className="tool-cta" disabled style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)" }}>Select a scanned PDF</button>}
          <p className="tool-priv">🔒 Processed via Tesseract OCR. File auto-deleted from server within 10 minutes.</p>
        </div>
      </div>
      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[{ n: "1", c: "#6366f1", t: "Upload scanned PDF", d: "Drop a scanned or image-based PDF — no text layer needed." }, { n: "2", c: "#7c3aed", t: "Tesseract OCR", d: "Tesseract reads each page image and extracts text into a structured .docx." }, { n: "3", c: "#2563eb", t: "Download Word", d: "Get an editable .docx with all recognized text." }].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background: s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
