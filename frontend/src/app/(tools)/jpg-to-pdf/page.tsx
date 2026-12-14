"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Image, ArrowUp, ArrowDown } from "lucide-react";
import CloudPickButtons from "@/components/CloudPickButtons";

type State = "idle" | "processing" | "done" | "error";
function fmt(b: number) { return b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

interface ImgFile { file: File; preview: string; }

export default function JpgToPdfPage() {
  const [images, setImages] = useState<ImgFile[]>([]);
  const [over,   setOver]   = useState(false);
  const [state,  setState]  = useState<State>("idle");
  const [dlUrl,  setDlUrl]  = useState<string | null>(null);
  const [err,    setErr]    = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = (files: FileList | File[] | null) => {
    if (!files) return;
    const imgs = Array.from(files).filter(f => f.type.startsWith("image/"));
    setImages(prev => [...prev, ...imgs.map(f => ({ file: f, preview: URL.createObjectURL(f) }))]);
    setState("idle"); setDlUrl(null); setErr(null);
  };
  const remove = (i: number) => { URL.revokeObjectURL(images[i].preview); setImages(prev => prev.filter((_, idx) => idx !== i)); };
  const moveUp   = (i: number) => setImages(p => { if(i===0)return p; const n=[...p]; [n[i-1],n[i]]=[n[i],n[i-1]]; return n; });
  const moveDown = (i: number) => setImages(p => { if(i>=p.length-1)return p; const n=[...p]; [n[i],n[i+1]]=[n[i+1],n[i]]; return n; });
  const reset = () => { images.forEach(i => URL.revokeObjectURL(i.preview)); setImages([]); setDlUrl(null); setState("idle"); setErr(null); };

  const handleConvert = () => {
    if (!images.length) return;
    setState("processing"); setErr(null);
    Promise.all(images.map(img => img.file.arrayBuffer())).then(buffers => {
      const w = new Worker(new URL("@/workers/pdf.worker.ts", import.meta.url));
      w.onmessage = e => {
        w.terminate();
        if (e.data.status === "success") { setDlUrl(URL.createObjectURL(new Blob([e.data.bytes], { type: "application/pdf" }))); setState("done"); }
        else { setErr(e.data.message || "Conversion failed"); setState("error"); }
      };
      w.onerror = () => { w.terminate(); setErr("Worker error"); setState("error"); };
      w.postMessage(
        { type: "JPG_TO_PDF", images: buffers.map((bytes, i) => ({ bytes, mimeType: images[i].file.type })) },
        buffers
      );
    });
  };

  const outputName = images.length ? `${baseName(images[0].file)}_combined.pdf` : "images.pdf";

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>Image to PDF</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#10b981,#059669)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#10b981,#059669)" }}>
            <Image size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>Image to PDF</h1>
            <span className="tool-badge" style={{ background: "rgba(16,185,129,0.1)", color: "#10b981" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#10b981", flexShrink: 0 }} />
              Browser-only · Zero upload
            </span>
            <p className="tool-desc">Package one or more JPG, PNG, or WebP images into a single PDF. Reorder images before converting. Fully local.</p>
          </div>
        </div>
        <div className="tool-body">
          <div role="button" tabIndex={0} className={`lum-dropzone py-6 px-5 flex flex-col items-center text-center ${over ? "is-over" : ""}`}
            onClick={() => inputRef.current?.click()}
            onKeyDown={e => e.key === "Enter" && inputRef.current?.click()}
            onDragOver={e => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={e => { e.preventDefault(); setOver(false); addFiles(e.dataTransfer.files); }}>
            <div className="w-11 h-11 rounded-2xl bg-white border border-emerald-100 shadow-sm flex items-center justify-center text-emerald-600 mb-3"><Upload size={20} strokeWidth={2.2} /></div>
            <p className="font-bold text-slate-800 text-sm">{over ? "Drop images now!" : images.length ? `${images.length} image${images.length > 1 ? "s" : ""} added — drop more` : "Drop images or click to browse"}</p>
            <p className="text-xs text-slate-500 mt-1">JPG, PNG, WebP — multiple images supported</p>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 12 }} onClick={e => e.stopPropagation()}>
              <button type="button" onClick={e => { e.stopPropagation(); inputRef.current?.click(); }} className="lum-btn-primary text-xs px-5 py-2">Add Images</button>
              <CloudPickButtons
                onFile={f => addFiles([f])}
                accept={[".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".tiff"]}
              />
            </div>
            <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={e => addFiles(e.target.files)} onClick={e => e.stopPropagation()} />
          </div>
          {images.length > 0 && (
            <div className="tool-options mt-3">
              <div className="flex items-center justify-between mb-2">
                <span className="tool-opt-label" style={{ marginBottom: 0 }}>Images ({images.length})</span>
                <button className="tool-file-clr" onClick={reset}>Clear all</button>
              </div>
              <div className="tool-jpg-grid">
                {images.map((img, i) => (
                  <div key={img.preview} className="tool-jpg-item" style={{ animationDelay: `${i * 30}ms` }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.preview} alt={img.file.name} className="tool-jpg-thumb" />
                    <div className="tool-jpg-meta">
                      <span className="text-xs truncate max-w-full">{img.file.name}</span>
                      <span className="text-xs text-slate-400">{fmt(img.file.size)}</span>
                    </div>
                    <div className="tool-jpg-actions">
                      <button className="tool-icon-btn" onClick={() => moveUp(i)} disabled={i === 0}><ArrowUp size={11} /></button>
                      <button className="tool-icon-btn" onClick={() => moveDown(i)} disabled={i === images.length - 1}><ArrowDown size={11} /></button>
                      <button className="tool-icon-btn" onClick={() => remove(i)} style={{ color: "#f43f5e" }}><X size={11} /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {state === "processing" && <div className="tool-progress"><div className="tool-progress-label"><span>Converting images to PDF…</span></div><div className="tool-progress-track"><div className="tool-progress-fill indeterminate" style={{ background: "linear-gradient(90deg,#10b981,#059669)" }} /></div></div>}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>{images.length} image{images.length > 1 ? "s" : ""} converted to PDF</span></div>
              <div className="tool-result-body"><div className="tool-result-btns">
                <a href={dlUrl} download={outputName} className="tool-dl-btn"><Download size={15} /> Download {outputName}</a>
                <button className="tool-ghost-btn" onClick={reset}>Convert more</button>
              </div></div>
            </div>
          )}
          {images.length > 0 && state !== "done" && <button className="tool-cta" onClick={handleConvert} disabled={state === "processing"} style={{ background: "linear-gradient(135deg,#10b981,#059669)" }}>{state === "processing" ? <><span className="tool-spinner" />Converting…</> : `Convert ${images.length} image${images.length > 1 ? "s" : ""} to PDF →`}</button>}
          {!images.length && <button className="tool-cta" disabled style={{ background: "linear-gradient(135deg,#10b981,#059669)" }}>Add images first</button>}
          <p className="tool-priv">🔒 Processed in-browser. No upload. No data retention.</p>
        </div>
      </div>
      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[{ n: "1", c: "#10b981", t: "Add images", d: "Drop JPG, PNG, or WebP files. Add as many as you need." }, { n: "2", c: "#059669", t: "Reorder", d: "Use arrows to arrange images in the order they should appear." }, { n: "3", c: "#0ea5e9", t: "Download", d: "Get a single PDF containing all images as full pages." }].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background: s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
