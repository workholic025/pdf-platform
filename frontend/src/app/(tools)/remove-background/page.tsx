"use client";

import { useState, useRef, useCallback } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle } from "lucide-react";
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

function colorDist(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number) {
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

function removeBackground(imageData: ImageData, tolerance: number): ImageData {
  const { data, width, height } = imageData;
  const getPixel = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return { r: data[i], g: data[i + 1], b: data[i + 2], a: data[i + 3] };
  };

  // Sample background from all 4 corners and pick the most common
  const corners = [
    getPixel(0, 0), getPixel(width - 1, 0),
    getPixel(0, height - 1), getPixel(width - 1, height - 1),
  ];
  // Average corner color as background reference
  const bg = {
    r: Math.round(corners.reduce((s, c) => s + c.r, 0) / 4),
    g: Math.round(corners.reduce((s, c) => s + c.g, 0) / 4),
    b: Math.round(corners.reduce((s, c) => s + c.b, 0) / 4),
  };

  const visited = new Uint8Array(width * height);
  const transparent = new Uint8Array(width * height);
  // BFS flood fill from edges
  const queue: number[] = [];
  const addEdge = (x: number, y: number) => {
    if (x >= 0 && x < width && y >= 0 && y < height) queue.push(y * width + x);
  };
  for (let x = 0; x < width; x++) { addEdge(x, 0); addEdge(x, height - 1); }
  for (let y = 0; y < height; y++) { addEdge(0, y); addEdge(width - 1, y); }

  const scaledTol = tolerance * 2.55; // 0–100 → 0–255 range approx

  while (queue.length > 0) {
    const idx = queue.pop()!;
    if (visited[idx]) continue;
    visited[idx] = 1;
    const x = idx % width;
    const y = Math.floor(idx / width);
    const px = getPixel(x, y);
    if (colorDist(px.r, px.g, px.b, bg.r, bg.g, bg.b) <= scaledTol) {
      transparent[idx] = 1;
      if (x + 1 < width)  queue.push(idx + 1);
      if (x - 1 >= 0)     queue.push(idx - 1);
      if (y + 1 < height) queue.push(idx + width);
      if (y - 1 >= 0)     queue.push(idx - width);
    }
  }

  // Apply transparency
  const result = new ImageData(new Uint8ClampedArray(data), width, height);
  for (let i = 0; i < width * height; i++) {
    if (transparent[i]) result.data[i * 4 + 3] = 0;
  }
  return result;
}

