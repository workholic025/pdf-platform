"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Globe } from "lucide-react";
import { translatePdf, getDownloadUrl, downloadWithAuth } from "@/lib/api-client";
import CloudPickButtons from "@/components/CloudPickButtons";
import { usePdfMeta } from "@/hooks/usePdfMeta";
import { useTaskPolling } from "@/hooks/useTaskPolling";

function fmt(b: number) { return b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

const LANGS = [
  { v: "en", l: "English" },
  { v: "hi", l: "Hindi" },
  { v: "mr", l: "Marathi" },
  { v: "fr", l: "French" },
  { v: "de", l: "German" },
  { v: "es", l: "Spanish" },
  { v: "ar", l: "Arabic" },
  { v: "zh", l: "Chinese" },
  { v: "ja", l: "Japanese" },
];

export default function TranslatePdfPage() {
  const [file,     setFile]     = useState<File | null>(null);
  const [over,     setOver]     = useState(false);
  const [source,   setSource]   = useState("en");
  const [target,   setTarget]   = useState("hi");
  const [taskId,   setTaskId]   = useState<string | null>(null);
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

  const handleTranslate = async () => {
    if (!file) return;
    setSubmitting(true); setSubmitErr(null); setTaskId(null); resetPoll();
    try {
      const data = await translatePdf(file, source, target);
      setTaskId(data.task_id);
    } catch (e) {
      setSubmitErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setSubmitting(false);
    }
  };

  const isProcessing = submitting || (!!taskId && !done && !failed);
  const targetLabel = LANGS.find(l => l.v === target)?.l ?? target;
  const outputName  = file ? `${baseName(file)}_${target}.pdf` : `translated_${target}.pdf`;
  const dlUrl = done && result?.download_url ? getDownloadUrl(result.download_url as string) : null;

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>Translate PDF</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#4f46e5,#6366f1)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#4f46e5,#6366f1)" }}>
            <Globe size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>Translate PDF (Offline)</h1>
            <span className="tool-badge" style={{ background: "rgba(79,70,229,0.1)", color: "#4f46e5" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#4f46e5", flexShrink: 0 }} />
              Server-side · Argos Offline · Real-time progress
            </span>
            <p className="tool-desc">Translate PDF content offline using Argos Translate — no LLM API, no cost, no data leaving our infrastructure. Progress updates while language packs load.</p>
          </div>
        </div>

        <div className="tool-body">
          {!file && (
            <div role="button" tabIndex={0}
              className={`lum-dropzone py-8 px-5 flex flex-col items-center text-center ${over ? "is-over" : ""}`}
              onClick={() => inputRef.current?.click()}
              onKeyDown={e => e.key === "Enter" && inputRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={e => { e.preventDefault(); setOver(false); setFileInput(e.dataTransfer.files[0] ?? null); }}>
              <div className="w-11 h-11 rounded-2xl bg-white border border-sky-100 shadow-sm flex items-center justify-center text-sky-500 mb-3">
                <Upload size={20} strokeWidth={2.2} />
              </div>
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop PDF now!" : "Drop a PDF or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">Offline translation — no cloud API, no extra cost</p>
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
              <div className="flex gap-4">
                <div className="flex-1">
                  <span className="tool-opt-label">Source language</span>
                  <select className="tool-input" value={source} disabled={isProcessing}
                    onChange={e => setSource(e.target.value)}>
                    {LANGS.map(l => <option key={l.v} value={l.v}>{l.l}</option>)}
                  </select>
                </div>
                <div className="flex items-end pb-2 text-slate-400 text-lg">→</div>
                <div className="flex-1">
                  <span className="tool-opt-label">Target language</span>
                  <select className="tool-input" value={target} disabled={isProcessing}
                    onChange={e => setTarget(e.target.value)}>
                    {LANGS.filter(l => l.v !== source).map(l => <option key={l.v} value={l.v}>{l.l}</option>)}
                  </select>
                </div>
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
                  style={{ width: `${pct}%`, background: "linear-gradient(90deg,#4f46e5,#6366f1)" }} />
              </div>
              <p style={{ fontSize: 11, color: "#94a3b8", marginTop: 6 }}>
                First run may take 30–90 s while language packs are loaded. Keep this tab open.
              </p>
            </div>
          )}

          {(submitErr || (failed && error)) && (
            <div className="tool-err"><AlertCircle size={16} />{submitErr ?? error}</div>
          )}

          {done && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Translated to {targetLabel}</span></div>
              <div className="tool-result-body">
                <div className="tool-result-btns">
                  <button className="tool-dl-btn" onClick={() => dlUrl && downloadWithAuth(dlUrl, outputName)}>
                    <Download size={15} /> Download {outputName}
                  </button>
                  <button className="tool-ghost-btn" onClick={reset}>Translate another</button>
                </div>
              </div>
            </div>
          )}

          {file && !done && (
            <button className="tool-cta" onClick={handleTranslate} disabled={isProcessing}
              style={{ background: "linear-gradient(135deg,#4f46e5,#6366f1)" }}>
              {submitting
                ? <><span className="tool-spinner" />Uploading…</>
                : isProcessing
                ? <><span className="tool-spinner" />Translating…</>
                : `Translate to ${targetLabel} →`}
            </button>
          )}
          {!file && (
            <button className="tool-cta" disabled style={{ background: "linear-gradient(135deg,#4f46e5,#6366f1)" }}>
              Select a PDF first
            </button>
          )}
          <p className="tool-priv">🔒 Translated via Argos Translate (offline). No data sent to external APIs. File deleted within 10 min.</p>
        </div>
      </div>

      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[
            { n: "1", c: "#4f46e5", t: "Upload PDF", d: "Drop any text-based PDF in the source language." },
            { n: "2", c: "#6366f1", t: "Argos translates", d: "Argos Translate runs locally — no OpenAI, no Google Translate API, no cost. Progress shown in real time." },
            { n: "3", c: "#4f46e5", t: "Download translated", d: "Get a PDF with translated text, named with the target language code." },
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
