"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Stamp } from "lucide-react";
import { useConversionHistory, timeAgo } from "@/hooks/useConversionHistory";

type State = "idle" | "done" | "error";
type Position = "center" | "tile" | "top-left" | "top-right" | "bottom-left" | "bottom-right";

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

function applyWatermark(canvas: HTMLCanvasElement, img: HTMLImageElement, text: string, fontSize: number, opacity: number, color: string, rotation: number, position: Position) {
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  if (!text) return;
  const fs = Math.max(12, Math.round(canvas.width * (fontSize / 100)));
  ctx.font = `bold ${fs}px sans-serif`;
  ctx.globalAlpha = opacity / 100;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const textW = ctx.measureText(text).width;
  const pad = fs * 1.5;
  const getPos = (): [number, number] => {
    const w = canvas.width; const h = canvas.height;
    switch (position) {
      case "top-left": return [textW / 2 + pad, fs / 2 + pad];
      case "top-right": return [w - textW / 2 - pad, fs / 2 + pad];
      case "bottom-left": return [textW / 2 + pad, h - fs / 2 - pad];
      case "bottom-right": return [w - textW / 2 - pad, h - fs / 2 - pad];
      case "tile": {
        const stepX = textW + pad * 3; const stepY = fs + pad * 2;
        for (let y = fs; y < h; y += stepY) {
          for (let x = textW / 2; x < w; x += stepX) {
            ctx.save(); ctx.translate(x, y); ctx.rotate((rotation * Math.PI) / 180); ctx.fillText(text, 0, 0); ctx.restore();
          }
        }
        ctx.globalAlpha = 1;
        return [0, 0];
      }
      default: return [w / 2, h / 2];
    }
  };
  if (position === "tile") return;
  const [x, y] = getPos();
  ctx.save(); ctx.translate(x, y); ctx.rotate((rotation * Math.PI) / 180); ctx.fillText(text, 0, 0); ctx.restore();
  ctx.globalAlpha = 1;
}

