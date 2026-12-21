"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Eye } from "lucide-react";
import { ocrPdf, getDownloadUrl, downloadWithAuth } from "@/lib/api-client";
import CloudPickButtons from "@/components/CloudPickButtons";
import { usePdfMeta } from "@/hooks/usePdfMeta";
import { useTaskPolling } from "@/hooks/useTaskPolling";

function fmt(b: number) { return b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

const LANGS = [
  { v: "eng", l: "English" },
  { v: "hin", l: "Hindi" },
  { v: "mar", l: "Marathi" },
  { v: "eng+hin", l: "EN + HI" },
  { v: "eng+hin+mar", l: "EN + HI + MR" },
];

export default function OcrPdfPage() {
  const [file, setFile] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const [lang, setLang] = useState("eng");
  const [taskId, setTaskId] = useState<string | null>(null);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const { pageCount, thumbUrl } = usePdfMeta(file, true);
  const { pct, label, done, failed, result, error, reset: resetPoll } = useTaskPolling(taskId);

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setTaskId(null); setSubmitErr(null); setSubmitting(false); resetPoll();
  };

  const reset = () => {
    setFile(null); setTaskId(null); setSubmitErr(null); setSubmitting(false); resetPoll();
  };

  const handleOcr = async () => {
    if (!file) return;
    setSubmitting(true); setSubmitErr(null); setTaskId(null); resetPoll();
    try {
      const data = await ocrPdf(file, lang);
      setTaskId(data.task_id);
    } catch (e) {
      setSubmitErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setSubmitting(false);
    }
  };

  const isProcessing = submitting || (!!taskId && !done && !failed);
  const outputName = file ? `${baseName(file)}_ocr.pdf` : "ocr.pdf";
  const dlUrl = done && result?.download_url ? getDownloadUrl(result.download_url as string) : null;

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
              Server-side · Tesseract · Real-time progress
            </span>
            <p className="tool-desc">
              Make scanned PDFs text-searchable using Tesseract OCR. Supports English, Hindi, and
              Marathi — including mixed-language documents. Progress updates while processing.
            </p>
          </div>
        </div>

        <div className="tool-body">
          {!file && (
            <div
              role="button" tabIndex={0}
              className={`lum-dropzone py-8 px-5 flex flex-col items-center text-center ${over ? "is-over" : ""}`}
              onClick={() => inputRef.current?.click()}
              onKeyDown={e => e.key === "Enter" && inputRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={e => { e.preventDefault(); setOver(false); setFileInput(e.dataTransfer.files[0] ?? null); }}
            >
              <div className="w-11 h-11 rounded-2xl bg-white border border-violet-100 shadow-sm flex items-center justify-center text-violet-500 mb-3">
                <Upload size={20} strokeWidth={2.2} />
              </div>
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop scanned PDF now!" : "Drop a scanned PDF or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">Makes text searchable and selectable via Tesseract OCR</p>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 16 }} onClick={e => e.stopPropagation()}>
                <button type="button" onClick={e => { e.stopPropagation(); inputRef.current?.click(); }} className="lum-btn-primary text-xs px-5 py-2">Select File</button>
                <CloudPickButtons onFile={setFileInput} />
              </div>
              <input ref={inputRef} type="file" accept="application/pdf" className="hidden"
                onChange={e => setFileInput(e.target.files?.[0] ?? null)} onClick={e => e.stopPropagation()} />
            </div>
          )}

          {file && (
            <div className="tool-file-list">
              <div className="tool-file-row">
                {thumbUrl && <img src={thumbUrl} alt="" className="tool-thumb" />}
                <span className="tool-file-badge">PDF</span>
                <span className="tool-file-name">{file.name}</span>
                <span className="tool-file-meta">{fmt(file.size)}</span>
                {pageCount > 0 && <span className="tool-file-pages">{pageCount}p</span>}
                {!isProcessing && !done && <button className="tool-file-rm" onClick={reset}><X size={13} /></button>}
              </div>
            </div>
          )}

          {file && !done && (
            <div className="tool-options">
              <p style={{ fontSize: 12, fontWeight: 600, color: "#64748b", marginBottom: 8, letterSpacing: "0.03em", textTransform: "uppercase" }}>
                OCR Language
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {LANGS.map(l => (
                  <button key={l.v} type="button" disabled={isProcessing}
                    onClick={() => setLang(l.v)}
                    style={{
                      padding: "7px 14px", borderRadius: 20, fontSize: 12, fontWeight: 600,
                      border: lang === l.v ? "2px solid #7c3aed" : "1.5px solid #e2e8f0",
                      background: lang === l.v ? "rgba(124,58,237,0.08)" : "#fff",
                      color: lang === l.v ? "#7c3aed" : "#64748b",
                      cursor: isProcessing ? "default" : "pointer",
                      outline: "none",
                    }}>
                    {l.l}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isProcessing && (
            <div className="tool-progress">
              <div className="tool-progress-row">
                <span>{label}</span>
                <span className="tool-progress-pct">{pct}%</span>
              </div>
              <div className="tool-progress-track">
                <div className="tool-progress-fill pct-mode"
                  style={{ width: `${pct}%`, background: "linear-gradient(90deg,#7c3aed,#4f46e5)" }} />
              </div>
              <p style={{ fontSize: 11, color: "#94a3b8", marginTop: 6 }}>
                OCR can take 10–60 seconds depending on page count. Keep this tab open.
              </p>
            </div>
          )}

          {(submitErr || (failed && error)) && (
            <div className="tool-err"><AlertCircle size={16} />{submitErr ?? error}</div>
          )}

          {done && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>OCR complete — text is now searchable</span></div>
              <div className="tool-result-body">
                <div className="tool-result-btns">
                  <button className="tool-dl-btn" onClick={() => dlUrl && downloadWithAuth(dlUrl, outputName)}>
                    <Download size={15} /> Download {outputName}
                  </button>
                  <button className="tool-ghost-btn" onClick={reset}>OCR another PDF</button>
                </div>
              </div>
            </div>
          )}

          {file && !done && (
            <button className="tool-cta" onClick={handleOcr} disabled={isProcessing}
              style={{ background: "linear-gradient(135deg,#7c3aed,#4f46e5)" }}>
              {submitting
                ? <><span className="tool-spinner" />Uploading…</>
                : isProcessing
                ? <><span className="tool-spinner" />Running OCR…</>
                : `Make PDF searchable (${LANGS.find(l => l.v === lang)?.l ?? lang}) →`}
            </button>
          )}

          <p className="tool-priv">🔒 Processed server-side via Tesseract OCR. File auto-deleted within 10 minutes.</p>
        </div>
      </div>

      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[
            { n: "1", c: "#7c3aed", t: "Upload PDF", d: "Drop any scanned PDF. Uploaded over HTTPS and queued for processing." },
            { n: "2", c: "#6366f1", t: "Tesseract OCR", d: "Text is extracted page-by-page and embedded into the PDF. Real-time progress shown." },
            { n: "3", c: "#4f46e5", t: "Download", d: "Get a searchable, selectable PDF. Original deleted from server within 10 minutes." },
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
