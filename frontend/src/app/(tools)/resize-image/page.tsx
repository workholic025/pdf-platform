"use client";

import { useState, useRef, useCallback } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Maximize } from "lucide-react";
import { useConversionHistory, timeAgo } from "@/hooks/useConversionHistory";

type State = "idle" | "processing" | "done" | "error";
type Unit = "px" | "pct";

function fmt(b: number) { return b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

async function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    const url = URL.createObjectURL(file);
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Failed to load image")); };
    img.src = url;
  });
}

export default function ResizeImagePage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [unit, setUnit] = useState<Unit>("px");
  const [widthVal, setWidthVal] = useState("");
  const [heightVal, setHeightVal] = useState("");
  const [locked, setLocked] = useState(true);
  const [origDims, setOrigDims] = useState<[number, number] | null>(null);
  const [state, setState] = useState<State>("idle");
  const [dlUrl, setDlUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { addEntry, history, clearHistory } = useConversionHistory();

  const setFileInput = useCallback(async (f: File | null) => {
    if (!f || !f.type.startsWith("image/")) return;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null);
    const url = URL.createObjectURL(f);
    setPreviewUrl(url);
    const img = new window.Image();
    img.onload = () => {
      setOrigDims([img.naturalWidth, img.naturalHeight]);
      setWidthVal(unit === "px" ? String(img.naturalWidth) : "100");
      setHeightVal(unit === "px" ? String(img.naturalHeight) : "100");
    };
    img.src = url;
  }, [unit]);

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    setFile(null); setPreviewUrl(null); setDlUrl(null); setState("idle"); setErr(null); setOrigDims(null); setWidthVal(""); setHeightVal("");
  };

  const handleWidthChange = (v: string) => {
    setWidthVal(v);
    if (locked && origDims) {
      const ratio = origDims[1] / origDims[0];
      const n = parseFloat(v);
      if (!isNaN(n)) setHeightVal(unit === "px" ? String(Math.round(n * ratio)) : String(Math.round(n * ratio * 100) / 100));
    }
  };

  const handleHeightChange = (v: string) => {
    setHeightVal(v);
    if (locked && origDims) {
      const ratio = origDims[0] / origDims[1];
      const n = parseFloat(v);
      if (!isNaN(n)) setWidthVal(unit === "px" ? String(Math.round(n * ratio)) : String(Math.round(n * ratio * 100) / 100));
    }
  };

  const handleResize = async () => {
    if (!file || !origDims) return;
    setState("processing"); setErr(null);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    try {
      const wn = parseFloat(widthVal);
      const hn = parseFloat(heightVal);
      if (isNaN(wn) || isNaN(hn) || wn <= 0 || hn <= 0) throw new Error("Enter valid width and height");
      const w = unit === "px" ? Math.round(wn) : Math.round(origDims[0] * wn / 100);
      const h = unit === "px" ? Math.round(hn) : Math.round(origDims[1] * hn / 100);
      if (w > 16384 || h > 16384) throw new Error("Maximum dimension is 16384px");
      const img = await loadImage(file);
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d")!;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, w, h);
      const ext = file.type === "image/png" ? "png" : "jpeg";
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(b => b ? resolve(b) : reject(new Error("Export failed")), `image/${ext}`, 0.95);
      });
      const url = URL.createObjectURL(blob);
      setDlUrl(url);
      setState("done");
      addEntry({ toolSlug: "resize-image", toolName: "Resize Image", inputName: file.name, outputName: `${baseName(file)}_${w}x${h}.${ext === "jpeg" ? "jpg" : "png"}` });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Resize failed");
      setState("error");
    }
  };

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb">
        <Link href="/">DoxPDF</Link><span>›</span><Link href="/#image-tools">Image Tools</Link><span>›</span><span>Resize Image</span>
      </div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#4f46e5,#818cf8)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#4338ca,#4f46e5)" }}>
            <Maximize size={26} color="#fff" strokeWidth={2} />
          </div>
          <div className="tool-info">
            <h1>Resize Image</h1>
            <span className="tool-badge" style={{ background: "rgba(79,70,229,0.1)", color: "#4f46e5" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#4f46e5", flexShrink: 0 }} />Browser-only · Zero upload
            </span>
            <p className="tool-desc">Resize images to exact pixel dimensions or by percentage. Lock the aspect ratio to avoid distortion. High-quality interpolation.</p>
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
              <div className="w-11 h-11 rounded-2xl bg-white border border-sky-100 shadow-sm flex items-center justify-center text-sky-600 mb-3">
                <Upload size={20} strokeWidth={2.2} />
              </div>
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop image now!" : "Drop an image or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">JPEG, PNG, WebP — any image format</p>
              <button type="button" onClick={e => { e.stopPropagation(); inputRef.current?.click(); }} className="lum-btn-primary text-xs px-5 py-2 mt-4">Select Image</button>
              <input ref={inputRef} type="file" accept="image/*" className="hidden"
                onChange={e => setFileInput(e.target.files?.[0] ?? null)}
                onClick={e => e.stopPropagation()} />
            </div>
          )}
          {file && previewUrl && (
            <div className="img-thumb-row">
              <img src={previewUrl} alt={file.name} className="img-thumb" />
              <div className="img-thumb-info">
                <p className="img-thumb-name">{file.name}</p>
                <p className="img-thumb-meta">{origDims ? `${origDims[0]} × ${origDims[1]}px` : ""} · {fmt(file.size)}</p>
              </div>
              <button className="tool-file-rm" onClick={reset}><X size={13} /></button>
            </div>
          )}
          {file && state !== "done" && (
            <div className="img-controls" style={{ marginTop: 14 }}>
              <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                <button className={`img-fmt-btn ${unit === "px" ? "active" : ""}`} onClick={() => { setUnit("px"); if (origDims) { setWidthVal(String(origDims[0])); setHeightVal(String(origDims[1])); } }}>Pixels</button>
                <button className={`img-fmt-btn ${unit === "pct" ? "active" : ""}`} onClick={() => { setUnit("pct"); setWidthVal("100"); setHeightVal("100"); }}>Percentage</button>
              </div>
              <div className="img-dim-row">
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: 11, color: "#64748b", fontWeight: 700, display: "block", marginBottom: 4 }}>Width {unit === "px" ? "(px)" : "(%)"}</label>
                  <input className="img-dim-input" type="number" min={1} value={widthVal} onChange={e => handleWidthChange(e.target.value)} placeholder="Width" />
                </div>
                <button className={`img-lock-btn ${locked ? "active" : ""}`} onClick={() => setLocked(v => !v)} title={locked ? "Unlock aspect ratio" : "Lock aspect ratio"}>
                  {locked ? "🔒" : "🔓"}
                </button>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: 11, color: "#64748b", fontWeight: 700, display: "block", marginBottom: 4 }}>Height {unit === "px" ? "(px)" : "(%)"}</label>
                  <input className="img-dim-input" type="number" min={1} value={heightVal} onChange={e => handleHeightChange(e.target.value)} placeholder="Height" />
                </div>
              </div>
              {unit === "pct" && (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
                  {[25, 50, 75, 150, 200].map(p => (
                    <button key={p} className="img-preset-btn" onClick={() => { setWidthVal(String(p)); setHeightVal(locked ? String(p) : heightVal); }}>{p}%</button>
                  ))}
                </div>
              )}
            </div>
          )}
          {state === "processing" && (
            <div className="tool-progress" style={{ marginTop: 14 }}>
              <div className="tool-progress-label"><span>Resizing…</span></div>
              <div className="tool-progress-track"><div className="tool-progress-fill indeterminate" /></div>
            </div>
          )}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Image resized</span></div>
              <div className="tool-result-body">
                <div className="tool-result-btns">
                  <a href={dlUrl} download={`${baseName(file!)}_resized.${file!.type === "image/png" ? "png" : "jpg"}`} className="tool-dl-btn"><Download size={15} /> Download resized image</a>
                  <button className="tool-ghost-btn" onClick={reset}>Resize another</button>
                </div>
              </div>
            </div>
          )}
          {file && state !== "done" && (
            <button className="tool-cta" onClick={handleResize} disabled={state === "processing"}
              style={{ background: "linear-gradient(135deg,#4338ca,#4f46e5)", marginTop: 16 }}>
              {state === "processing" ? <><span className="tool-spinner" />Resizing…</> : "Resize image →"}
            </button>
          )}
          <p className="tool-priv">🔒 Processed entirely in your browser. No server upload.</p>
        </div>
      </div>
    </main>
  );
}
