"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Trash2 } from "lucide-react";
import { useConversionHistory, timeAgo } from "@/hooks/useConversionHistory";

type State = "idle" | "processing" | "done" | "error";
interface BlurZone { id: number; x: number; y: number; w: number; h: number; }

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

export default function BlurFacePage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [blurZones, setBlurZones] = useState<BlurZone[]>([]);
  const [blurStrength, setBlurStrength] = useState(15);
  const [state, setState] = useState<State>("idle");
  const [dlUrl, setDlUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [currentRect, setCurrentRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [nextId, setNextId] = useState(1);
  const inputRef = useRef<HTMLInputElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const { addEntry, history, clearHistory } = useConversionHistory();

  const setFileInput = useCallback((f: File | null) => {
    if (!f || !f.type.startsWith("image/")) return;
    setFile(f);
    setBlurZones([]); setDlUrl(null); setState("idle"); setErr(null); setDrawing(false); setCurrentRect(null);
    const url = URL.createObjectURL(f);
    setPreviewUrl(url);
  }, []);

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    setFile(null); setPreviewUrl(null); setBlurZones([]); setDlUrl(null);
    setState("idle"); setErr(null); setDrawing(false); setCurrentRect(null);
  };

  const getRelativePos = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = overlayRef.current!.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    };
  };

  const onMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!file) return;
    e.preventDefault();
    const pos = getRelativePos(e);
    setDrawing(true);
    setDrawStart(pos);
    setCurrentRect({ x: pos.x, y: pos.y, w: 0, h: 0 });
  };

  const onMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!drawing || !drawStart) return;
    const pos = getRelativePos(e);
    const x = Math.min(pos.x, drawStart.x);
    const y = Math.min(pos.y, drawStart.y);
    const w = Math.abs(pos.x - drawStart.x);
    const h = Math.abs(pos.y - drawStart.y);
    setCurrentRect({ x, y, w, h });
  };

  const onMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!drawing || !currentRect) return;
    if (currentRect.w > 0.02 && currentRect.h > 0.02) {
      setBlurZones(prev => [...prev, { id: nextId, ...currentRect }]);
      setNextId(n => n + 1);
    }
    setDrawing(false);
    setDrawStart(null);
    setCurrentRect(null);
  };

  const removeZone = (id: number) => setBlurZones(prev => prev.filter(z => z.id !== id));

  const handleApply = async () => {
    if (!file || blurZones.length === 0) return;
    setState("processing"); setErr(null);
    if (dlUrl) URL.revokeObjectURL(dlUrl);
    try {
      const img = await loadImage(file);
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);

      for (const zone of blurZones) {
        const sx = Math.round(zone.x * w);
        const sy = Math.round(zone.y * h);
        const sw = Math.round(zone.w * w);
        const sh = Math.round(zone.h * h);
        if (sw < 2 || sh < 2) continue;
        const tmp = document.createElement("canvas");
        tmp.width = sw; tmp.height = sh;
        const tCtx = tmp.getContext("2d")!;
        tCtx.filter = `blur(${blurStrength}px)`;
        tCtx.drawImage(img, sx, sy, sw, sh, -blurStrength * 2, -blurStrength * 2, sw + blurStrength * 4, sh + blurStrength * 4);
        ctx.drawImage(tmp, sx, sy, sw, sh);
      }

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(b => b ? resolve(b) : reject(new Error("Export failed")), "image/jpeg", 0.92);
      });
      const url = URL.createObjectURL(blob);
      setDlUrl(url);
      setState("done");
      addEntry({ toolSlug: "blur-face", toolName: "Blur Face", inputName: file.name, outputName: `${baseName(file)}_blurred.jpg` });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Processing failed");
      setState("error");
    }
  };

  const pct = Math.round(((blurStrength - 1) / 49) * 100);

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb">
        <Link href="/">DoxPDF</Link><span>›</span><Link href="/#image-tools">Image Tools</Link><span>›</span><span>Blur Face</span>
      </div>

      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#334155,#475569)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#334155,#475569)" }}>
            <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="8" r="4"/><path d="M6 20v-2a6 6 0 0 1 12 0v2"/>
              <line x1="3" y1="3" x2="21" y2="21" stroke="#ffffff88" strokeWidth="2"/>
            </svg>
          </div>
          <div className="tool-info">
            <h1>Blur Face</h1>
            <span className="tool-badge" style={{ background: "rgba(71,85,105,0.1)", color: "#475569" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#475569", flexShrink: 0 }} />
              Browser-only · Zero upload
            </span>
            <p className="tool-desc">Draw rectangles over faces or sensitive areas to apply Gaussian blur. Protect privacy before sharing photos. All processing happens locally in your browser.</p>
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
              <div className="w-11 h-11 rounded-2xl bg-white border border-slate-100 shadow-sm flex items-center justify-center text-slate-600 mb-3">
                <Upload size={20} strokeWidth={2.2} />
              </div>
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop image now!" : "Drop an image or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">JPEG, PNG, WebP — any photo with faces</p>
              <button type="button" onClick={e => { e.stopPropagation(); inputRef.current?.click(); }}
                className="lum-btn-primary text-xs px-5 py-2 mt-4">Select Image</button>
              <input ref={inputRef} type="file" accept="image/*" className="hidden"
                onChange={e => setFileInput(e.target.files?.[0] ?? null)}
                onClick={e => e.stopPropagation()} />
            </div>
          )}

          {file && previewUrl && state !== "done" && (
            <>
              <div className="img-thumb-row" style={{ marginBottom: 12 }}>
                <img src={previewUrl} alt={file.name} className="img-thumb" />
                <div className="img-thumb-info">
                  <p className="img-thumb-name">{file.name}</p>
                  <p className="img-thumb-meta">{fmt(file.size)} · {blurZones.length} blur zone{blurZones.length !== 1 ? "s" : ""}</p>
                </div>
                <button className="tool-file-rm" onClick={reset}><X size={13} /></button>
              </div>

              <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, padding: "10px 14px", marginBottom: 12, fontSize: 12, color: "#64748b" }}>
                <strong style={{ color: "#334155" }}>How to use:</strong> Click and drag rectangles over the faces or areas you want to blur. Add as many zones as needed.
              </div>

              {/* Interactive image with draw overlay */}
              <div
                ref={overlayRef}
                style={{ position: "relative", display: "inline-block", cursor: "crosshair", maxWidth: "100%", userSelect: "none" }}
                onMouseDown={onMouseDown}
                onMouseMove={onMouseMove}
                onMouseUp={onMouseUp}
                onMouseLeave={onMouseUp}
              >
                <img src={previewUrl} alt="" style={{ display: "block", maxWidth: "100%", maxHeight: 480, borderRadius: 12, pointerEvents: "none" }} draggable={false} />
                {/* Existing zones */}
                {blurZones.map(zone => (
                  <div key={zone.id} style={{
                    position: "absolute",
                    left: `${zone.x * 100}%`, top: `${zone.y * 100}%`,
                    width: `${zone.w * 100}%`, height: `${zone.h * 100}%`,
                    border: "2px dashed rgba(255,255,255,0.9)",
                    background: "rgba(51,65,85,0.3)",
                    borderRadius: 4,
                    backdropFilter: "blur(2px)",
                    pointerEvents: "none",
                  }}>
                    <button
                      onMouseDown={e => { e.stopPropagation(); removeZone(zone.id); }}
                      style={{
                        position: "absolute", top: -10, right: -10, width: 20, height: 20,
                        borderRadius: "50%", background: "#ef4444", color: "#fff", border: "none",
                        cursor: "pointer", fontSize: 11, display: "flex", alignItems: "center", justifyContent: "center",
                        pointerEvents: "all",
                      }}
                    >×</button>
                  </div>
                ))}
                {/* Current drawing rect */}
                {drawing && currentRect && currentRect.w > 0 && currentRect.h > 0 && (
                  <div style={{
                    position: "absolute",
                    left: `${currentRect.x * 100}%`, top: `${currentRect.y * 100}%`,
                    width: `${currentRect.w * 100}%`, height: `${currentRect.h * 100}%`,
                    border: "2px solid #fff",
                    background: "rgba(51,65,85,0.25)",
                    borderRadius: 4,
                    pointerEvents: "none",
                  }} />
                )}
              </div>

              {blurZones.length > 0 && (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 10 }}>
                  <span style={{ fontSize: 12, color: "#64748b" }}>{blurZones.length} zone{blurZones.length !== 1 ? "s" : ""} drawn</span>
                  <button onClick={() => setBlurZones([])}
                    style={{ fontSize: 11, color: "#ef4444", background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}>
                    <Trash2 size={11} /> Clear all zones
                  </button>
                </div>
              )}

              <div className="img-controls" style={{ marginTop: 14 }}>
                <div className="img-ctrl-row">
                  <span className="img-ctrl-label">Blur strength</span>
                  <input type="range" min={5} max={50} value={blurStrength}
                    onChange={e => setBlurStrength(Number(e.target.value))}
                    className="img-slider" style={{ "--pct": `${pct}%` } as React.CSSProperties} />
                  <span className="img-ctrl-val">{blurStrength}px</span>
                </div>
                <p style={{ fontSize: 11, color: "#94a3b8" }}>
                  {blurStrength <= 15 ? "Soft blur — subtle privacy protection" : blurStrength <= 30 ? "Medium blur — good for faces" : "Heavy blur — maximum privacy"}
                </p>
              </div>
            </>
          )}

          {state === "processing" && (
            <div className="tool-progress" style={{ marginTop: 14 }}>
              <div className="tool-progress-label"><span>Applying blur zones…</span></div>
              <div className="tool-progress-track"><div className="tool-progress-fill indeterminate" /></div>
            </div>
          )}

          {state === "error" && err && (
            <div className="tool-err"><AlertCircle size={16} />{err}</div>
          )}

          {state === "done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head">
                <span className="tool-result-check">✓</span>
                <span>{blurZones.length} blur zone{blurZones.length !== 1 ? "s" : ""} applied</span>
              </div>
              <div className="tool-result-body">
                <div className="tool-result-btns">
                  <a href={dlUrl} download={`${baseName(file!)}_blurred.jpg`} className="tool-dl-btn">
                    <Download size={15} /> Download blurred image
                  </a>
                  <button className="tool-ghost-btn" onClick={reset}>Blur another image</button>
                </div>
              </div>
            </div>
          )}

          {file && state !== "done" && (
            <button className="tool-cta" onClick={handleApply}
              disabled={blurZones.length === 0 || state === "processing"}
              style={{ background: "linear-gradient(135deg,#334155,#475569)", marginTop: 16 }}>
              {state === "processing"
                ? <><span className="tool-spinner" />Applying blur…</>
                : blurZones.length === 0
                ? "Draw blur zones on the image first"
                : `Apply blur to ${blurZones.length} zone${blurZones.length !== 1 ? "s" : ""} →`}
            </button>
          )}

          <p className="tool-priv">🔒 Processed entirely in your browser. No server upload. No data retention.</p>

          {history.filter(h => h.toolSlug === "blur-face").length > 0 && (
            <div className="tool-history">
              <div className="tool-history-header">
                <p className="tool-history-title">Recent blurs</p>
                <button className="tool-history-clear" onClick={clearHistory}>Clear</button>
              </div>
              {history.filter(h => h.toolSlug === "blur-face").slice(0, 4).map(h => (
                <div key={h.id} className="tool-history-row">
                  <div className="tool-history-icon">
                    <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M6 20v-2a6 6 0 0 1 12 0v2"/></svg>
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
            { n: "1", c: "#334155", t: "Upload your photo", d: "Drop any image. Files stay in your browser — nothing is sent to any server." },
            { n: "2", c: "#475569", t: "Draw blur zones", d: "Click and drag rectangles over faces or sensitive areas. Add as many as needed." },
            { n: "3", c: "#64748b", t: "Download result", d: "Click Apply and download the blurred image. Gaussian blur is applied to each zone." },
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
