"use client";

import { useState, useRef, useCallback } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Image as ImageIcon } from "lucide-react";
import { useConversionHistory, timeAgo } from "@/hooks/useConversionHistory";

type State = "idle" | "processing" | "done" | "error";
type Fmt = "jpeg" | "webp";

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

export default function CompressImagePage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [quality, setQuality] = useState(85);
  const [outputFmt, setOutputFmt] = useState<Fmt>("jpeg");
  const [state, setState] = useState<State>("idle");
  const [result, setResult] = useState<{ blob: Blob; originalSize: number; compressedSize: number } | null>(null);
  const [dlUrl, setDlUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { addEntry, history, clearHistory } = useConversionHistory();

  const setFileInput = useCallback((f: File | null) => {
    if (!f || !f.type.startsWith("image/")) return;
    setFile(f);
    setResult(null); setDlUrl(null); setState("idle"); setErr(null);
    const url = URL.createObjectURL(f);
    setPreviewUrl(url);
  }, []);

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    setFile(null); setPreviewUrl(null); setResult(null); setDlUrl(null);
    setState("idle"); setErr(null);
  };

  const handleCompress = async () => {
    if (!file) return;
    setState("processing"); setErr(null); setResult(null);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    try {
      const img = await loadImage(file);
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(b => b ? resolve(b) : reject(new Error("Compression failed")), `image/${outputFmt}`, quality / 100);
      });
      const url = URL.createObjectURL(blob);
      setDlUrl(url);
      setResult({ blob, originalSize: file.size, compressedSize: blob.size });
      setState("done");
      addEntry({ toolSlug: "compress-image", toolName: "Compress Image", inputName: file.name, outputName: `${baseName(file)}_compressed.${outputFmt === "jpeg" ? "jpg" : "webp"}` });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Compression failed");
      setState("error");
    }
  };

  const saving = result ? Math.round((1 - result.compressedSize / result.originalSize) * 100) : 0;
  const pct = Math.round(((quality - 1) / 99) * 100);

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb">
        <Link href="/">DoxPDF</Link><span>›</span><Link href="/#image-tools">Image Tools</Link><span>›</span><span>Compress Image</span>
      </div>

      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#7c3aed,#a855f7)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#7c3aed,#a855f7)" }}>
            <ImageIcon size={26} color="#fff" strokeWidth={2} />
          </div>
          <div className="tool-info">
            <h1>Compress Image</h1>
            <span className="tool-badge" style={{ background: "rgba(124,58,237,0.1)", color: "#7c3aed" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#7c3aed", flexShrink: 0 }} />
              Browser-only · Zero upload
            </span>
            <p className="tool-desc">Reduce image file size with quality control. Choose JPEG or WebP output. All processing happens locally — your image never leaves your device.</p>
          </div>
        </div>

        <div className="tool-body">
          {!file && (
            <div
              role="button" tabIndex={0}
              className={`lum-dropzone py-8 px-5 flex flex-col items-center text-center ${over ? "is-over" : ""}`}
              onClick={() => inputRef.current?.click()}
              onKeyDown={e => e.key === "Enter" && inputRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={e => { e.preventDefault(); setOver(false); setFileInput(e.dataTransfer.files[0] ?? null); }}
            >
              <div className="w-11 h-11 rounded-2xl bg-white border border-violet-100 shadow-sm flex items-center justify-center text-violet-600 mb-3">
                <Upload size={20} strokeWidth={2.2} />
              </div>
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop image now!" : "Drop an image or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">JPEG, PNG, WebP, GIF, BMP — any image format</p>
              <button type="button" onClick={e => { e.stopPropagation(); inputRef.current?.click(); }}
                className="lum-btn-primary text-xs px-5 py-2 mt-4">Select Image</button>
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
              <div>
                <p style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>Output Format</p>
                <div className="img-fmt-row">
                  {(["jpeg", "webp"] as Fmt[]).map(f => (
                    <button key={f} className={`img-fmt-btn ${outputFmt === f ? "active" : ""}`} onClick={() => setOutputFmt(f)}>
                      {f === "jpeg" ? "JPEG" : "WebP"}
                      {f === "webp" && <span style={{ marginLeft: 4, fontSize: 10, opacity: 0.7 }}>modern</span>}
                    </button>
                  ))}
                </div>
              </div>
              <div className="img-ctrl-row">
                <span className="img-ctrl-label">Quality</span>
                <input type="range" min={1} max={100} value={quality}
                  onChange={e => setQuality(Number(e.target.value))}
                  className="img-slider" style={{ "--pct": `${pct}%` } as React.CSSProperties} />
                <span className="img-ctrl-val">{quality}%</span>
              </div>
              <p style={{ fontSize: 11, color: "#94a3b8" }}>
                {quality >= 85 ? "High quality — minimal compression" : quality >= 60 ? "Balanced — good quality, smaller size" : "Aggressive — smallest size, some quality loss"}
              </p>
            </div>
          )}

          {state === "processing" && (
            <div className="tool-progress" style={{ marginTop: 14 }}>
              <div className="tool-progress-label"><span>Compressing in browser…</span></div>
              <div className="tool-progress-track"><div className="tool-progress-fill indeterminate" /></div>
            </div>
          )}

          {state === "error" && err && (
            <div className="tool-err"><AlertCircle size={16} />{err}</div>
          )}

          {state === "done" && result && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head">
                <span className="tool-result-check">✓</span>
                <span>Compression complete — {saving > 0 ? `${saving}% smaller` : "processed"}</span>
              </div>
              <div className="tool-result-body">
                <div className="img-stats">
                  <div className="img-stat-item">
                    <span className="img-stat-label">Original</span>
                    <span className="img-stat-value">{fmt(result.originalSize)}</span>
                  </div>
                  <div className="img-stat-item" style={{ color: "#7c3aed" }}>
                    <span className="img-stat-label">Compressed</span>
                    <span className="img-stat-value" style={{ color: "#7c3aed" }}>{fmt(result.compressedSize)}</span>
                  </div>
                  {saving > 0 && (
                    <div className="img-stat-item">
                      <span className="img-stat-label">Saved</span>
                      <span className="img-stat-value" style={{ color: "#6366f1" }}>{saving}%</span>
                    </div>
                  )}
                </div>
                <div className="tool-result-btns" style={{ marginTop: 14 }}>
                  <a href={dlUrl} download={`${baseName(file!)}_compressed.${outputFmt === "jpeg" ? "jpg" : "webp"}`} className="tool-dl-btn">
                    <Download size={15} /> Download compressed image
                  </a>
                  <button className="tool-ghost-btn" onClick={reset}>Compress another</button>
                </div>
              </div>
            </div>
          )}

          {file && state !== "done" && (
            <button className="tool-cta" onClick={handleCompress} disabled={state === "processing"}
              style={{ background: "linear-gradient(135deg,#7c3aed,#a855f7)", marginTop: 16 }}>
              {state === "processing" ? <><span className="tool-spinner" />Compressing…</> : `Compress to ${outputFmt.toUpperCase()} at ${quality}% quality →`}
            </button>
          )}

          <p className="tool-priv">🔒 Processed entirely in your browser. No server upload. No data retention.</p>

          {history.filter(h => h.toolSlug === "compress-image").length > 0 && (
            <div className="tool-history">
              <div className="tool-history-header">
                <p className="tool-history-title">Recent compressions</p>
                <button className="tool-history-clear" onClick={clearHistory}>Clear</button>
              </div>
              {history.filter(h => h.toolSlug === "compress-image").slice(0, 4).map(h => (
                <div key={h.id} className="tool-history-row">
                  <div className="tool-history-icon"><ImageIcon size={12} /></div>
                  <div className="tool-history-info">
                    <span className="tool-history-out">{h.outputName}</span>
                    <span className="tool-history-meta">{h.inputName} · {timeAgo(h.ts)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[
            { n: "1", c: "#7c3aed", t: "Upload image", d: "Drop any image. It stays in your browser — nothing is uploaded to any server." },
            { n: "2", c: "#a855f7", t: "Choose quality & format", d: "Select JPEG or WebP output and drag the quality slider to balance size vs. fidelity." },
            { n: "3", c: "#6d28d9", t: "Download compressed file", d: "Your browser compresses the image instantly. Download with the reduced file size." },
          ].map(s => (
            <div className="tool-step" key={s.n}>
              <div className="tool-step-n" style={{ background: s.c }}>{s.n}</div>
              <h3>{s.t}</h3><p>{s.d}</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
