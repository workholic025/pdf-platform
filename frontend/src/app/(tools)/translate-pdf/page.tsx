"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Globe } from "lucide-react";
import { translatePdf, getDownloadUrl } from "@/lib/api-client";
import CloudPickButtons from "@/components/CloudPickButtons";

type State = "idle" | "processing" | "done" | "error";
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
  const [file,   setFile]   = useState<File | null>(null);
  const [over,   setOver]   = useState(false);
  const [source, setSource] = useState("en");
  const [target, setTarget] = useState("hi");
  const [state,  setState]  = useState<State>("idle");
  const [dlUrl,  setDlUrl]  = useState<string | null>(null);
  const [err,    setErr]    = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null);
  };
  const reset = () => { setFile(null); setDlUrl(null); setState("idle"); setErr(null); };

  const handleTranslate = async () => {
    if (!file) return;
    setState("processing"); setErr(null);
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 180_000); // 3 min timeout
      const data = await translatePdf(file, source, target);
      clearTimeout(timer);
      setDlUrl(getDownloadUrl(data.download_url));
      setState("done");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Translation failed";
      setErr(msg.includes("aborted") ? "Translation timed out — the language pack may still be downloading. Try again in a moment." : msg);
      setState("error");
    }
  };

  const targetLabel = LANGS.find(l => l.v === target)?.l ?? target;
  const outputName  = file ? `${baseName(file)}_${target}.pdf` : `translated_${target}.pdf`;

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>Translate PDF</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#0ea5e9,#10b981)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#0ea5e9,#10b981)" }}>
            <Globe size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>Translate PDF (Offline)</h1>
            <span className="tool-badge" style={{ background: "rgba(14,165,233,0.1)", color: "#0ea5e9" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#0ea5e9", flexShrink: 0 }} />
              Server-side · Argos Offline
            </span>
            <p className="tool-desc">Translate PDF content offline using Argos Translate — no LLM API, no cost, no data leaving our infrastructure.</p>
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
              <p className="text-xs text-slate-500 mt-1">Offline translation — no cloud API, no extra cost</p>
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
              <div className="flex gap-4">
                <div className="flex-1">
                  <span className="tool-opt-label">Source language</span>
                  <select className="tool-input" value={source} onChange={e => setSource(e.target.value)}>
                    {LANGS.map(l => <option key={l.v} value={l.v}>{l.l}</option>)}
                  </select>
                </div>
                <div className="flex items-end pb-2 text-slate-400 text-lg">→</div>
                <div className="flex-1">
                  <span className="tool-opt-label">Target language</span>
                  <select className="tool-input" value={target} onChange={e => setTarget(e.target.value)}>
                    {LANGS.filter(l => l.v !== source).map(l => <option key={l.v} value={l.v}>{l.l}</option>)}
                  </select>
                </div>
              </div>
            </div>
          )}
          {state === "processing" && <div className="tool-progress"><div className="tool-progress-label"><span>Translating to {targetLabel} (may take 30–90s)…</span></div><div className="tool-progress-track"><div className="tool-progress-fill indeterminate" style={{ background: "linear-gradient(90deg,#0ea5e9,#10b981)" }} /></div></div>}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Translated to {targetLabel}</span></div>
              <div className="tool-result-body"><div className="tool-result-btns">
                <a href={dlUrl} download={outputName} className="tool-dl-btn"><Download size={15} /> Download {outputName}</a>
                <button className="tool-ghost-btn" onClick={reset}>Translate another</button>
              </div></div>
            </div>
          )}
          {file && state !== "done" && <button className="tool-cta" onClick={handleTranslate} disabled={state === "processing"} style={{ background: "linear-gradient(135deg,#0ea5e9,#10b981)" }}>{state === "processing" ? <><span className="tool-spinner" />Translating…</> : `Translate to ${targetLabel} →`}</button>}
          {!file && <button className="tool-cta" disabled style={{ background: "linear-gradient(135deg,#0ea5e9,#10b981)" }}>Select a PDF first</button>}
          <p className="tool-priv">🔒 Translated via Argos Translate (offline). No data sent to external APIs. File deleted within 10 min.</p>
        </div>
      </div>
      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[{ n: "1", c: "#0ea5e9", t: "Upload PDF", d: "Drop any text-based PDF in the source language." }, { n: "2", c: "#10b981", t: "Argos translates", d: "Argos Translate runs locally — no OpenAI, no Google Translate API, no cost." }, { n: "3", c: "#059669", t: "Download translated", d: "Get a PDF with translated text, named with the target language code." }].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background: s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
