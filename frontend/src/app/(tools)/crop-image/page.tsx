"use client";

import { useState, useRef, useCallback } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Crop } from "lucide-react";
import { useConversionHistory, timeAgo } from "@/hooks/useConversionHistory";

type State = "idle" | "processing" | "done" | "error";
type Aspect = "free" | "1:1" | "16:9" | "4:3" | "3:2" | "2:3";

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

const ASPECTS: { label: string; value: Aspect; ratio?: number }[] = [
  { label: "Free", value: "free" },
  { label: "1:1", value: "1:1", ratio: 1 },
  { label: "16:9", value: "16:9", ratio: 16 / 9 },
  { label: "4:3", value: "4:3", ratio: 4 / 3 },
  { label: "3:2", value: "3:2", ratio: 3 / 2 },
  { label: "2:3", value: "2:3", ratio: 2 / 3 },
];

interface CropBox { x: number; y: number; w: number; h: number; }

export default function CropImagePage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imgDims, setImgDims] = useState<[number, number] | null>(null);
  const [aspect, setAspect] = useState<Aspect>("free");
  const [cropBox, setCropBox] = useState<CropBox | null>(null);
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [state, setState] = useState<State>("idle");
  const [dlUrl, setDlUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { addEntry, history, clearHistory } = useConversionHistory();

  const setFileInput = useCallback((f: File | null) => {
    if (!f || !f.type.startsWith("image/")) return;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null); setCropBox(null);
    const url = URL.createObjectURL(f);
    setPreviewUrl(url);
    const img = new window.Image();
    img.onload = () => setImgDims([img.naturalWidth, img.naturalHeight]);
    img.src = url;
  }, []);

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    setFile(null); setPreviewUrl(null); setDlUrl(null); setState("idle"); setErr(null); setCropBox(null); setImgDims(null);
  };

  const getRelativePos = (e: React.MouseEvent) => {
    const rect = containerRef.current!.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    const pos = getRelativePos(e);
    setDragStart(pos); setDragging(true); setCropBox({ x: pos.x, y: pos.y, w: 0, h: 0 });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragging || !dragStart) return;
    const pos = getRelativePos(e);
    let w = pos.x - dragStart.x; let h = pos.y - dragStart.y;
    const a = ASPECTS.find(a => a.value === aspect);
    if (a?.ratio) h = w / a.ratio;
    const x = w < 0 ? pos.x : dragStart.x;
    const y = h < 0 ? pos.y : dragStart.y;
    setCropBox({ x: Math.max(0, x), y: Math.max(0, y), w: Math.abs(w), h: Math.abs(h) });
  };

  const handleMouseUp = () => { setDragging(false); };

  const handleCrop = async () => {
    if (!file || !cropBox || !imgDims || (cropBox.w < 0.01 || cropBox.h < 0.01)) {
      setErr("Draw a crop area first"); setState("error"); return;
    }
    setState("processing"); setErr(null);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    try {
      const img = await loadImage(file);
      const sx = Math.round(cropBox.x * imgDims[0]); const sy = Math.round(cropBox.y * imgDims[1]);
      const sw = Math.round(cropBox.w * imgDims[0]); const sh = Math.round(cropBox.h * imgDims[1]);
      const canvas = document.createElement("canvas");
      canvas.width = sw; canvas.height = sh;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      const ext = file.type === "image/png" ? "png" : "jpeg";
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(b => b ? resolve(b) : reject(new Error("Crop failed")), `image/${ext}`, 0.95);
      });
      const url = URL.createObjectURL(blob);
      setDlUrl(url); setState("done");
      addEntry({ toolSlug: "crop-image", toolName: "Crop Image", inputName: file.name, outputName: `${baseName(file)}_cropped.${ext === "jpeg" ? "jpg" : "png"}` });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Crop failed"); setState("error");
    }
  };

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb">
        <Link href="/">DoxPDF</Link><span>›</span><Link href="/#image-tools">Image Tools</Link><span>›</span><span>Crop Image</span>
      </div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#64748b,#94a3b8)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#475569,#64748b)" }}>
            <Crop size={26} color="#fff" strokeWidth={2} />
          </div>
          <div className="tool-info">
            <h1>Crop Image</h1>
            <span className="tool-badge" style={{ background: "rgba(100,116,139,0.1)", color: "#475569" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#475569", flexShrink: 0 }} />Browser-only · Zero upload
            </span>
            <p className="tool-desc">Draw a crop area on your image. Choose a preset aspect ratio or free-form. Download the cropped result instantly.</p>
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
              <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-center text-slate-600 mb-3">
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
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
                {ASPECTS.map(a => (
                  <button key={a.value} className={`img-preset-btn ${aspect === a.value ? "active" : ""}`}
                    onClick={() => { setAspect(a.value); setCropBox(null); }}
                    style={aspect === a.value ? { background: "rgba(100,116,139,0.12)", color: "#475569", borderColor: "#64748b" } : {}}>
                    {a.label}
                  </button>
                ))}
              </div>
              <div ref={containerRef}
                className="img-crop-wrap"
                style={{ userSelect: "none", cursor: "crosshair", position: "relative", overflow: "hidden", borderRadius: 8, border: "2px dashed #cbd5e1" }}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}>
                <img src={previewUrl} alt={file.name} style={{ width: "100%", display: "block", pointerEvents: "none" }} draggable={false} />
                {cropBox && cropBox.w > 0.005 && (
                  <div className="img-crop-box" style={{
                    position: "absolute",
                    left: `${cropBox.x * 100}%`,
                    top: `${cropBox.y * 100}%`,
                    width: `${cropBox.w * 100}%`,
                    height: `${cropBox.h * 100}%`,
                    border: "2px solid #3b82f6",
                    background: "rgba(59,130,246,0.1)",
                    pointerEvents: "none",
                    boxSizing: "border-box"
                  }} />
                )}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
                <span style={{ fontSize: 11, color: "#94a3b8" }}>
                  {cropBox && imgDims && cropBox.w > 0.005 ? `Crop: ${Math.round(cropBox.w * imgDims[0])} × ${Math.round(cropBox.h * imgDims[1])}px` : "Draw to select crop area"}
                </span>
                <div style={{ display: "flex", gap: 8 }}>
                  {cropBox && <button onClick={() => setCropBox(null)} style={{ fontSize: 11, color: "#64748b", cursor: "pointer", background: "none", border: "none" }}>Clear selection</button>}
                  <button className="tool-file-rm" onClick={reset}><X size={13} /></button>
                </div>
              </div>
            </>
          )}
          {state === "processing" && (
            <div className="tool-progress" style={{ marginTop: 14 }}>
              <div className="tool-progress-label"><span>Cropping…</span></div>
              <div className="tool-progress-track"><div className="tool-progress-fill indeterminate" /></div>
            </div>
          )}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Image cropped</span></div>
              <div className="tool-result-body">
                <div className="tool-result-btns">
                  <a href={dlUrl} download={`${baseName(file!)}_cropped.${file!.type === "image/png" ? "png" : "jpg"}`} className="tool-dl-btn"><Download size={15} /> Download cropped image</a>
                  <button className="tool-ghost-btn" onClick={reset}>Crop another</button>
                </div>
              </div>
            </div>
          )}
          {file && state !== "done" && (
            <button className="tool-cta" onClick={handleCrop} disabled={state === "processing"}
              style={{ background: "linear-gradient(135deg,#475569,#64748b)", marginTop: 16 }}>
              {state === "processing" ? <><span className="tool-spinner" />Cropping…</> : "Crop image →"}
            </button>
          )}
          <p className="tool-priv">🔒 Processed entirely in your browser. No server upload.</p>
        </div>
      </div>
    </main>
  );
}
