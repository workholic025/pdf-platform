"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Droplets } from "lucide-react";
import CloudPickButtons from "@/components/CloudPickButtons";

type State = "idle" | "processing" | "done" | "error";
function fmt(b: number) { return b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

export default function WatermarkPdfPage() {
  const [file,      setFile]      = useState<File | null>(null);
  const [over,      setOver]      = useState(false);
  const [text,      setText]      = useState("CONFIDENTIAL");
  const [opacity,   setOpacity]   = useState(0.3);
  const [angle,     setAngle]     = useState(45);
  const [fontSize,  setFontSize]  = useState(48);
  const [state,     setState]     = useState<State>("idle");
  const [dlUrl,     setDlUrl]     = useState<string | null>(null);
  const [err,       setErr]       = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null);
  };
  const reset = () => { setFile(null); setDlUrl(null); setState("idle"); setErr(null); };

  const handleWatermark = () => {
    if (!file || !text.trim()) return;
    setState("processing"); setErr(null);
    const w = new Worker(new URL("@/workers/pdf.worker.ts", import.meta.url));
    w.onmessage = e => {
      w.terminate();
      if (e.data.status === "success") { setDlUrl(URL.createObjectURL(new Blob([e.data.bytes], { type: "application/pdf" }))); setState("done"); }
      else { setErr(e.data.message || "Failed"); setState("error"); }
    };
    w.onerror = () => { w.terminate(); setErr("Worker error"); setState("error"); };
    file.arrayBuffer().then(buf => w.postMessage({ type: "WATERMARK", file: buf, text, opacity, angle, fontSize }));
  };

  const outputName = file ? `${baseName(file)}_watermarked.pdf` : "watermarked.pdf";
  const opPct = Math.round(opacity * 100);

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>Add Watermark</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#f43f5e,#f97316)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#f43f5e,#f97316)" }}>
            <Droplets size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>Add Watermark</h1>
            <span className="tool-badge" style={{ background: "rgba(244,63,94,0.1)", color: "#f43f5e" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#f43f5e", flexShrink: 0 }} />
              Browser-only · Zero upload
            </span>
            <p className="tool-desc">Stamp diagonal text watermarks on every page — custom text, opacity, angle, and font size. All in-browser.</p>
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
              <p className="text-xs text-slate-500 mt-1">Watermark is applied in-browser — no server</p>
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
              <span className="tool-opt-label">Watermark text</span>
              <input type="text" className="tool-input" value={text} onChange={e => setText(e.target.value)} placeholder="e.g. CONFIDENTIAL" />
              <div className="flex gap-4 mt-3">
                <div className="flex-1">
                  <div className="tool-slider-top"><span>Opacity</span><span className="font-bold text-rose-500">{opPct}%</span></div>
                  <input type="range" min={5} max={80} step={5} value={opPct} onChange={e => setOpacity(Number(e.target.value) / 100)} className="tool-slider"
                    style={{ background: `linear-gradient(to right,#f43f5e ${opPct}%,#e2e8f0 ${opPct}%)` }} />
                </div>
                <div className="flex-1">
                  <div className="tool-slider-top"><span>Angle</span><span className="font-bold text-rose-500">{angle}°</span></div>
                  <input type="range" min={0} max={90} step={5} value={angle} onChange={e => setAngle(Number(e.target.value))} className="tool-slider"
                    style={{ background: `linear-gradient(to right,#f97316 ${Math.round(angle/90*100)}%,#e2e8f0 ${Math.round(angle/90*100)}%)` }} />
                </div>
                <div className="flex-1">
                  <div className="tool-slider-top"><span>Font size</span><span className="font-bold text-rose-500">{fontSize}pt</span></div>
                  <input type="range" min={12} max={120} step={4} value={fontSize} onChange={e => setFontSize(Number(e.target.value))} className="tool-slider"
                    style={{ background: `linear-gradient(to right,#ec4899 ${Math.round((fontSize-12)/108*100)}%,#e2e8f0 ${Math.round((fontSize-12)/108*100)}%)` }} />
                </div>
              </div>
            </div>
          )}
          {state === "processing" && <div className="tool-progress"><div className="tool-progress-label"><span>Adding watermark…</span></div><div className="tool-progress-track"><div className="tool-progress-fill indeterminate" /></div></div>}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Watermark applied to all pages</span></div>
              <div className="tool-result-body"><div className="tool-result-btns">
                <a href={dlUrl} download={outputName} className="tool-dl-btn"><Download size={15} /> Download {outputName}</a>
                <button className="tool-ghost-btn" onClick={reset}>Watermark another</button>
              </div></div>
            </div>
          )}
          {file && state !== "done" && <button className="tool-cta" onClick={handleWatermark} disabled={state === "processing" || !text.trim()} style={{ background: "linear-gradient(135deg,#f43f5e,#f97316)" }}>{state === "processing" ? <><span className="tool-spinner" />Applying…</> : "Apply watermark →"}</button>}
          {!file && <button className="tool-cta" disabled style={{ background: "linear-gradient(135deg,#f43f5e,#f97316)" }}>Select a PDF first</button>}
          <p className="tool-priv">🔒 Processed in-browser. No upload. No data retention.</p>
        </div>
      </div>
      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[{ n: "1", c: "#f43f5e", t: "Upload PDF", d: "Drop any PDF. It stays entirely in your browser." }, { n: "2", c: "#f97316", t: "Customize", d: "Set watermark text, opacity, angle, and font size to your preference." }, { n: "3", c: "#ec4899", t: "Download", d: "Download your watermarked PDF instantly with the original filename." }].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background: s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
