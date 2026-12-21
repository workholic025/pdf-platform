"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Hash } from "lucide-react";
import CloudPickButtons from "@/components/CloudPickButtons";

type State = "idle" | "processing" | "done" | "error";
function fmt(b: number) { return b < 1_048_576 ? `${(b/1024).toFixed(0)} KB` : `${(b/1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

export default function AddPageNumbersPage() {
  const [file,     setFile]     = useState<File | null>(null);
  const [over,     setOver]     = useState(false);
  const [pos,      setPos]      = useState<"bottom-center"|"bottom-right"|"bottom-left"|"top-center"|"top-right">("bottom-center");
  const [startNum, setStartNum] = useState(1);
  const [prefix,   setPrefix]   = useState("");
  const [state,    setState]    = useState<State>("idle");
  const [dlUrl,    setDlUrl]    = useState<string | null>(null);
  const [err,      setErr]      = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null);
  };
  const reset = () => { setFile(null); setDlUrl(null); setState("idle"); setErr(null); };

  const handleAdd = () => {
    if (!file) return;
    setState("processing"); setErr(null);
    const w = new Worker(new URL("@/workers/pdf.worker.ts", import.meta.url));
    w.onmessage = e => {
      w.terminate();
      if (e.data.status === "success") { setDlUrl(URL.createObjectURL(new Blob([e.data.bytes], { type: "application/pdf" }))); setState("done"); }
      else { setErr(e.data.message || "Failed"); setState("error"); }
    };
    w.onerror = () => { w.terminate(); setErr("Worker error"); setState("error"); };
    file.arrayBuffer().then(buf => w.postMessage({ type: "ADD_PAGE_NUMBERS", file: buf, position: pos, startNumber: startNum, prefix }));
  };

  const outputName = file ? `${baseName(file)}_numbered.pdf` : "numbered.pdf";
  const positions = [
    { v: "bottom-center" as const, l: "Bottom Center" },
    { v: "bottom-right" as const, l: "Bottom Right" },
    { v: "bottom-left" as const, l: "Bottom Left" },
    { v: "top-center" as const, l: "Top Center" },
    { v: "top-right" as const, l: "Top Right" },
  ];

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>Add Page Numbers</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#4f46e5,#7c3aed)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)" }}>
            <Hash size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>Add Page Numbers</h1>
            <span className="tool-badge" style={{ background: "rgba(79,70,229,0.1)", color: "#4f46e5" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#4f46e5", flexShrink: 0 }} />
              Browser-only · Zero upload
            </span>
            <p className="tool-desc">Insert page numbers with custom placement, start number, and prefix. Processed entirely in your browser.</p>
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
              <p className="text-xs text-slate-500 mt-1">Page numbers are added in-browser — zero upload</p>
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
              <span className="tool-opt-label">Position</span>
              <div className="tool-seg">
                {positions.map(p => (
                  <button key={p.v} className={`tool-seg-btn ${pos === p.v ? "active" : ""}`} onClick={() => setPos(p.v)}>{p.l}</button>
                ))}
              </div>
              <div className="flex gap-4 mt-3">
                <div className="flex-1">
                  <span className="tool-opt-label">Start from</span>
                  <input type="number" min={1} className="tool-input" value={startNum} onChange={e => setStartNum(Number(e.target.value))} />
                </div>
                <div className="flex-1">
                  <span className="tool-opt-label">Prefix (optional)</span>
                  <input type="text" className="tool-input" placeholder="e.g. Page " value={prefix} onChange={e => setPrefix(e.target.value)} />
                </div>
              </div>
            </div>
          )}
          {state === "processing" && <div className="tool-progress"><div className="tool-progress-label"><span>Adding page numbers…</span></div><div className="tool-progress-track"><div className="tool-progress-fill indeterminate" /></div></div>}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Page numbers added successfully</span></div>
              <div className="tool-result-body"><div className="tool-result-btns">
                <a href={dlUrl} download={outputName} className="tool-dl-btn"><Download size={15} /> Download {outputName}</a>
                <button className="tool-ghost-btn" onClick={reset}>Number another</button>
              </div></div>
            </div>
          )}
          {file && state !== "done" && <button className="tool-cta" onClick={handleAdd} disabled={state === "processing"} style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)" }}>{state === "processing" ? <><span className="tool-spinner" />Adding…</> : "Add page numbers →"}</button>}
          {!file && <button className="tool-cta" disabled style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)" }}>Select a PDF first</button>}
          <p className="tool-priv">🔒 Processed in-browser. No upload. No data retention.</p>
        </div>
      </div>
      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[{ n: "1", c: "#4f46e5", t: "Upload PDF", d: "Drop any PDF. Everything stays local in your browser." }, { n: "2", c: "#7c3aed", t: "Configure numbering", d: "Choose position, start number, and optional prefix like 'Page '." }, { n: "3", c: "#a855f7", t: "Download", d: "Get your PDF with clean page numbers baked in." }].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background: s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