export default function RemoveBackgroundPage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [tolerance, setTolerance] = useState(30);
  const [state, setState] = useState<State>("idle");
  const [dlUrl, setDlUrl] = useState<string | null>(null);
  const [processedUrl, setProcessedUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { addEntry, history, clearHistory } = useConversionHistory();

  const setFileInput = useCallback((f: File | null) => {
    if (!f || !f.type.startsWith("image/")) return;
    setFile(f);
    setState("idle"); setErr(null); setDlUrl(null); setProcessedUrl(null);
    const url = URL.createObjectURL(f);
    setPreviewUrl(url);
  }, []);

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    if (processedUrl) URL.revokeObjectURL(processedUrl);
    setFile(null); setPreviewUrl(null); setDlUrl(null); setProcessedUrl(null);
    setState("idle"); setErr(null);
  };

  const handleRemove = async () => {
    if (!file) return;
    setState("processing"); setErr(null);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    if (processedUrl) URL.revokeObjectURL(processedUrl);
    try {
      const img = await loadImage(file);
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, w, h);
      const result = removeBackground(imageData, tolerance);
      ctx.putImageData(result, 0, 0);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(b => b ? resolve(b) : reject(new Error("PNG export failed")), "image/png");
      });
      const pUrl = URL.createObjectURL(blob);
      const dUrl = URL.createObjectURL(blob);
      setProcessedUrl(pUrl);
      setDlUrl(dUrl);
      setState("done");
      addEntry({ toolSlug: "remove-background", toolName: "Remove Background", inputName: file.name, outputName: `${baseName(file)}_nobg.png` });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Processing failed");
      setState("error");
    }
  };

  const pct = Math.round(((tolerance - 1) / 99) * 100);

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb">
        <Link href="/">DoxPDF</Link><span>›</span><Link href="/#image-tools">Image Tools</Link><span>›</span><span>Remove Background</span>
      </div>

      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#4f46e5,#6366f1)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#4f46e5,#6366f1)" }}>
            <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 9l6 6M15 9l-6 6" stroke="#ffffff88" strokeWidth="1.5"/>
              <circle cx="12" cy="12" r="4" fill="#ffffff22"/>
            </svg>
          </div>
          <div className="tool-info">
            <h1>Remove Background</h1>
            <span className="tool-badge" style={{ background: "rgba(99,102,241,0.1)", color: "#4f46e5" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#4f46e5", flexShrink: 0 }} />
              Browser-only · Zero upload
            </span>
            <p className="tool-desc">Remove solid or uniform backgrounds from images using edge flood-fill. Works best with photos on plain-colored backgrounds. Outputs transparent PNG.</p>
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
              <div className="w-11 h-11 rounded-2xl bg-white border border-green-100 shadow-sm flex items-center justify-center text-green-600 mb-3">
                <Upload size={20} strokeWidth={2.2} />
              </div>
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop image now!" : "Drop an image or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">Works best with solid-color backgrounds (white, solid, studio photos)</p>
              <button type="button" onClick={e => { e.stopPropagation(); inputRef.current?.click(); }}
                className="lum-btn-primary text-xs px-5 py-2 mt-4">Select Image</button>
              <input ref={inputRef} type="file" accept="image/*" className="hidden"
                onChange={e => setFileInput(e.target.files?.[0] ?? null)}
                onClick={e => e.stopPropagation()} />
            </div>
          )}

          {file && previewUrl && state !== "done" && (
            <>
              <div className="img-thumb-row" style={{ marginBottom: 14 }}>
                <img src={previewUrl} alt={file.name} className="img-thumb" />
                <div className="img-thumb-info">
                  <p className="img-thumb-name">{file.name}</p>
                  <p className="img-thumb-meta">{fmt(file.size)} · {file.type.split("/")[1]?.toUpperCase()}</p>
                </div>
                <button className="tool-file-rm" onClick={reset}><X size={13} /></button>
              </div>

              <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 10, padding: "10px 14px", marginBottom: 14, fontSize: 12, color: "#166534" }}>
                <strong>Tip:</strong> This tool uses edge flood-fill from image borders. It works best when the background is a uniform color distinctly different from the subject.
              </div>

              <div className="img-controls">
                <div className="img-ctrl-row">
                  <span className="img-ctrl-label">Tolerance</span>
                  <input type="range" min={1} max={100} value={tolerance}
                    onChange={e => setTolerance(Number(e.target.value))}
                    className="img-slider" style={{ "--pct": `${pct}%`, "--slider-color": "#4f46e5" } as React.CSSProperties} />
                  <span className="img-ctrl-val">{tolerance}</span>
                </div>
                <p style={{ fontSize: 11, color: "#94a3b8" }}>
                  {tolerance <= 20 ? "Low tolerance — only removes very close color matches" : tolerance <= 50 ? "Medium tolerance — good for most solid backgrounds" : "High tolerance — removes wider color range, may affect edges"}
                </p>
              </div>
            </>
          )}

          {state === "processing" && (
            <div className="tool-progress" style={{ marginTop: 14 }}>
              <div className="tool-progress-label"><span>Removing background…</span></div>
              <div className="tool-progress-track"><div className="tool-progress-fill indeterminate" style={{ background: "linear-gradient(90deg,#4f46e5,#6366f1)" }} /></div>
            </div>
          )}

          {state === "error" && err && (
            <div className="tool-err"><AlertCircle size={16} />{err}</div>
          )}

          {state === "done" && dlUrl && processedUrl && (
            <div className="tool-result">
              <div className="tool-result-head">
                <span className="tool-result-check">✓</span>
                <span>Background removed — transparent PNG ready</span>
              </div>
              <div className="tool-result-body">
                {/* Checkerboard preview for transparency */}
                <div style={{
                  margin: "0 0 14px",
                  borderRadius: 12,
                  overflow: "hidden",
                  backgroundImage: "linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)",
                  backgroundSize: "20px 20px",
                  backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
                  backgroundColor: "#fff",
                  display: "flex",
                  justifyContent: "center",
                  maxHeight: 320,
                }}>
                  <img src={processedUrl} alt="Result" style={{ maxWidth: "100%", maxHeight: 320, display: "block", objectFit: "contain" }} />
                </div>
                <div className="tool-result-btns">
                  <a href={dlUrl} download={`${baseName(file!)}_nobg.png`} className="tool-dl-btn">
                    <Download size={15} /> Download transparent PNG
                  </a>
                  <button className="tool-ghost-btn" onClick={() => { setState("idle"); }}>Adjust & retry</button>
                  <button className="tool-ghost-btn" onClick={reset}>Remove another</button>
                </div>
              </div>
            </div>
          )}

          {file && state !== "done" && (
            <button className="tool-cta" onClick={handleRemove}
              disabled={state === "processing"}
              style={{ background: "linear-gradient(135deg,#4f46e5,#6366f1)", marginTop: 16 }}>
              {state === "processing"
                ? <><span className="tool-spinner" />Removing background…</>
                : "Remove background →"}
            </button>
          )}

          <p className="tool-priv">🔒 Processed entirely in your browser. No server upload. No data retention.</p>

          {history.filter(h => h.toolSlug === "remove-background").length > 0 && (
            <div className="tool-history">
              <div className="tool-history-header">
                <p className="tool-history-title">Recent removals</p>
                <button className="tool-history-clear" onClick={clearHistory}>Clear</button>
              </div>
              {history.filter(h => h.toolSlug === "remove-background").slice(0, 4).map(h => (
                <div key={h.id} className="tool-history-row">
                  <div className="tool-history-icon">
                    <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3"><rect x="3" y="3" width="18" height="18" rx="3"/></svg>
                  </div>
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
            { n: "1", c: "#4f46e5", t: "Upload image", d: "Drop a photo with a plain background. Solid color, white, or studio backgrounds work best." },
            { n: "2", c: "#6366f1", t: "Set tolerance", d: "Adjust the tolerance slider — higher removes more background, lower is more precise." },
            { n: "3", c: "#4338ca", t: "Download PNG", d: "Download the result as a transparent PNG, ready for use in designs and presentations." },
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
