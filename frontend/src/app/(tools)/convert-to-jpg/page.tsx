"use client";

import { useState, useRef, useCallback } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, FileImage } from "lucide-react";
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

export default function ConvertToJpgPage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [quality, setQuality] = useState(90);
  const [state, setState] = useState<State>("idle");
  const [dlUrl, setDlUrl] = useState<string | null>(null);
  const [sizes, setSizes] = useState<{ orig: number; out: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { addEntry, history, clearHistory } = useConversionHistory();

  const setFileInput = useCallback((f: File | null) => {
    if (!f || !f.type.startsWith("image/")) return;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null); setSizes(null);
    setPreviewUrl(URL.createObjectURL(f));
  }, []);

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    setFile(null); setPreviewUrl(null); setDlUrl(null); setState("idle"); setErr(null); setSizes(null);
  };

  const handleConvert = async () => {
    if (!file) return;
    setState("processing"); setErr(null);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    try {
      const img = await loadImage(file);
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(b => b ? resolve(b) : reject(new Error("Conversion failed")), "image/jpeg", quality / 100);
      });
      const url = URL.createObjectURL(blob);
      setDlUrl(url);
      setSizes({ orig: file.size, out: blob.size });
      setState("done");
      addEntry({ toolSlug: "convert-to-jpg", toolName: "Convert to JPG", inputName: file.name, outputName: `${baseName(file)}.jpg` });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Conversion failed");
      setState("error");
    }
  };

  const pct = Math.round(((quality - 1) / 99) * 100);

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb">
        <Link href="/">DoxPDF</Link><span>›</span><Link href="/#image-tools">Image Tools</Link><span>›</span><span>Convert to JPG</span>
      </div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#4f46e5,#6366f1)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#4338ca,#4f46e5)" }}>
            <FileImage size={26} color="#fff" strokeWidth={2} />
          </div>
          <div className="tool-info">
            <h1>Convert to JPG</h1>
            <span className="tool-badge" style={{ background: "rgba(79,70,229,0.1)", color: "#4f46e5" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#4f46e5", flexShrink: 0 }} />Browser-only · Zero upload
            </span>
            <p className="tool-desc">Convert PNG, WebP, GIF, BMP, and any image format to JPEG. Transparent areas are filled with white. Adjust quality to balance size and fidelity.</p>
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
              <div className="w-11 h-11 rounded-2xl bg-white border border-green-100 shadow-sm flex items-center justify-center text-green-600 mb-3">
                <Upload size={20} strokeWidth={2.2} />
              </div>
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop image now!" : "Drop any image format"}</p>
              <p className="text-xs text-slate-500 mt-1">PNG, WebP, GIF, BMP, TIFF — will be converted to JPEG</p>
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
                <p className="img-thumb-meta">{fmt(file.size)} · {file.type.split("/")[1]?.toUpperCase() || "IMAGE"}</p>
              </div>
              <button className="tool-file-rm" onClick={reset}><X size={13} /></button>
            </div>
          )}
          {file && state !== "done" && (
            <div className="img-controls" style={{ marginTop: 14 }}>
              <div className="img-ctrl-row">
                <span className="img-ctrl-label">JPEG Quality</span>
                <input type="range" min={1} max={100} value={quality}
                  onChange={e => setQuality(Number(e.target.value))}
                  className="img-slider" style={{ "--pct": `${pct}%` } as React.CSSProperties} />
                <span className="img-ctrl-val">{quality}%</span>
              </div>
              <p style={{ fontSize: 11, color: "#94a3b8" }}>Transparent PNG/WebP pixels will be filled with white</p>
            </div>
          )}
          {state === "processing" && (
            <div className="tool-progress" style={{ marginTop: 14 }}>
              <div className="tool-progress-label"><span>Converting to JPEG…</span></div>
              <div className="tool-progress-track"><div className="tool-progress-fill indeterminate" /></div>
            </div>
          )}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && sizes && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Converted to JPEG</span></div>
              <div className="tool-result-body">
                <div className="img-stats">
                  <div className="img-stat-item"><span className="img-stat-label">Original</span><span className="img-stat-value">{fmt(sizes.orig)}</span></div>
                  <div className="img-stat-item"><span className="img-stat-label">JPEG output</span><span className="img-stat-value" style={{ color: "#4f46e5" }}>{fmt(sizes.out)}</span></div>
                </div>
                <div className="tool-result-btns" style={{ marginTop: 14 }}>
                  <a href={dlUrl} download={`${baseName(file!)}.jpg`} className="tool-dl-btn"><Download size={15} /> Download JPEG</a>
                  <button className="tool-ghost-btn" onClick={reset}>Convert another</button>
                </div>
              </div>
            </div>
          )}
          {file && state !== "done" && (
            <button className="tool-cta" onClick={handleConvert} disabled={state === "processing"}
              style={{ background: "linear-gradient(135deg,#4338ca,#4f46e5)", marginTop: 16 }}>
              {state === "processing" ? <><span className="tool-spinner" />Converting…</> : "Convert to JPEG →"}
            </button>
          )}
          <p className="tool-priv">🔒 Processed entirely in your browser. No server upload.</p>
          {history.filter(h => h.toolSlug === "convert-to-jpg").length > 0 && (
            <div className="tool-history">
              <div className="tool-history-header"><p className="tool-history-title">Recent conversions</p><button className="tool-history-clear" onClick={clearHistory}>Clear</button></div>
              {history.filter(h => h.toolSlug === "convert-to-jpg").slice(0, 4).map(h => (
                <div key={h.id} className="tool-history-row">
                  <div className="tool-history-icon"><FileImage size={12} /></div>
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
