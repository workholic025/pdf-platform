"use client";

import { useState, useRef, useCallback } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, RotateCw, FlipHorizontal } from "lucide-react";
import { useConversionHistory, timeAgo } from "@/hooks/useConversionHistory";

type State = "idle" | "processing" | "done" | "error";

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

export default function RotateImagePage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0); // 0, 90, 180, 270
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [state, setState] = useState<State>("idle");
  const [dlUrl, setDlUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { addEntry, history, clearHistory } = useConversionHistory();

  const setFileInput = useCallback((f: File | null) => {
    if (!f || !f.type.startsWith("image/")) return;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null); setRotation(0); setFlipH(false); setFlipV(false);
    const url = URL.createObjectURL(f);
    setPreviewUrl(url);
  }, []);

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    setFile(null); setPreviewUrl(null); setDlUrl(null); setState("idle"); setErr(null);
  };

  const handleExport = async () => {
    if (!file) return;
    setState("processing"); setErr(null);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    try {
      const img = await loadImage(file);
      const rad = (rotation * Math.PI) / 180;
      const swap = rotation === 90 || rotation === 270;
      const w = swap ? img.naturalHeight : img.naturalWidth;
      const h = swap ? img.naturalWidth : img.naturalHeight;
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d")!;
      ctx.translate(w / 2, h / 2);
      ctx.rotate(rad);
      if (flipH) ctx.scale(-1, 1);
      if (flipV) ctx.scale(1, -1);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      const ext = file.type === "image/png" ? "png" : "jpeg";
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(b => b ? resolve(b) : reject(new Error("Export failed")), `image/${ext}`, 0.95);
      });
      const url = URL.createObjectURL(blob);
      setDlUrl(url);
      setState("done");
      const suffix = [rotation ? `${rotation}deg` : "", flipH ? "flipH" : "", flipV ? "flipV" : ""].filter(Boolean).join("_");
      addEntry({ toolSlug: "rotate-image", toolName: "Rotate Image", inputName: file.name, outputName: `${baseName(file)}_${suffix || "original"}.${ext === "jpeg" ? "jpg" : "png"}` });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Export failed");
      setState("error");
    }
  };

  const transformStyle: React.CSSProperties = {
    transform: `rotate(${rotation}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})`,
    maxWidth: "100%", maxHeight: 220, objectFit: "contain", borderRadius: 6, transition: "transform 0.2s"
  };

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb">
        <Link href="/">DoxPDF</Link><span>›</span><Link href="/#image-tools">Image Tools</Link><span>›</span><span>Rotate Image</span>
      </div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#8b5cf6,#a78bfa)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#7c3aed,#8b5cf6)" }}>
            <RotateCw size={26} color="#fff" strokeWidth={2} />
          </div>
          <div className="tool-info">
            <h1>Rotate Image</h1>
            <span className="tool-badge" style={{ background: "rgba(139,92,246,0.1)", color: "#7c3aed" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#7c3aed", flexShrink: 0 }} />Browser-only · Zero upload
            </span>
            <p className="tool-desc">Rotate your image 90°, 180°, or 270°. Flip horizontally or vertically. Preview changes live before exporting.</p>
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
              <div className="w-11 h-11 rounded-2xl bg-white border border-purple-100 shadow-sm flex items-center justify-center text-purple-600 mb-3">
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
            <>
              <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: 240, background: "#f8fafc", borderRadius: 10, marginBottom: 14, overflow: "hidden" }}>
                <img src={previewUrl} alt={file.name} style={transformStyle} />
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                <span style={{ fontSize: 11, color: "#64748b", fontWeight: 700 }}>{file.name}</span>
                <span style={{ fontSize: 11, color: "#94a3b8" }}>{fmt(file.size)}</span>
                <button className="tool-file-rm" style={{ marginLeft: "auto" }} onClick={reset}><X size={13} /></button>
              </div>
            </>
          )}
          {file && (
            <div className="img-controls">
              <div className="img-rotate-btns">
                {([0, 90, 180, 270] as const).map(r => (
                  <button key={r} className={`img-rotate-btn ${rotation === r ? "active" : ""}`} onClick={() => setRotation(r)}>
                    {r === 0 ? "0°" : r === 90 ? "90° CW" : r === 180 ? "180°" : "90° CCW"}
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <button className={`img-rotate-btn ${flipH ? "active" : ""}`} style={{ flex: 1 }} onClick={() => setFlipH(v => !v)}>
                  <FlipHorizontal size={14} style={{ marginRight: 4 }} />Flip Horizontal
                </button>
                <button className={`img-rotate-btn ${flipV ? "active" : ""}`} style={{ flex: 1 }} onClick={() => setFlipV(v => !v)}>
                  <FlipHorizontal size={14} style={{ marginRight: 4, transform: "rotate(90deg)" }} />Flip Vertical
                </button>
              </div>
            </div>
          )}
          {state === "processing" && (
            <div className="tool-progress" style={{ marginTop: 14 }}>
              <div className="tool-progress-label"><span>Exporting…</span></div>
              <div className="tool-progress-track"><div className="tool-progress-fill indeterminate" /></div>
            </div>
          )}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Image transformed</span></div>
              <div className="tool-result-body">
                <div className="tool-result-btns">
                  <a href={dlUrl} download={`${baseName(file!)}_rotated.${file!.type === "image/png" ? "png" : "jpg"}`} className="tool-dl-btn"><Download size={15} /> Download image</a>
                  <button className="tool-ghost-btn" onClick={reset}>Edit another</button>
                </div>
              </div>
            </div>
          )}
          {file && (
            <button className="tool-cta" onClick={handleExport} disabled={state === "processing"}
              style={{ background: "linear-gradient(135deg,#7c3aed,#8b5cf6)", marginTop: 16 }}>
              {state === "processing" ? <><span className="tool-spinner" />Exporting…</> : "Export transformed image →"}
            </button>
          )}
          <p className="tool-priv">🔒 Processed entirely in your browser. No server upload.</p>
        </div>
      </div>
    </main>
  );
}
