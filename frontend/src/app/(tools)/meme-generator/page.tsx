"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Smile } from "lucide-react";
import { useConversionHistory, timeAgo } from "@/hooks/useConversionHistory";

type State = "idle" | "done" | "error";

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

function drawMeme(canvas: HTMLCanvasElement, img: HTMLImageElement, top: string, bottom: string, fontSize: number) {
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const fs = Math.max(20, Math.round(canvas.height * (fontSize / 100)));
  ctx.font = `900 ${fs}px Impact, Arial Black, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = Math.max(2, fs * 0.08);
  const x = canvas.width / 2;
  if (top) {
    ctx.strokeText(top.toUpperCase(), x, fs * 0.15);
    ctx.fillText(top.toUpperCase(), x, fs * 0.15);
  }
  if (bottom) {
    ctx.textBaseline = "bottom";
    ctx.strokeText(bottom.toUpperCase(), x, canvas.height - fs * 0.15);
    ctx.fillText(bottom.toUpperCase(), x, canvas.height - fs * 0.15);
  }
}

export default function MemeGeneratorPage() {
  const [file, setFile] = useState<File | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [topText, setTopText] = useState("");
  const [bottomText, setBottomText] = useState("One does not simply");
  const [fontSize, setFontSize] = useState(8);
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
    try {
      const loaded = await loadImage(f);
      setImg(loaded);
    } catch { setErr("Failed to load image"); }
  }, []);

  useEffect(() => {
    if (!img || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const maxW = Math.min(img.naturalWidth, 800);
    const scale = maxW / img.naturalWidth;
    canvas.width = maxW;
    canvas.height = Math.round(img.naturalHeight * scale);
    drawMeme(canvas, img, topText, bottomText, fontSize);
  }, [img, topText, bottomText, fontSize]);

  const reset = () => {
    setFile(null); setImg(null); setDlUrl(null); setState("idle"); setErr(null); setTopText(""); setBottomText("One does not simply");
  };

  const handleExport = () => {
    if (!canvasRef.current || !img || !file) return;
    setState("idle");
    const canvas = canvasRef.current;
    canvas.toBlob(blob => {
      if (!blob) { setErr("Export failed"); setState("error"); return; }
      if (dlUrl) URL.revokeObjectURL(dlUrl);
      const url = URL.createObjectURL(blob);
      setDlUrl(url);
      setState("done");
      addEntry({ toolSlug: "meme-generator", toolName: "Meme Generator", inputName: file.name, outputName: `${baseName(file)}_meme.jpg` });
    }, "image/jpeg", 0.92);
  };

  const pct = Math.round(((fontSize - 2) / 18) * 100);

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb">
        <Link href="/">DoxPDF</Link><span>›</span><Link href="/#image-tools">Image Tools</Link><span>›</span><span>Meme Generator</span>
      </div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#4f46e5,#818cf8)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#4338ca,#4f46e5)" }}>
            <Smile size={26} color="#fff" strokeWidth={2} />
          </div>
          <div className="tool-info">
            <h1>Meme Generator</h1>
            <span className="tool-badge" style={{ background: "rgba(99,102,241,0.1)", color: "#4338ca" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#4338ca", flexShrink: 0 }} />Browser-only · Zero upload
            </span>
            <p className="tool-desc">Create classic memes with top and bottom text in Impact font. Live preview updates as you type. Download as JPEG instantly.</p>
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
              <div className="w-11 h-11 rounded-2xl bg-white border border-amber-100 shadow-sm flex items-center justify-center text-amber-600 mb-3">
                <Upload size={20} strokeWidth={2.2} />
              </div>
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop image now!" : "Drop an image or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">Use any image as your meme template</p>
              <button type="button" onClick={e => { e.stopPropagation(); inputRef.current?.click(); }} className="lum-btn-primary text-xs px-5 py-2 mt-4">Select Image</button>
              <input ref={inputRef} type="file" accept="image/*" className="hidden"
                onChange={e => setFileInput(e.target.files?.[0] ?? null)}
                onClick={e => e.stopPropagation()} />
            </div>
          )}
          {file && (
            <>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
                <canvas ref={canvasRef} style={{ maxWidth: "100%", borderRadius: 8, boxShadow: "0 2px 12px rgba(0,0,0,0.12)" }} />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <span style={{ fontSize: 11, color: "#64748b" }}>{file.name} · {fmt(file.size)}</span>
                <button className="tool-file-rm" onClick={reset}><X size={13} /></button>
              </div>
              <div className="img-controls">
                <div style={{ marginBottom: 10 }}>
                  <label style={{ fontSize: 11, fontWeight: 700, color: "#64748b", display: "block", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.06em" }}>Top Text</label>
                  <input className="img-meme-input" type="text" placeholder="TOP TEXT" value={topText} onChange={e => setTopText(e.target.value)} />
                </div>
                <div style={{ marginBottom: 10 }}>
                  <label style={{ fontSize: 11, fontWeight: 700, color: "#64748b", display: "block", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.06em" }}>Bottom Text</label>
                  <input className="img-meme-input" type="text" placeholder="BOTTOM TEXT" value={bottomText} onChange={e => setBottomText(e.target.value)} />
                </div>
                <div className="img-ctrl-row">
                  <span className="img-ctrl-label">Font Size</span>
                  <input type="range" min={2} max={20} value={fontSize}
                    onChange={e => setFontSize(Number(e.target.value))}
                    className="img-slider" style={{ "--pct": `${pct}%` } as React.CSSProperties} />
                  <span className="img-ctrl-val">{fontSize}%</span>
                </div>
              </div>
              {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
              {state === "done" && dlUrl && (
                <div className="tool-result">
                  <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Meme ready!</span></div>
                  <div className="tool-result-body">
                    <div className="tool-result-btns">
                      <a href={dlUrl} download={`${baseName(file!)}_meme.jpg`} className="tool-dl-btn"><Download size={15} /> Download meme</a>
                      <button className="tool-ghost-btn" onClick={reset}>Create another</button>
                    </div>
                  </div>
                </div>
              )}
              <button className="tool-cta" onClick={handleExport}
                style={{ background: "linear-gradient(135deg,#4338ca,#4f46e5)", marginTop: 16 }}>
                Download meme →
              </button>
            </>
          )}
          <p className="tool-priv">🔒 Processed entirely in your browser. No server upload.</p>
        </div>
      </div>
    </main>
  );
}
