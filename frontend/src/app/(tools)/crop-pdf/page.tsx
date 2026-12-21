"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Upload, X, Download, AlertCircle, Crop,
  ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Maximize2, RotateCcw,
} from "lucide-react";
import CloudPickButtons from "@/components/CloudPickButtons";

type State  = "idle" | "loading" | "ready" | "processing" | "done" | "error";
type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "center";
type CropBox = { x: number; y: number; w: number; h: number };

const fmt      = (b: number) => b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`;
const baseName = (f: File) => f.name.replace(/\.[^/.]+$/, "");
const clamp    = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const DEFAULT_BOX: CropBox = { x: 0, y: 0, w: 1, h: 1 };
const MIN_BOX = 0.05;

const HANDLES: Array<[Handle, React.CSSProperties]> = [
  ["nw", { top: 0,     left: 0,     transform: "translate(-50%, -50%)", cursor: "nw-resize" }],
  ["n",  { top: 0,     left: "50%", transform: "translate(-50%, -50%)", cursor: "n-resize"  }],
  ["ne", { top: 0,     right: 0,    transform: "translate(50%,  -50%)", cursor: "ne-resize" }],
  ["e",  { top: "50%", right: 0,    transform: "translate(50%,  -50%)", cursor: "e-resize"  }],
  ["se", { bottom: 0,  right: 0,    transform: "translate(50%,   50%)", cursor: "se-resize" }],
  ["s",  { bottom: 0,  left: "50%", transform: "translate(-50%,  50%)", cursor: "s-resize"  }],
  ["sw", { bottom: 0,  left: 0,     transform: "translate(-50%,  50%)", cursor: "sw-resize" }],
  ["w",  { top: "50%", left: 0,     transform: "translate(-50%, -50%)", cursor: "w-resize"  }],
];

export default function CropPdfPage() {
  const [file,       setFile]       = useState<File | null>(null);
  const [over,       setOver]       = useState(false);
  const [state,      setState]      = useState<State>("idle");
  const [dlUrl,      setDlUrl]      = useState<string | null>(null);
  const [err,        setErr]        = useState<string | null>(null);
  const [pageNum,    setPageNum]    = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [zoom,       setZoom]       = useState(1.0);
  const [cropBox,    setCropBox]    = useState<CropBox>(DEFAULT_BOX);
  const [pageCrops,  setPageCrops]  = useState<Record<number, CropBox>>({});
  const [cropScope,  setCropScope]  = useState<"all" | "current">("all");
  const [pageSize,   setPageSize]   = useState({ w: 595, h: 842 });

  const canvasRef    = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef     = useRef<HTMLInputElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfDocRef = useRef<any>(null);
  const dragRef = useRef<{
    handle: Handle; startX: number; startY: number;
    startBox: CropBox; canvasW: number; canvasH: number;
  } | null>(null);

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    pdfDocRef.current = null;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null);
    setPageNum(1); setTotalPages(1); setZoom(1);
    setCropBox(DEFAULT_BOX); setPageCrops({});
  };
  const reset = () => { setFile(null); setDlUrl(null); setState("idle"); setErr(null); pdfDocRef.current = null; };
  const resetCrop = () => { setCropBox(DEFAULT_BOX); setPageCrops({}); };

  // PDF rendering
  useEffect(() => {
    if (!file) return;
    setState("loading");
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        if (!pdfDocRef.current) {
          pdfDocRef.current = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
          setTotalPages(pdfDocRef.current.numPages);
        }
        const pg = await pdfDocRef.current.getPage(pageNum);
        const baseVp = pg.getViewport({ scale: 1 });
        setPageSize({ w: baseVp.width, h: baseVp.height });
        const colW = (containerRef.current?.offsetWidth ?? 700) - 48;
        const sc = Math.max(0.4, colW / baseVp.width) * zoom;
        const vp = pg.getViewport({ scale: sc });
        const canvas = canvasRef.current!;
        canvas.width = vp.width; canvas.height = vp.height;
        await pg.render({ canvasContext: canvas.getContext("2d")!, viewport: vp }).promise;
        setState("ready");
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Render failed");
        setState("error");
      }
    })();
  }, [file, pageNum, zoom]);

  // Global drag handlers
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragRef.current) return;
      const { handle, startX, startY, startBox, canvasW, canvasH } = dragRef.current;
      const dx = (e.clientX - startX) / canvasW;
      const dy = (e.clientY - startY) / canvasH;
      let { x, y, w, h } = startBox;
      switch (handle) {
        case "center": x = clamp(x + dx, 0, 1 - w); y = clamp(y + dy, 0, 1 - h); break;
        case "n": { const ny = clamp(y + dy, 0, y + h - MIN_BOX); h = y + h - ny; y = ny; break; }
        case "s": h = clamp(h + dy, MIN_BOX, 1 - y); break;
        case "e": w = clamp(w + dx, MIN_BOX, 1 - x); break;
        case "w": { const nx = clamp(x + dx, 0, x + w - MIN_BOX); w = x + w - nx; x = nx; break; }
        case "nw": {
          const nx = clamp(x + dx, 0, x + w - MIN_BOX); w = x + w - nx; x = nx;
          const ny = clamp(y + dy, 0, y + h - MIN_BOX); h = y + h - ny; y = ny; break;
        }
        case "ne": {
          w = clamp(w + dx, MIN_BOX, 1 - x);
          const ny = clamp(y + dy, 0, y + h - MIN_BOX); h = y + h - ny; y = ny; break;
        }
        case "se": w = clamp(w + dx, MIN_BOX, 1 - x); h = clamp(h + dy, MIN_BOX, 1 - y); break;
        case "sw": {
          const nx = clamp(x + dx, 0, x + w - MIN_BOX); w = x + w - nx; x = nx;
          h = clamp(h + dy, MIN_BOX, 1 - y); break;
        }
      }
      const nb: CropBox = { x, y, w, h };
      if (cropScope === "current") {
        setPageCrops(prev => ({ ...prev, [pageNum]: nb }));
      } else {
        setCropBox(nb);
      }
    };
    const onUp = () => { dragRef.current = null; };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup",   onUp);
    return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
  }, [cropScope, pageNum]);

  const displayCrop: CropBox = cropScope === "all" ? cropBox : (pageCrops[pageNum] ?? cropBox);

  const startDrag = (handle: Handle, e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    const canvas = canvasRef.current; if (!canvas) return;
    dragRef.current = {
      handle, startX: e.clientX, startY: e.clientY,
      startBox: { ...displayCrop },
      canvasW: canvas.offsetWidth, canvasH: canvas.offsetHeight,
    };
  };

  const handleCrop = () => {
    if (!file) return;
    setState("processing"); setErr(null);
    const { w: pw, h: ph } = pageSize;
    const toMargins = (box: CropBox) => ({
      top:    Math.round(box.y * ph),
      left:   Math.round(box.x * pw),
      bottom: Math.round((1 - box.y - box.h) * ph),
      right:  Math.round((1 - box.x - box.w) * pw),
    });
    const worker = new Worker(new URL("@/workers/pdf.worker.ts", import.meta.url));
    worker.onmessage = e => {
      worker.terminate();
      if (e.data.status === "success") {
        setDlUrl(URL.createObjectURL(new Blob([e.data.bytes], { type: "application/pdf" })));
        setState("done");
      } else { setErr(e.data.message || "Failed"); setState("error"); }
    };
    worker.onerror = () => { worker.terminate(); setErr("Worker error"); setState("error"); };
    file.arrayBuffer().then(buf => {
      if (cropScope === "all") {
        worker.postMessage({ type: "CROP_PDF", file: buf, margins: toMargins(cropBox) });
      } else {
        // Build per-page margin map; pages without explicit crops use cropBox
        const perPageMargins: Record<number, ReturnType<typeof toMargins>> = {};
        for (let p = 1; p <= totalPages; p++) {
          perPageMargins[p] = toMargins(pageCrops[p] ?? cropBox);
        }
        worker.postMessage({ type: "CROP_PDF", file: buf, perPageMargins });
      }
    });
  };

  const outputName = file ? `${baseName(file)}_cropped.pdf` : "cropped.pdf";
  const inEditor   = !!file && state !== "done";

  return (
    <main className="tool-page" style={inEditor ? { maxWidth: "none" } : undefined}>
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>Crop PDF</span></div>

      {/* ── Upload phase ── */}
      {!file && (
        <>
          <div className="tool-shell">
            <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#4f46e5,#7c3aed)" }} />
            <div className="tool-header">
              <div className="tool-icon" style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)" }}>
                <Crop size={26} color="#fff" strokeWidth={2.2} />
              </div>
              <div className="tool-info">
                <h1>Crop PDF</h1>
                <span className="tool-badge" style={{ background: "rgba(79,70,229,0.1)", color: "#4f46e5" }}>
                  <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#4f46e5", flexShrink: 0 }} />
                  Browser-only · Zero upload
                </span>
                <p className="tool-desc">Visually select the crop area on each PDF page. All in-browser — your file never leaves your device.</p>
              </div>
            </div>
            <div className="tool-body">
              <div role="button" tabIndex={0}
                className={`lum-dropzone py-8 px-5 flex flex-col items-center text-center ${over ? "is-over" : ""}`}
                onClick={() => inputRef.current?.click()}
                onKeyDown={e => e.key === "Enter" && inputRef.current?.click()}
                onDragOver={e => { e.preventDefault(); setOver(true); }}
                onDragLeave={() => setOver(false)}
                onDrop={e => { e.preventDefault(); setOver(false); setFileInput(e.dataTransfer.files[0] ?? null); }}>
                <div className="w-11 h-11 rounded-2xl bg-white border border-rose-100 shadow-sm flex items-center justify-center text-rose-500 mb-3">
                  <Upload size={20} strokeWidth={2.2} />
                </div>
                <p className="font-bold text-slate-800 text-sm">{over ? "Drop PDF now!" : "Drop a PDF or click to browse"}</p>
                <p className="text-xs text-slate-500 mt-1">Drag the selection handles to visually define your crop area</p>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 16 }} onClick={e => e.stopPropagation()}>
                  <button type="button" onClick={e => { e.stopPropagation(); inputRef.current?.click(); }} className="lum-btn-primary text-xs px-5 py-2">Select File</button>
                  <CloudPickButtons onFile={setFileInput} />
                </div>
                <input ref={inputRef} type="file" accept="application/pdf" className="hidden"
                  onChange={e => setFileInput(e.target.files?.[0] ?? null)} onClick={e => e.stopPropagation()} />
              </div>
              <button className="tool-cta" disabled style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)" }}>Select a PDF first</button>
              <p className="tool-priv">🔒 Processed in-browser. No upload. No data retention.</p>
            </div>
          </div>
          <div className="tool-how">
            <h2 className="tool-how-title">How it works</h2>
            <div className="tool-steps">
              {[
                { n: "1", c: "#4f46e5", t: "Upload PDF", d: "Drop any PDF. It stays local — nothing is uploaded." },
                { n: "2", c: "#a855f7", t: "Draw crop area", d: "Drag the handles on the preview to define your crop." },
                { n: "3", c: "#7c3aed", t: "Download", d: "Download the cropped PDF with your original filename." },
              ].map(s => (
                <div className="tool-step" key={s.n}>
                  <div className="tool-step-n" style={{ background: s.c }}>{s.n}</div>
                  <h3>{s.t}</h3><p>{s.d}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ── Done phase ── */}
      {file && state === "done" && dlUrl && (
        <div className="tool-shell">
          <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#4f46e5,#7c3aed)" }} />
          <div className="tool-body">
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>PDF cropped successfully</span></div>
              <div className="tool-result-body"><div className="tool-result-btns">
                <a href={dlUrl} download={outputName} className="tool-dl-btn"><Download size={15} /> Download {outputName}</a>
                <button className="tool-ghost-btn" onClick={reset}>Crop another</button>
              </div></div>
            </div>
          </div>
        </div>
      )}

      {/* ── Editor phase ── */}
      {inEditor && (
        <div style={{
          display: "flex", height: "calc(100vh - 110px)",
          borderRadius: 16, overflow: "hidden",
          border: "1.5px solid #e2e8f0",
          boxShadow: "0 4px 32px rgba(0,0,0,0.08)",
        }}>

          {/* LEFT: Canvas workspace */}
          <div ref={containerRef} style={{
            flex: 1, minWidth: 0, background: "#cbd5e1",
            display: "flex", flexDirection: "column", position: "relative",
          }}>
            <div style={{
              flex: 1, overflow: "auto", padding: "32px 24px 96px",
              display: "flex", alignItems: "flex-start", justifyContent: "center",
            }}>

              {state === "loading" && (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", minHeight: 400, gap: 10 }}>
                  <div className="tool-spinner" style={{ width: 24, height: 24, borderTopColor: "#4f46e5" }} />
                  <span style={{ color: "#64748b", fontSize: 13 }}>Rendering page…</span>
                </div>
              )}
              {state === "error" && err && (
                <div className="tool-err" style={{ margin: "auto" }}><AlertCircle size={16} />{err}</div>
              )}

              {/* Canvas is always mounted so the ref is available when the render effect fires.
                  CSS display:none hides it during loading/error without unmounting. */}
              <div style={{
                display: state === "ready" || state === "processing" ? "inline-block" : "none",
                position: "relative", lineHeight: 0, flexShrink: 0,
                boxShadow: "0 4px 32px rgba(0,0,0,0.3)", borderRadius: 2,
              }}>
                <canvas ref={canvasRef} style={{ display: "block" }} />

                {/* Dim areas outside crop box */}
                <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: `${displayCrop.y * 100}%`, background: "rgba(0,0,0,0.5)", pointerEvents: "none" }} />
                <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: `${(1 - displayCrop.y - displayCrop.h) * 100}%`, background: "rgba(0,0,0,0.5)", pointerEvents: "none" }} />
                <div style={{ position: "absolute", top: `${displayCrop.y * 100}%`, left: 0, width: `${displayCrop.x * 100}%`, height: `${displayCrop.h * 100}%`, background: "rgba(0,0,0,0.5)", pointerEvents: "none" }} />
                <div style={{ position: "absolute", top: `${displayCrop.y * 100}%`, right: 0, width: `${(1 - displayCrop.x - displayCrop.w) * 100}%`, height: `${displayCrop.h * 100}%`, background: "rgba(0,0,0,0.5)", pointerEvents: "none" }} />

                {/* Crop selection box */}
                <div
                  onMouseDown={e => startDrag("center", e)}
                  style={{
                    position: "absolute",
                    left: `${displayCrop.x * 100}%`, top: `${displayCrop.y * 100}%`,
                    width: `${displayCrop.w * 100}%`, height: `${displayCrop.h * 100}%`,
                    border: "2px solid #4f46e5", boxSizing: "border-box",
                    cursor: "move", userSelect: "none",
                  }}>
                  {/* Rule-of-thirds guides */}
                  <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
                    <div style={{ position: "absolute", left: "33.33%",  top: 0, bottom: 0, borderLeft: "1px solid rgba(255,255,255,0.3)" }} />
                    <div style={{ position: "absolute", left: "66.66%",  top: 0, bottom: 0, borderLeft: "1px solid rgba(255,255,255,0.3)" }} />
                    <div style={{ position: "absolute", top: "33.33%", left: 0, right: 0, borderTop: "1px solid rgba(255,255,255,0.3)" }} />
                    <div style={{ position: "absolute", top: "66.66%", left: 0, right: 0, borderTop: "1px solid rgba(255,255,255,0.3)" }} />
                  </div>
                  {/* Resize handles */}
                  {HANDLES.map(([handle, style]) => (
                    <div key={handle}
                      onMouseDown={e => { e.stopPropagation(); startDrag(handle, e); }}
                      style={{
                        position: "absolute",
                        width: 10, height: 10,
                        background: "#fff",
                        border: "2px solid #4f46e5",
                        borderRadius: 2,
                        zIndex: 10,
                        ...style,
                      }} />
                  ))}
                </div>
              </div>
            </div>

            {/* Floating bottom bar */}
            <div style={{
              position: "absolute", bottom: 20, left: "50%", transform: "translateX(-50%)",
              display: "flex", alignItems: "center", gap: 4,
              padding: "8px 18px",
              background: "rgba(255,255,255,0.96)",
              backdropFilter: "blur(16px)",
              border: "1px solid rgba(255,255,255,0.8)",
              borderRadius: 40,
              boxShadow: "0 4px 24px rgba(0,0,0,0.18), 0 1px 4px rgba(0,0,0,0.08)",
              fontSize: 13, userSelect: "none", whiteSpace: "nowrap",
            }}>
              <button onClick={() => setPageNum(p => Math.max(1, p - 1))} disabled={pageNum <= 1}
                style={{ background: "none", border: "none", cursor: pageNum <= 1 ? "default" : "pointer", color: pageNum <= 1 ? "#cbd5e1" : "#475569", display: "flex", padding: "2px 4px" }}>
                <ChevronLeft size={16} />
              </button>
              <span style={{ color: "#334155", fontWeight: 600, minWidth: 56, textAlign: "center" }}>{pageNum} / {totalPages}</span>
              <button onClick={() => setPageNum(p => Math.min(totalPages, p + 1))} disabled={pageNum >= totalPages}
                style={{ background: "none", border: "none", cursor: pageNum >= totalPages ? "default" : "pointer", color: pageNum >= totalPages ? "#cbd5e1" : "#475569", display: "flex", padding: "2px 4px" }}>
                <ChevronRight size={16} />
              </button>
              <div style={{ width: 1, height: 18, background: "#e2e8f0", margin: "0 8px" }} />
              <button onClick={() => setZoom(z => Math.max(0.4, +(z - 0.25).toFixed(2)))}
                style={{ background: "none", border: "none", cursor: "pointer", color: "#475569", display: "flex", padding: "2px 4px" }}>
                <ZoomOut size={15} />
              </button>
              <span style={{ color: "#334155", fontWeight: 600, minWidth: 44, textAlign: "center" }}>{Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom(z => Math.min(3, +(z + 0.25).toFixed(2)))}
                style={{ background: "none", border: "none", cursor: "pointer", color: "#475569", display: "flex", padding: "2px 4px" }}>
                <ZoomIn size={15} />
              </button>
              <button onClick={() => setZoom(1)} title="Reset zoom"
                style={{ background: "none", border: "none", cursor: "pointer", color: "#94a3b8", display: "flex", padding: "2px 4px", marginLeft: 2 }}>
                <Maximize2 size={14} />
              </button>
            </div>
          </div>

          {/* RIGHT: Sidebar */}
          <div style={{
            width: 272, flexShrink: 0,
            background: "#fff", borderLeft: "1.5px solid #e2e8f0",
            display: "flex", flexDirection: "column",
            padding: "24px 20px",
          }}>
            {/* Header */}
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg,#4f46e5,#7c3aed)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <Crop size={18} color="#fff" strokeWidth={2.2} />
              </div>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: 0, lineHeight: 1.2 }}>Crop PDF</h2>
                <span style={{ fontSize: 11, color: "#94a3b8", display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{file.name}</span>
              </div>
              <button onClick={reset} style={{ marginLeft: "auto", background: "none", border: "none", cursor: "pointer", color: "#cbd5e1", display: "flex", flexShrink: 0, padding: 2 }}>
                <X size={15} />
              </button>
            </div>

            {/* Instruction */}
            <div style={{
              background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10,
              padding: "10px 12px", fontSize: 12, color: "#64748b", lineHeight: 1.6, marginBottom: 20,
            }}>
              Drag the edges or corners of the selection box to define the crop area. Use the bottom bar to navigate pages and adjust zoom.
            </div>

            {/* Reset all */}
            <button onClick={resetCrop} style={{
              display: "flex", alignItems: "center", gap: 7, justifyContent: "center",
              padding: "9px 16px", borderRadius: 8, border: "1.5px solid #e2e8f0",
              background: "none", color: "#475569", fontSize: 12, fontWeight: 600,
              cursor: "pointer", marginBottom: 20, width: "100%",
            }}>
              <RotateCcw size={13} /> Reset all
            </button>

            <div style={{ width: "100%", height: 1, background: "#f1f5f9", marginBottom: 20 }} />

            {/* Scope radio */}
            <span style={{ fontSize: 11, fontWeight: 700, color: "#94a3b8", letterSpacing: "0.07em", textTransform: "uppercase", marginBottom: 10, display: "block" }}>Apply to</span>
            {(["all", "current"] as const).map(scope => (
              <label key={scope} style={{
                display: "flex", alignItems: "center", gap: 9, marginBottom: 10,
                cursor: "pointer", fontSize: 13,
                color: cropScope === scope ? "#4f46e5" : "#475569",
                fontWeight: cropScope === scope ? 600 : 400,
              }}>
                <input type="radio" value={scope} checked={cropScope === scope}
                  onChange={() => setCropScope(scope)}
                  style={{ accentColor: "#4f46e5", width: 15, height: 15, cursor: "pointer" }} />
                {scope === "all" ? "All pages" : "Current page only"}
              </label>
            ))}

            <div style={{ flex: 1 }} />

            {/* File info */}
            <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 16 }}>
              {fmt(file.size)} · {totalPages} page{totalPages > 1 ? "s" : ""}
            </div>

            {state === "error" && err && (
              <div className="tool-err" style={{ marginBottom: 12 }}><AlertCircle size={14} />{err}</div>
            )}
            {state === "processing" && (
              <div className="tool-progress" style={{ marginBottom: 12 }}>
                <div className="tool-progress-label"><span>Cropping…</span></div>
                <div className="tool-progress-track"><div className="tool-progress-fill indeterminate" /></div>
              </div>
            )}

            {/* CTA */}
            <button className="tool-cta" onClick={handleCrop}
              disabled={state === "processing" || state === "loading"}
              style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)", margin: 0, width: "100%" }}>
              {state === "processing" ? <><span className="tool-spinner" />Cropping…</> : "Crop PDF →"}
            </button>
            <p className="tool-priv" style={{ textAlign: "center", marginTop: 12 }}>🔒 In-browser · Zero upload</p>
          </div>
        </div>
      )}
    </main>
  );
}
