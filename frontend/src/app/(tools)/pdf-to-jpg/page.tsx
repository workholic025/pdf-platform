"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Image } from "lucide-react";
import CloudPickButtons from "@/components/CloudPickButtons";

type State = "idle" | "processing" | "done" | "error";
function fmt(b: number) { return b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

interface PageImg { url: string; page: number; }

export default function PdfToJpgPage() {
  const [file,   setFile]   = useState<File | null>(null);
  const [over,   setOver]   = useState(false);
  const [dpi,    setDpi]    = useState(150);
  const [pages,  setPages]  = useState<PageImg[]>([]);
  const [state,  setState]  = useState<State>("idle");
  const [err,    setErr]    = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setPages([]); setState("idle"); setErr(null);
  };
  const reset = () => { pages.forEach(p => URL.revokeObjectURL(p.url)); setFile(null); setPages([]); setState("idle"); setErr(null); };

  const handleConvert = async () => {
    if (!file) return;
    setState("processing"); setErr(null); setPages([]);
    try {
      const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist");
      GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await getDocument({ data: arrayBuffer }).promise;
      const results: PageImg[] = [];
      const scale = dpi / 72;
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const vp = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = vp.width; canvas.height = vp.height;
        const ctx = canvas.getContext("2d")!;
        await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
        const blob = await new Promise<Blob>(resolve => canvas.toBlob(b => resolve(b!), "image/jpeg", 0.92));
        results.push({ url: URL.createObjectURL(blob), page: i });
      }
      setPages(results); setState("done");
    } catch (e) { setErr(e instanceof Error ? e.message : "Conversion failed"); setState("error"); }
  };

  const downloadAll = () => {
    const bn = file ? baseName(file) : "page";
    pages.forEach(p => {
      const a = document.createElement("a");
      a.href = p.url; a.download = `${bn}_page${p.page}.jpg`; a.click();
    });
  };

  const dpiPct = Math.round(((dpi - 72) / (300 - 72)) * 100);

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>PDF to JPG</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#f59e0b,#f97316)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#f59e0b,#f97316)" }}>
            <Image size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>PDF to JPG</h1>
            <span className="tool-badge" style={{ background: "rgba(245,158,11,0.1)", color: "#f59e0b" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#f59e0b", flexShrink: 0 }} />
              Browser-only · Zero upload
            </span>
            <p className="tool-desc">Export each PDF page as a high-resolution JPG image. Choose your DPI — rendered entirely in-browser with PDF.js.</p>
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
              <p className="text-xs text-slate-500 mt-1">Each page is exported as a separate JPG file</p>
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
              <div className="tool-slider-top"><span>Resolution</span><span className="font-bold text-amber-500">{dpi} DPI</span></div>
              <input type="range" min={72} max={300} step={12} value={dpi} onChange={e => setDpi(Number(e.target.value))} className="tool-slider"
                style={{ background: `linear-gradient(to right,#f59e0b ${dpiPct}%,#e2e8f0 ${dpiPct}%)` }} />
              <div className="tool-slider-minmax"><span>72 DPI (screen)</span><span>300 DPI (print)</span></div>
            </div>
          )}
          {state === "processing" && <div className="tool-progress"><div className="tool-progress-label"><span>Rendering pages…</span></div><div className="tool-progress-track"><div className="tool-progress-fill indeterminate" style={{ background: "linear-gradient(90deg,#f59e0b,#f97316)" }} /></div></div>}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && pages.length > 0 && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>{pages.length} page{pages.length > 1 ? "s" : ""} exported at {dpi} DPI</span></div>
              <div className="tool-result-body">
                <div className="tool-jpg-grid mt-2">
                  {pages.map(p => (
                    <div key={p.page} className="tool-jpg-item">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt={`Page ${p.page}`} className="tool-jpg-thumb" />
                      <div className="tool-jpg-meta"><span className="text-xs">Page {p.page}</span></div>
                      <div className="tool-jpg-actions">
                        <a href={p.url} download={`${file ? baseName(file) : "page"}_page${p.page}.jpg`} className="tool-icon-btn text-indigo-600"><Download size={12} /></a>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="tool-result-btns mt-3">
                  <button className="tool-dl-btn" onClick={downloadAll}><Download size={15} /> Download all ({pages.length} JPGs)</button>
                  <button className="tool-ghost-btn" onClick={reset}>Convert another</button>
                </div>
              </div>
            </div>
          )}
          {file && state !== "done" && <button className="tool-cta" onClick={handleConvert} disabled={state === "processing"} style={{ background: "linear-gradient(135deg,#f59e0b,#f97316)" }}>{state === "processing" ? <><span className="tool-spinner" />Rendering…</> : `Convert to JPG at ${dpi} DPI →`}</button>}
          {!file && <button className="tool-cta" disabled style={{ background: "linear-gradient(135deg,#f59e0b,#f97316)" }}>Select a PDF first</button>}
          <p className="tool-priv">🔒 Rendered in-browser using PDF.js. No upload. No data retention.</p>
        </div>
      </div>
      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[{ n: "1", c: "#f59e0b", t: "Upload PDF", d: "Drop any PDF. PDF.js renders it locally — no upload needed." }, { n: "2", c: "#f97316", t: "Set resolution", d: "Choose DPI: 72 for web, 150 for email, 300 for print-quality." }, { n: "3", c: "#10b981", t: "Download", d: "Download all pages as separate JPGs or save them individually." }].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background: s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