export default function WatermarkImagePage() {
  const [file, setFile] = useState<File | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [text, setText] = useState("© DoxPDF");
  const [fontSize, setFontSize] = useState(5);
  const [opacity, setOpacity] = useState(50);
  const [color, setColor] = useState("#ffffff");
  const [rotation, setRotation] = useState(-30);
  const [position, setPosition] = useState<Position>("center");
  const [state, setState] = useState<State>("idle");
  const [dlUrl, setDlUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { addEntry, history, clearHistory } = useConversionHistory();

  const setFileInput = useCallback(async (f: File | null) => {
    if (!f || !f.type.startsWith("image/")) return;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null);
    try { const loaded = await loadImage(f); setImg(loaded); }
    catch { setErr("Failed to load image"); }
  }, []);

  useEffect(() => {
    if (!img || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const maxW = Math.min(img.naturalWidth, 800);
    const scale = maxW / img.naturalWidth;
    canvas.width = maxW; canvas.height = Math.round(img.naturalHeight * scale);
    applyWatermark(canvas, img, text, fontSize, opacity, color, rotation, position);
  }, [img, text, fontSize, opacity, color, rotation, position]);

  const reset = () => {
    setFile(null); setImg(null); setDlUrl(null); setState("idle"); setErr(null);
  };

  const handleExport = () => {
    if (!canvasRef.current || !img || !file) return;
    canvasRef.current.toBlob(blob => {
      if (!blob) { setErr("Export failed"); setState("error"); return; }
      if (dlUrl) URL.revokeObjectURL(dlUrl);
      const url = URL.createObjectURL(blob);
      setDlUrl(url); setState("done");
      addEntry({ toolSlug: "watermark-image", toolName: "Watermark Image", inputName: file.name, outputName: `${baseName(file)}_watermarked.jpg` });
    }, "image/jpeg", 0.95);
  };

  const pFontSize = Math.round(((fontSize - 1) / 19) * 100);
  const pOpacity = Math.round(((opacity) / 100) * 100);
  const pRotation = Math.round(((rotation + 90) / 180) * 100);

  const positions: Position[] = ["center", "tile", "top-left", "top-right", "bottom-left", "bottom-right"];

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb">
        <Link href="/">DoxPDF</Link><span>›</span><Link href="/#image-tools">Image Tools</Link><span>›</span><span>Watermark Image</span>
      </div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#4f46e5,#fb7185)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#4338ca,#4f46e5)" }}>
            <Stamp size={26} color="#fff" strokeWidth={2} />
          </div>
          <div className="tool-info">
            <h1>Watermark Image</h1>
            <span className="tool-badge" style={{ background: "rgba(79,70,229,0.1)", color: "#4338ca" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#4338ca", flexShrink: 0 }} />Browser-only · Zero upload
            </span>
            <p className="tool-desc">Add custom text watermarks with control over font size, opacity, color, rotation, and position. Live preview. Export as JPEG.</p>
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
              <div className="w-11 h-11 rounded-2xl bg-white border border-rose-100 shadow-sm flex items-center justify-center text-rose-600 mb-3">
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
          {file && (
            <>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 12, background: "#f8fafc", borderRadius: 10, padding: 12 }}>
                <canvas ref={canvasRef} style={{ maxWidth: "100%", borderRadius: 6, boxShadow: "0 2px 12px rgba(0,0,0,0.12)" }} />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                <span style={{ fontSize: 11, color: "#64748b" }}>{file.name} · {fmt(file.size)}</span>
                <button className="tool-file-rm" onClick={reset}><X size={13} /></button>
              </div>
              <div className="img-controls">
                <div style={{ marginBottom: 10 }}>
                  <label style={{ fontSize: 11, fontWeight: 700, color: "#64748b", display: "block", marginBottom: 4, textTransform: "uppercase" }}>Watermark Text</label>
                  <input className="img-meme-input" type="text" value={text} onChange={e => setText(e.target.value)} placeholder="Your watermark text" />
                </div>
                <div className="img-ctrl-row">
                  <span className="img-ctrl-label">Font Size</span>
                  <input type="range" min={1} max={20} value={fontSize} onChange={e => setFontSize(Number(e.target.value))} className="img-slider" style={{ "--pct": `${pFontSize}%` } as React.CSSProperties} />
                  <span className="img-ctrl-val">{fontSize}%</span>
                </div>
                <div className="img-ctrl-row">
                  <span className="img-ctrl-label">Opacity</span>
                  <input type="range" min={5} max={100} value={opacity} onChange={e => setOpacity(Number(e.target.value))} className="img-slider" style={{ "--pct": `${pOpacity}%` } as React.CSSProperties} />
                  <span className="img-ctrl-val">{opacity}%</span>
                </div>
                <div className="img-ctrl-row">
                  <span className="img-ctrl-label">Rotation</span>
                  <input type="range" min={-90} max={90} value={rotation} onChange={e => setRotation(Number(e.target.value))} className="img-slider" style={{ "--pct": `${pRotation}%` } as React.CSSProperties} />
                  <span className="img-ctrl-val">{rotation}°</span>
                </div>
                <div style={{ marginBottom: 10 }}>
                  <label style={{ fontSize: 11, fontWeight: 700, color: "#64748b", display: "block", marginBottom: 4, textTransform: "uppercase" }}>Color</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <input type="color" value={color} onChange={e => setColor(e.target.value)} className="img-color-input" />
                    <span className="img-color-hex">{color}</span>
                  </div>
                </div>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", marginBottom: 8 }}>Position</p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {positions.map(p => (
                      <button key={p} className={`img-preset-btn ${position === p ? "active" : ""}`} onClick={() => setPosition(p)}
                        style={position === p ? { background: "rgba(244,63,94,0.12)", color: "#4338ca", borderColor: "#4f46e5" } : {}}>
                        {p.replace(/-/g, " ")}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
              {state === "done" && dlUrl && (
                <div className="tool-result">
                  <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Watermark applied</span></div>
                  <div className="tool-result-body">
                    <div className="tool-result-btns">
                      <a href={dlUrl} download={`${baseName(file!)}_watermarked.jpg`} className="tool-dl-btn"><Download size={15} /> Download watermarked image</a>
                      <button className="tool-ghost-btn" onClick={reset}>Watermark another</button>
                    </div>
                  </div>
                </div>
              )}
              <button className="tool-cta" onClick={handleExport}
                style={{ background: "linear-gradient(135deg,#4338ca,#4f46e5)", marginTop: 16 }}>
                Download watermarked image →
              </button>
            </>
          )}
          <p className="tool-priv">🔒 Processed entirely in your browser. No server upload.</p>
        </div>
      </div>
    </main>
  );
}
