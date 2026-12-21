"use client";

import { useState, useRef, useCallback } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Sliders } from "lucide-react";
import { useConversionHistory, timeAgo } from "@/hooks/useConversionHistory";

type State = "idle" | "processing" | "done" | "error";
type Fmt = "jpeg" | "png";

interface Filters { brightness: number; contrast: number; saturation: number; blur: number; hueRotate: number; grayscale: number; sepia: number; }

const defaults: Filters = { brightness: 100, contrast: 100, saturation: 100, blur: 0, hueRotate: 0, grayscale: 0, sepia: 0 };
const filterCSS = (f: Filters) =>
  `brightness(${f.brightness}%) contrast(${f.contrast}%) saturate(${f.saturation}%) blur(${f.blur}px) hue-rotate(${f.hueRotate}deg) grayscale(${f.grayscale}%) sepia(${f.sepia}%)`;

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

const SLIDERS: { key: keyof Filters; label: string; min: number; max: number; step: number; unit: string }[] = [
  { key: "brightness", label: "Brightness", min: 0, max: 200, step: 1, unit: "%" },
  { key: "contrast", label: "Contrast", min: 0, max: 200, step: 1, unit: "%" },
  { key: "saturation", label: "Saturation", min: 0, max: 200, step: 1, unit: "%" },
  { key: "blur", label: "Blur", min: 0, max: 20, step: 0.5, unit: "px" },
  { key: "hueRotate", label: "Hue Rotate", min: 0, max: 360, step: 1, unit: "°" },
  { key: "grayscale", label: "Grayscale", min: 0, max: 100, step: 1, unit: "%" },
  { key: "sepia", label: "Sepia", min: 0, max: 100, step: 1, unit: "%" },
];

export default function PhotoEditorPage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(defaults);
  const [outputFmt, setOutputFmt] = useState<Fmt>("jpeg");
  const [state, setState] = useState<State>("idle");
  const [dlUrl, setDlUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { addEntry, history, clearHistory } = useConversionHistory();

  const setFileInput = useCallback((f: File | null) => {
    if (!f || !f.type.startsWith("image/")) return;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null); setFilters(defaults);
    if (f.type === "image/png") setOutputFmt("png");
    setPreviewUrl(URL.createObjectURL(f));
  }, []);

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    setFile(null); setPreviewUrl(null); setDlUrl(null); setState("idle"); setErr(null); setFilters(defaults);
  };

  const setFilter = (key: keyof Filters, val: number) => setFilters(f => ({ ...f, [key]: val }));
  const isDefault = JSON.stringify(filters) === JSON.stringify(defaults);

  const handleExport = async () => {
    if (!file) return;
    setState("processing"); setErr(null);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    try {
      const img = await loadImage(file);
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d")!;
      ctx.filter = filterCSS(filters);
      ctx.drawImage(img, 0, 0);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(b => b ? resolve(b) : reject(new Error("Export failed")), `image/${outputFmt}`, outputFmt === "jpeg" ? 0.95 : undefined);
      });
      const url = URL.createObjectURL(blob);
      setDlUrl(url);
      setState("done");
      addEntry({ toolSlug: "photo-editor", toolName: "Photo Editor", inputName: file.name, outputName: `${baseName(file)}_edited.${outputFmt === "jpeg" ? "jpg" : "png"}` });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Export failed");
      setState("error");
    }
  };

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb">
        <Link href="/">DoxPDF</Link><span>›</span><Link href="/#image-tools">Image Tools</Link><span>›</span><span>Photo Editor</span>
      </div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#4f46e5,#818cf8)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#4338ca,#4f46e5)" }}>
            <Sliders size={26} color="#fff" strokeWidth={2} />
          </div>
          <div className="tool-info">
            <h1>Photo Editor</h1>
            <span className="tool-badge" style={{ background: "rgba(99,102,241,0.1)", color: "#4338ca" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#4338ca", flexShrink: 0 }} />Browser-only · Zero upload
            </span>
            <p className="tool-desc">Adjust brightness, contrast, saturation, blur, hue, grayscale, and sepia with live preview. Export as JPEG or PNG.</p>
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
              <div className="w-11 h-11 rounded-2xl bg-white border border-pink-100 shadow-sm flex items-center justify-center text-pink-600 mb-3">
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
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 12, background: "#f8fafc", borderRadius: 10, padding: 12, overflow: "hidden" }}>
                <img src={previewUrl} alt={file.name} style={{ maxWidth: "100%", maxHeight: 260, objectFit: "contain", borderRadius: 6, filter: filterCSS(filters), transition: "filter 0.15s" }} />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <span style={{ fontSize: 11, color: "#64748b" }}>{file.name} · {fmt(file.size)}</span>
                <div style={{ display: "flex", gap: 8 }}>
                  {!isDefault && <button onClick={() => setFilters(defaults)} style={{ fontSize: 11, color: "#7c3aed", cursor: "pointer", background: "none", border: "none", padding: 0 }}>Reset filters</button>}
                  <button className="tool-file-rm" onClick={reset}><X size={13} /></button>
                </div>
              </div>
            </>
          )}
          {file && (
            <div className="img-controls">
              {SLIDERS.map(s => {
                const range = s.max - s.min;
                const pct = Math.round(((filters[s.key] - s.min) / range) * 100);
                const changed = filters[s.key] !== defaults[s.key];
                return (
                  <div key={s.key} className="img-ctrl-row">
                    <span className="img-ctrl-label" style={{ color: changed ? "#7c3aed" : undefined }}>{s.label}</span>
                    <input type="range" min={s.min} max={s.max} step={s.step} value={filters[s.key]}
                      onChange={e => setFilter(s.key, Number(e.target.value))}
                      className="img-slider" style={{ "--pct": `${pct}%` } as React.CSSProperties} />
                    <span className="img-ctrl-val">{filters[s.key]}{s.unit}</span>
                  </div>
                );
              })}
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <p style={{ fontSize: 11, fontWeight: 700, color: "#64748b", marginRight: 4, alignSelf: "center" }}>Output:</p>
                {(["jpeg", "png"] as Fmt[]).map(f => (
                  <button key={f} className={`img-fmt-btn ${outputFmt === f ? "active" : ""}`} onClick={() => setOutputFmt(f)}>{f.toUpperCase()}</button>
                ))}
              </div>
            </div>
          )}
          {state === "processing" && (
            <div className="tool-progress" style={{ marginTop: 14 }}>
              <div className="tool-progress-label"><span>Applying filters and exporting…</span></div>
              <div className="tool-progress-track"><div className="tool-progress-fill indeterminate" /></div>
            </div>
          )}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Photo edited and exported</span></div>
              <div className="tool-result-body">
                <div className="tool-result-btns">
                  <a href={dlUrl} download={`${baseName(file!)}_edited.${outputFmt === "jpeg" ? "jpg" : "png"}`} className="tool-dl-btn"><Download size={15} /> Download edited photo</a>
                  <button className="tool-ghost-btn" onClick={reset}>Edit another</button>
                </div>
              </div>
            </div>
          )}
          {file && (
            <button className="tool-cta" onClick={handleExport} disabled={state === "processing"}
              style={{ background: "linear-gradient(135deg,#4338ca,#4f46e5)", marginTop: 16 }}>
              {state === "processing" ? <><span className="tool-spinner" />Exporting…</> : "Export edited photo →"}
            </button>
          )}
          <p className="tool-priv">🔒 Processed entirely in your browser. No server upload.</p>
        </div>
      </div>
    </main>
  );
}
