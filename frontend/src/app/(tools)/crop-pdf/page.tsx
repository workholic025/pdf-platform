"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Crop } from "lucide-react";
import CloudPickButtons from "@/components/CloudPickButtons";

type State = "idle" | "processing" | "done" | "error";
function fmt(b: number) { return b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

export default function CropPdfPage() {
  const [file,   setFile]   = useState<File | null>(null);
  const [over,   setOver]   = useState(false);
  const [top,    setTop]    = useState(0);
  const [right,  setRight]  = useState(0);
  const [bottom, setBottom] = useState(0);
  const [left,   setLeft]   = useState(0);
  const [state,  setState]  = useState<State>("idle");
  const [dlUrl,  setDlUrl]  = useState<string | null>(null);
  const [err,    setErr]    = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null);
  };
  const reset = () => { setFile(null); setDlUrl(null); setState("idle"); setErr(null); };

  const handleCrop = () => {
    if (!file) return;
    setState("processing"); setErr(null);
    const w = new Worker(new URL("@/workers/pdf.worker.ts", import.meta.url));
    w.onmessage = e => {
      w.terminate();
      if (e.data.status === "success") { setDlUrl(URL.createObjectURL(new Blob([e.data.bytes], { type: "application/pdf" }))); setState("done"); }
      else { setErr(e.data.message || "Failed"); setState("error"); }
    };
    w.onerror = () => { w.terminate(); setErr("Worker error"); setState("error"); };
    file.arrayBuffer().then(buf => w.postMessage({ type: "CROP_PDF", file: buf, margins: { top, right, bottom, left } }));
  };

  const outputName = file ? `${baseName(file)}_cropped.pdf` : "cropped.pdf";

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>Crop PDF</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#f43f5e,#a855f7)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#f43f5e,#a855f7)" }}>
            <Crop size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>Crop PDF</h1>
            <span className="tool-badge" style={{ background: "rgba(244,63,94,0.1)", color: "#f43f5e" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#f43f5e", flexShrink: 0 }} />
              Browser-only · Zero upload
            </span>
            <p className="tool-desc">Define crop margins (in points) to trim all PDF pages. Removes scanned borders or adjusts page size. All in-browser.</p>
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
              <div className="w-11 h-11 rounded-2xl bg-white border border-rose-100 shadow-sm flex items-center justify-center text-rose-500 mb-3"><Upload size={20} strokeWidth={2.2} /></div>
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop PDF now!" : "Drop a PDF or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">Set margins to trim every page of the PDF</p>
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
              <span className="tool-opt-label">Crop margins (points — 1pt ≈ 0.35mm)</span>
              <div className="grid grid-cols-2 gap-3">
                {([["Top", top, setTop], ["Right", right, setRight], ["Bottom", bottom, setBottom], ["Left", left, setLeft]] as [string, number, (v: number) => void][]).map(([label, val, fn]) => (
                  <div key={label}>
                    <span className="tool-opt-label text-xs">{label}</span>
                    <input type="number" min={0} max={300} className="tool-input" value={val} onChange={e => fn(Number(e.target.value))} />
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-400 mt-1">72 points = 1 inch. Typical scan border: 20–40pt.</p>
            </div>
          )}
          {state === "processing" && <div className="tool-progress"><div className="tool-progress-label"><span>Cropping pages…</span></div><div className="tool-progress-track"><div className="tool-progress-fill indeterminate" /></div></div>}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>PDF cropped successfully</span></div>
              <div className="tool-result-body"><div className="tool-result-btns">
                <a href={dlUrl} download={outputName} className="tool-dl-btn"><Download size={15} /> Download {outputName}</a>
                <button className="tool-ghost-btn" onClick={reset}>Crop another</button>
              </div></div>
            </div>
          )}
          {file && state !== "done" && <button className="tool-cta" onClick={handleCrop} disabled={state === "processing"} style={{ background: "linear-gradient(135deg,#f43f5e,#a855f7)" }}>{state === "processing" ? <><span className="tool-spinner" />Cropping…</> : "Apply crop →"}</button>}
          {!file && <button className="tool-cta" disabled style={{ background: "linear-gradient(135deg,#f43f5e,#a855f7)" }}>Select a PDF first</button>}
          <p className="tool-priv">🔒 Processed in-browser. No upload. No data retention.</p>
        </div>
      </div>
      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[{ n: "1", c: "#f43f5e", t: "Upload PDF", d: "Drop any PDF. It stays local — nothing is uploaded." }, { n: "2", c: "#a855f7", t: "Set margins", d: "Enter points to remove from each edge. 72pt = 1 inch." }, { n: "3", c: "#7c3aed", t: "Download", d: "Download the cropped PDF with your original filename." }].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background: s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
