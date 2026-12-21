"use client";

import { useState, useRef, useCallback } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, ZoomIn } from "lucide-react";
import { useConversionHistory, timeAgo } from "@/hooks/useConversionHistory";

type State = "idle" | "processing" | "done" | "error";
type Scale = 2 | 3 | 4;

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

export default function UpscaleImagePage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scale, setScale] = useState<Scale>(2);
  const [state, setState] = useState<State>("idle");
  const [dlUrl, setDlUrl] = useState<string | null>(null);
  const [dims, setDims] = useState<{ orig: [number, number]; scaled: [number, number] } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { addEntry, history, clearHistory } = useConversionHistory();

  const setFileInput = useCallback((f: File | null) => {
    if (!f || !f.type.startsWith("image/")) return;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null); setDims(null);
    const url = URL.createObjectURL(f);
    setPreviewUrl(url);
  }, []);

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    setFile(null); setPreviewUrl(null); setDlUrl(null); setState("idle"); setErr(null); setDims(null);
  };

  const handleUpscale = async () => {
    if (!file) return;
    setState("processing"); setErr(null);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    try {
      const img = await loadImage(file);
      const w = img.naturalWidth * scale;
      const h = img.naturalHeight * scale;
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
      setDims({ orig: [img.naturalWidth, img.naturalHeight], scaled: [w, h] });
      setState("done");
      addEntry({ toolSlug: "upscale-image", toolName: "Upscale Image", inputName: file.name, outputName: `${baseName(file)}_${scale}x.${ext === "jpeg" ? "jpg" : "png"}` });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upscale failed");
      setState("error");
    }
  };

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb">
        <Link href="/">DoxPDF</Link><span>›</span><Link href="/#image-tools">Image Tools</Link><span>›</span><span>Upscale Image</span>
      </div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#2563eb,#3b82f6)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#2563eb,#3b82f6)" }}>
            <ZoomIn size={26} color="#fff" strokeWidth={2} />
          </div>
          <div className="tool-info">
            <h1>Upscale Image</h1>
            <span className="tool-badge" style={{ background: "rgba(37,99,235,0.1)", color: "#2563eb" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#2563eb", flexShrink: 0 }} />Browser-only · Zero upload
            </span>
            <p className="tool-desc">Enlarge your image up to 4× using high-quality Lanczos-style interpolation. Best for photos and graphics with clean details.</p>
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
              <div className="w-11 h-11 rounded-2xl bg-white border border-blue-100 shadow-sm flex items-center justify-center text-blue-600 mb-3">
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
                <p className="img-thumb-meta">{fmt(file.size)} · {file.type.split("/")[1]?.toUpperCase()}</p>
              </div>
              <button className="tool-file-rm" onClick={reset}><X size={13} /></button>
            </div>
          )}
          {file && state !== "done" && (
            <div className="img-controls" style={{ marginTop: 14 }}>
              <p style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>Scale Factor</p>
              <div className="img-fmt-row">
                {([2, 3, 4] as Scale[]).map(s => (
                  <button key={s} className={`img-scale-btn ${scale === s ? "active" : ""}`} onClick={() => setScale(s)}>{s}×</button>
                ))}
              </div>
              <p style={{ fontSize: 11, color: "#94a3b8", marginTop: 8 }}>2× doubles resolution · 4× quadruples (larger files, slower)</p>
            </div>
          )}
          {state === "processing" && (
            <div className="tool-progress" style={{ marginTop: 14 }}>
              <div className="tool-progress-label"><span>Upscaling in browser…</span></div>
              <div className="tool-progress-track"><div className="tool-progress-fill indeterminate" /></div>
            </div>
          )}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && dims && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Upscaled {scale}×</span></div>
              <div className="tool-result-body">
                <div className="img-stats">
                  <div className="img-stat-item"><span className="img-stat-label">Original</span><span className="img-stat-value">{dims.orig[0]} × {dims.orig[1]}px</span></div>
                  <div className="img-stat-item"><span className="img-stat-label">Upscaled</span><span className="img-stat-value" style={{ color: "#2563eb" }}>{dims.scaled[0]} × {dims.scaled[1]}px</span></div>
                </div>
                <div className="tool-result-btns" style={{ marginTop: 14 }}>
                  <a href={dlUrl} download={`${baseName(file!)}_${scale}x.${file!.type === "image/png" ? "png" : "jpg"}`} className="tool-dl-btn"><Download size={15} /> Download upscaled image</a>
                  <button className="tool-ghost-btn" onClick={reset}>Upscale another</button>
                </div>
              </div>
            </div>
          )}
          {file && state !== "done" && (
            <button className="tool-cta" onClick={handleUpscale} disabled={state === "processing"}
              style={{ background: "linear-gradient(135deg,#2563eb,#3b82f6)", marginTop: 16 }}>
              {state === "processing" ? <><span className="tool-spinner" />Upscaling…</> : `Upscale ${scale}× →`}
            </button>
          )}
          <p className="tool-priv">🔒 Processed entirely in your browser. No server upload.</p>
          {history.filter(h => h.toolSlug === "upscale-image").length > 0 && (
            <div className="tool-history">
              <div className="tool-history-header"><p className="tool-history-title">Recent upscales</p><button className="tool-history-clear" onClick={clearHistory}>Clear</button></div>
              {history.filter(h => h.toolSlug === "upscale-image").slice(0, 4).map(h => (
                <div key={h.id} className="tool-history-row">
                  <div className="tool-history-icon"><ZoomIn size={12} /></div>
                  <div className="tool-history-info"><span className="tool-history-out">{h.outputName}</span><span className="tool-history-meta">{h.inputName} · {timeAgo(h.ts)}</span></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
