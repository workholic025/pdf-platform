"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Upload, X, Download, AlertCircle, Edit3, ChevronLeft, ChevronRight,
  MousePointer, Type, Square, Eraser, Trash2, Minus, Plus, Layers,
  ZoomIn, ZoomOut, AlignLeft, AlignCenter, AlignRight,
} from "lucide-react";
import CloudPickButtons from "@/components/CloudPickButtons";

// ── Types ────────────────────────────────────────────────────────────────────

type AppState = "idle" | "loading" | "ready" | "processing" | "done" | "error";
type ToolType  = "select" | "text" | "highlight" | "rect" | "whiteout" | "stamp";
type FontFamily = "Helvetica" | "TimesRoman" | "Courier";
type StampLabel = "APPROVED" | "CONFIDENTIAL" | "DRAFT" | "PAID";

type BaseEl = { id: string; page: number; fx: number; fy: number };
type TextEl  = BaseEl & { kind: "text"; text: string; fontSize: number; fontFamily: FontFamily; bold: boolean; italic: boolean; align: "left"|"center"|"right"; color: string };
type RectEl  = BaseEl & { kind: "highlight"|"rect"|"whiteout"; fw: number; fh: number; color: string; opacity: number; strokeWidth: number };
type StampEl = BaseEl & { kind: "stamp"; label: StampLabel };
type PDFEl   = TextEl | RectEl | StampEl;

// ── Constants ─────────────────────────────────────────────────────────────────

const fmt = (b: number) => b < 1_048_576 ? `${(b/1024).toFixed(0)} KB` : `${(b/1_048_576).toFixed(1)} MB`;
const baseName = (f: File) => f.name.replace(/\.[^/.]+$/, "");
const uid = () => Math.random().toString(36).slice(2, 9);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const hexToRgb = (hex: string) => { const h = hex.replace("#",""); const n = parseInt(h,16); return { r:((n>>16)&255)/255, g:((n>>8)&255)/255, b:(n&255)/255 }; };

const FONTS: { label: string; value: FontFamily; css: string }[] = [
  { label: "Sans-serif",  value: "Helvetica",  css: "system-ui, sans-serif" },
  { label: "Serif",       value: "TimesRoman", css: "Georgia, serif" },
  { label: "Monospace",   value: "Courier",    css: "monospace" },
];

const STAMP_CFG: Record<StampLabel, { color: string; display: string }> = {
  APPROVED:     { color: "#16a34a", display: "✓ APPROVED" },
  CONFIDENTIAL: { color: "#dc2626", display: "CONFIDENTIAL" },
  DRAFT:        { color: "#d97706", display: "DRAFT" },
  PAID:         { color: "#2563eb", display: "PAID" },
};

const HL_COLORS  = ["#fef08a","#bbf7d0","#bfdbfe","#fecaca","#e9d5ff","#fed7aa"];
const TEXT_COLORS = ["#000000","#1d4ed8","#15803d","#dc2626","#7c3aed","#d97706","#ffffff"];

// ── Main component ────────────────────────────────────────────────────────────

export default function EditPdfPage() {
  const [file,       setFile]       = useState<File | null>(null);
  const [over,       setOver]       = useState(false);
  const [appState,   setAppState]   = useState<AppState>("idle");
  const [dlUrl,      setDlUrl]      = useState<string | null>(null);
  const [err,        setErr]        = useState<string | null>(null);
  const [pageNum,    setPageNum]    = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [pageW,      setPageW]      = useState(595);
  const [pageH,      setPageH]      = useState(842);
  const [elements,   setElements]   = useState<PDFEl[]>([]);
  const [selId,      setSelId]      = useState<string | null>(null);
  const [tool,       setTool]       = useState<ToolType>("text");
  const [stamp,      setStamp]      = useState<StampLabel>("APPROVED");
  const [hlColor,    setHlColor]    = useState("#fef08a");
  const [zoom,       setZoom]       = useState(1.0);
  const [canvasScale, setCanvasScale] = useState(1.0);  // px-per-PDF-point, for sizing overlays
  // live bounds while drag-drawing a shape
  const [drawBounds, setDrawBounds] = useState<{ fx:number;fy:number;fw:number;fh:number }|null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);  // outer scroll container
  const innerRef  = useRef<HTMLDivElement>(null);  // position:relative canvas wrapper
  const fileRef   = useRef<HTMLInputElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfDocRef = useRef<any>(null);
  const dragRef   = useRef<{ id:string; sx:number; sy:number; ofx:number; ofy:number }|null>(null);
  const drawRef   = useRef<{ startFx:number; startFy:number }|null>(null);

  /* ── Global mouse handlers (drag-move + drag-draw) ── */
  useEffect(() => {
    const rect = () => canvasRef.current?.getBoundingClientRect();
    const frac = (e: MouseEvent) => {
      const r = rect(); if (!r) return { fx: 0, fy: 0 };
      return { fx: clamp((e.clientX - r.left) / r.width, 0, 1), fy: clamp((e.clientY - r.top) / r.height, 0, 1) };
    };
    const onMove = (e: MouseEvent) => {
      if (dragRef.current) {
        const r = rect(); if (!r) return;
        const { id, sx, sy, ofx, ofy } = dragRef.current;
        setElements(prev => prev.map(el => el.id !== id ? el : {
          ...el, fx: clamp(ofx + (e.clientX - sx) / r.width, 0, 0.95), fy: clamp(ofy + (e.clientY - sy) / r.height, 0, 0.95),
        }));
      }
      if (drawRef.current) {
        const { fx: curFx, fy: curFy } = frac(e);
        const { startFx, startFy } = drawRef.current;
        setDrawBounds({ fx: Math.min(startFx, curFx), fy: Math.min(startFy, curFy), fw: Math.abs(curFx - startFx), fh: Math.abs(curFy - startFy) });
      }
    };
    const onUp = () => {
      dragRef.current = null;
      if (drawRef.current && drawBounds && drawBounds.fw > 0.01 && drawBounds.fh > 0.01) {
        const kind = (["highlight","rect","whiteout"].includes(tool) ? tool : "rect") as RectEl["kind"];
        const newEl: RectEl = { id: uid(), page: pageNum, kind, ...drawBounds, color: hlColor, opacity: kind === "highlight" ? 0.35 : 1, strokeWidth: 1.5 };
        setElements(prev => [...prev, newEl]);
        setSelId(newEl.id);
      }
      drawRef.current = null;
      setDrawBounds(null);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup",   onUp);
    return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool, hlColor, pageNum, drawBounds]);

  /* ── Render PDF page ── */
  useEffect(() => {
    if (!file) return;
    setAppState("loading");
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
        if (!pdfDocRef.current) {
          pdfDocRef.current = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
          setTotalPages(pdfDocRef.current.numPages);
        }
        const pg = await pdfDocRef.current.getPage(pageNum);
        const baseVp = pg.getViewport({ scale: 1 });
        setPageW(baseVp.width); setPageH(baseVp.height);
        // Fill the canvas column width; subtract 32px for 16px padding on each side
        const colW = (scrollRef.current?.offsetWidth ?? window.innerWidth - 280) - 32;
        const sc = Math.max(0.4, (colW / baseVp.width)) * zoom;
        const vp = pg.getViewport({ scale: sc });
        const canvas = canvasRef.current!;
        canvas.width = vp.width; canvas.height = vp.height;
        await pg.render({ canvasContext: canvas.getContext("2d")!, viewport: vp }).promise;
        setCanvasScale(sc);
        setAppState("ready");
      } catch (e) { setErr(e instanceof Error ? e.message : "Render failed"); setAppState("error"); }
    })();
  }, [file, pageNum, zoom]);

  /* ── Interactions on canvas inner div ── */
  const handleInnerMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target !== innerRef.current && target !== canvasRef.current) return;
    if (!["highlight","rect","whiteout"].includes(tool)) return;
    const r = canvasRef.current!.getBoundingClientRect();
    const startFx = clamp((e.clientX - r.left) / r.width, 0, 1);
    const startFy = clamp((e.clientY - r.top)  / r.height, 0, 1);
    drawRef.current = { startFx, startFy };
    setDrawBounds({ fx: startFx, fy: startFy, fw: 0, fh: 0 });
    e.preventDefault();
  };

  const handleInnerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (appState !== "ready") return;
    const target = e.target as HTMLElement;
    if (target !== innerRef.current && target !== canvasRef.current) return;
    if (drawRef.current) return; // was a drag, not a click
    const r = canvasRef.current!.getBoundingClientRect();
    const fx = clamp((e.clientX - r.left) / r.width, 0, 1);
    const fy = clamp((e.clientY - r.top)  / r.height, 0, 1);
    if (tool === "text") {
      const el: TextEl = { id: uid(), page: pageNum, kind: "text", fx, fy, text: "", fontSize: 16, fontFamily: "Helvetica", bold: false, italic: false, align: "left", color: "#000000" };
      setElements(prev => [...prev, el]); setSelId(el.id);
    } else if (tool === "stamp") {
      const el: StampEl = { id: uid(), page: pageNum, kind: "stamp", fx, fy, label: stamp };
      setElements(prev => [...prev, el]); setSelId(el.id);
    } else if (tool === "select") {
      setSelId(null);
    }
  };

  const startDrag = (id: string, e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    const el = elements.find(b => b.id === id); if (!el) return;
    dragRef.current = { id, sx: e.clientX, sy: e.clientY, ofx: el.fx, ofy: el.fy };
    setSelId(id);
  };

  const updEl = (id: string, patch: Partial<PDFEl>) => setElements(prev => prev.map(el => el.id === id ? { ...el, ...patch } as PDFEl : el));
  const delEl = (id: string) => { setElements(p => p.filter(e => e.id !== id)); setSelId(null); };

  /* ── Save ── */
  const handleSave = () => {
    if (!file) return;
    const filled = elements.filter(el => el.kind !== "text" || (el as TextEl).text.trim());
    if (!filled.length) return;
    setAppState("processing"); setErr(null);
    const w = new Worker(new URL("@/workers/pdf.worker.ts", import.meta.url));
    w.onmessage = e => {
      w.terminate();
      if (e.data.status === "success") { setDlUrl(URL.createObjectURL(new Blob([e.data.bytes], { type:"application/pdf" }))); setAppState("done"); }
      else { setErr(e.data.message || "Failed"); setAppState("error"); }
    };
    w.onerror = () => { w.terminate(); setErr("Worker error"); setAppState("error"); };
    const pW = pageW, pH = pageH;
    file.arrayBuffer().then(buf => w.postMessage({ type: "RENDER_PDF", file: buf,
      elements: filled.map(el => ({
        ...el,
        ...(el.kind === "text"  ? { color: hexToRgb(el.color) } : {}),
        ...(el.kind === "highlight" ? { color: hexToRgb(el.color) } : {}),
        ...(el.kind === "rect"  ? { strokeColor: hexToRgb(el.color), fillColor: null } : {}),
        ...(el.kind === "highlight" || el.kind === "rect" || el.kind === "whiteout" ? {
          fw: (el as RectEl).fw * pW / pW, fh: (el as RectEl).fh * pH / pH,  // already fractions
        } : {}),
      })),
    }));
  };

  const reset = () => { setFile(null); setDlUrl(null); setAppState("idle"); setErr(null); setElements([]); setSelId(null); setPageNum(1); setZoom(1); pdfDocRef.current = null; };
  const setFileInput = (f: File | null) => { if (!f || f.type !== "application/pdf") return; pdfDocRef.current = null; setElements([]); setSelId(null); setPageNum(1); setZoom(1); setFile(f); setDlUrl(null); setAppState("idle"); setErr(null); };

  const selEl     = elements.find(e => e.id === selId);
  const pageEls   = elements.filter(e => e.page === pageNum);
  const allFilled = elements.filter(el => el.kind !== "text" || (el as TextEl).text.trim()).length;
  const outName   = file ? `${baseName(file)}_edited.pdf` : "edited.pdf";

  // Shared tool button style
  const tb = (active: boolean, accent?: string) => ({
    display: "flex" as const, alignItems: "center" as const, gap: 5,
    padding: "6px 10px", borderRadius: 7, border: `1.5px solid ${active ? (accent || "#7c3aed") : "rgba(0,0,0,0.08)"}`,
    background: active ? (accent ? `${accent}18` : "#7c3aedc") : "rgba(255,255,255,0.7)",
    color: active ? (accent || "#7c3aed") : "#475569",
    fontSize: 12, fontWeight: 700, cursor: "pointer",
    backdropFilter: "blur(8px)",
  });

  return (
    <main className="tool-page" style={{ maxWidth: "none" }}>
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>Edit PDF</span></div>

      <div className="tool-shell" style={{ maxWidth: "none" }}>
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#f43f5e,#7c3aed)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#f43f5e,#7c3aed)" }}>
            <Edit3 size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>Edit PDF</h1>
            <span className="tool-badge" style={{ background:"rgba(244,63,94,0.1)", color:"#f43f5e" }}>
              <span style={{ width:7, height:7, borderRadius:"50%", background:"#f43f5e", flexShrink:0 }} />
              Browser-only · Zero upload
            </span>
            <p className="tool-desc">Add text, highlights, stamps and shapes. Everything processed in-browser — your file never leaves your device.</p>
          </div>
        </div>

        <div className="tool-body">
          {/* ── Upload ── */}
          {!file && (
            <div role="button" tabIndex={0}
              className={`lum-dropzone py-10 px-5 flex flex-col items-center text-center ${over?"is-over":""}`}
              onClick={() => fileRef.current?.click()}
              onKeyDown={e => e.key==="Enter" && fileRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={e => { e.preventDefault(); setOver(false); setFileInput(e.dataTransfer.files[0]??null); }}>
              <div className="w-14 h-14 rounded-2xl bg-white border border-rose-100 shadow flex items-center justify-center text-rose-500 mb-4">
                <Upload size={24} strokeWidth={2} />
              </div>
              <p className="font-bold text-slate-800">{over ? "Drop PDF now!" : "Drop a PDF or click to browse"}</p>
              <p className="text-sm text-slate-500 mt-1">Add text, highlights, stamps, shapes — all free, all in-browser</p>
              <div style={{ display:"flex", gap:8, marginTop:20 }} onClick={e => e.stopPropagation()}>
                <button type="button" className="lum-btn-primary px-6 py-2.5"
                  onClick={e => { e.stopPropagation(); fileRef.current?.click(); }}>Select File</button>
                <CloudPickButtons onFile={setFileInput} />
              </div>
              <input ref={fileRef} type="file" accept="application/pdf" className="hidden"
                onChange={e => setFileInput(e.target.files?.[0]??null)} onClick={e => e.stopPropagation()} />
            </div>
          )}

          {/* ── Editor ── */}
          {file && appState !== "done" && (
            <>
              {/* File row */}
              <div className="tool-file-list" style={{ marginBottom:0 }}>
                <div className="tool-file-row">
                  <span className="tool-file-badge">PDF</span>
                  <span className="tool-file-name">{file.name}</span>
                  <span className="tool-file-meta">{fmt(file.size)}</span>
                  <button className="tool-file-rm" onClick={reset}><X size={13} /></button>
                </div>
              </div>

              {/* ── Lumina glassmorphic toolbar ── */}
              <div style={{
                display:"flex", alignItems:"center", gap:8, flexWrap:"wrap",
                margin:"10px 0", padding:"10px 14px",
                background:"rgba(255,255,255,0.75)",
                backdropFilter:"blur(20px)",
                border:"1px solid rgba(255,255,255,0.6)",
                borderRadius:14,
                boxShadow:"0 2px 20px rgba(0,0,0,0.07), 0 1px 4px rgba(0,0,0,0.04)",
              }}>
                {/* Tools group */}
                <div style={{ display:"flex", gap:4, alignItems:"center" }}>
                  <button onClick={()=>setTool("select")} style={tb(tool==="select","#334155")} title="Select / Move">
                    <MousePointer size={13}/> Select
                  </button>
                  <button onClick={()=>setTool("text")} style={tb(tool==="text")} title="Add Text">
                    <Type size={13}/> Text
                  </button>
                  <button onClick={()=>setTool("highlight")} style={{ ...tb(tool==="highlight","#d97706"), background: tool==="highlight" ? "#fef3c7" : "rgba(255,255,255,0.7)" }} title="Highlight">
                    <span style={{ fontSize:14 }}>𝐇</span> Highlight
                  </button>
                  <button onClick={()=>setTool("rect")} style={tb(tool==="rect","#1d4ed8")} title="Rectangle">
                    <Square size={13}/> Box
                  </button>
                  <button onClick={()=>setTool("whiteout")} style={tb(tool==="whiteout","#64748b")} title="Cover / Whiteout">
                    <Eraser size={13}/> Cover
                  </button>
                  <button onClick={()=>setTool("stamp")} style={tb(tool==="stamp","#f43f5e")} title="Place Stamp">
                    <span style={{ fontSize:12, fontWeight:900 }}>✓</span> Stamp
                  </button>
                </div>

                {/* Stamp picker — only when stamp tool active */}
                {tool === "stamp" && (
                  <div style={{ display:"flex", gap:4, padding:"2px 8px", borderLeft:"1px solid rgba(0,0,0,0.08)" }}>
                    {(Object.entries(STAMP_CFG) as [StampLabel, typeof STAMP_CFG[StampLabel]][]).map(([k,v]) => (
                      <button key={k} onClick={() => setStamp(k)}
                        style={{ padding:"3px 10px", borderRadius:6, border:`1.5px solid ${v.color}`, fontSize:11, fontWeight:700, cursor:"pointer",
                          background: stamp===k ? v.color : "transparent", color: stamp===k ? "#fff" : v.color }}>
                        {k}
                      </button>
                    ))}
                  </div>
                )}

                {/* Highlight color picker */}
                {tool === "highlight" && (
                  <div style={{ display:"flex", gap:5, padding:"2px 8px", borderLeft:"1px solid rgba(0,0,0,0.08)", alignItems:"center" }}>
                    <span style={{ fontSize:11, color:"#64748b" }}>Color:</span>
                    {HL_COLORS.map(c => (
                      <button key={c} onClick={() => setHlColor(c)}
                        style={{ width:20, height:20, borderRadius:4, background:c, border:`2px solid ${hlColor===c?"#7c3aed":"rgba(0,0,0,0.1)"}`, cursor:"pointer", padding:0 }} />
                    ))}
                  </div>
                )}

                {/* Spacer */}
                <div style={{ flex:1 }} />

                {/* Info */}
                {elements.length > 0 && (
                  <span style={{ fontSize:11, color:"#94a3b8" }}>{elements.length} element{elements.length>1?"s":""}</span>
                )}
              </div>

              {/* ── Workspace ── */}
              <div style={{ display:"flex", gap:12, alignItems:"flex-start" }}>

                {/* Canvas column */}
                <div style={{ flex:1, minWidth:0 }}>
                  {/* Hint */}
                  {tool !== "select" && appState === "ready" && (
                    <div style={{ display:"flex", alignItems:"center", gap:7, padding:"6px 12px", marginBottom:8, background:"rgba(124,58,237,0.06)", border:"1px solid rgba(124,58,237,0.15)", borderRadius:8, fontSize:12, color:"#7c3aed" }}>
                      {tool==="text" && <><Type size={12}/> Click anywhere on the PDF to add a text box</>}
                      {(tool==="highlight"||tool==="rect"||tool==="whiteout") && <><Square size={12}/> Click and drag on the PDF to draw a {tool==="highlight"?"highlight":tool==="whiteout"?"cover":"rectangle"}</>}
                      {tool==="stamp" && <><span style={{fontWeight:900}}>✓</span> Click anywhere to place the <strong>{stamp}</strong> stamp</>}
                    </div>
                  )}

                  {/* Scroll container — gray page-like background, canvas centered */}
                  <div ref={scrollRef} style={{
                    overflow:"auto", borderRadius:10, border:"1.5px solid #e2e8f0",
                    boxShadow:"0 4px 24px rgba(0,0,0,0.1)", background:"#cbd5e1",
                    display:"flex", flexDirection:"column", alignItems:"center",
                    padding:"16px", minHeight:400,
                  }}>
                    {appState === "loading" && (
                      <div style={{ flex:1, display:"flex", alignItems:"center", justifyContent:"center", gap:10, minHeight:360 }}>
                        <div className="tool-spinner" style={{ width:24, height:24, borderTopColor:"#7c3aed" }} />
                        <span style={{ color:"#64748b", fontSize:13 }}>Rendering page…</span>
                      </div>
                    )}

                    {/* Inner: position:relative to anchor overlays; shadow gives page feel */}
                    <div ref={innerRef}
                      onClick={handleInnerClick}
                      onMouseDown={handleInnerMouseDown}
                      style={{
                        position:"relative", display:"inline-block", lineHeight:0,
                        boxShadow:"0 2px 24px rgba(0,0,0,0.25)",
                        borderRadius:2,
                        cursor: tool==="text"||tool==="stamp" ? "crosshair"
                              : ["highlight","rect","whiteout"].includes(tool) ? "cell"
                              : "default",
                      }}>
                      <canvas ref={canvasRef} style={{ display:"block" }} />

                      {/* Draw preview rect */}
                      {drawBounds && drawBounds.fw > 0 && drawBounds.fh > 0 && (
                        <div style={{
                          position:"absolute",
                          left:`${drawBounds.fx*100}%`, top:`${drawBounds.fy*100}%`,
                          width:`${drawBounds.fw*100}%`, height:`${drawBounds.fh*100}%`,
                          border: tool==="whiteout" ? "2px dashed #94a3b8" : tool==="rect" ? "2px dashed #1d4ed8" : `2px dashed ${hlColor}`,
                          background: tool==="whiteout" ? "rgba(255,255,255,0.6)" : tool==="rect" ? "rgba(29,78,216,0.05)" : `${hlColor}55`,
                          pointerEvents:"none", zIndex:50,
                        }} />
                      )}

                      {/* Element overlays */}
                      {pageEls.map(el => {
                        const isSel = selId === el.id;
                        const selBorder = "2px solid #7c3aed";
                        const defBorder = "1.5px dashed rgba(0,0,0,0.25)";

                        /* ── Text ── */
                        if (el.kind === "text") {
                          const te = el as TextEl;
                          const fontCss = FONTS.find(f=>f.value===te.fontFamily)?.css??"sans-serif";
                          return (
                            <div key={el.id} style={{ position:"absolute", left:`${el.fx*100}%`, top:`${el.fy*100}%`, zIndex:isSel?20:10, minWidth:80 }}
                              onClick={e => { e.stopPropagation(); setSelId(el.id); setTool("select"); }}>
                              {/* Floating handle — appears above */}
                              <div onMouseDown={e => startDrag(el.id, e)}
                                onClick={e => e.stopPropagation()}
                                className="el-handle"
                                style={{ display:"flex", alignItems:"center", gap:4, position:"absolute", top:-20, left:0, zIndex:30,
                                  background: isSel?"rgba(124,58,237,0.92)":"rgba(71,85,105,0.75)",
                                  borderRadius:5, padding:"2px 8px", cursor:"move", userSelect:"none",
                                  opacity: isSel ? 1 : 0, transition:"opacity 0.12s", pointerEvents: isSel?"auto":"none" }}>
                                <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:2 }}>
                                  {[...Array(6)].map((_,i) => <div key={i} style={{ width:2.5, height:2.5, borderRadius:"50%", background:"rgba(255,255,255,0.8)" }} />)}
                                </div>
                                <span style={{ fontSize:9, color:"rgba(255,255,255,0.85)", fontWeight:700 }}>drag</span>
                                <button onClick={e => { e.stopPropagation(); delEl(el.id); }}
                                  style={{ background:"none", border:"none", cursor:"pointer", color:"rgba(255,255,255,0.8)", display:"flex", padding:0, marginLeft:2 }}>
                                  <X size={10}/>
                                </button>
                              </div>
                              <textarea
                                className="pdf-textbox"
                                value={te.text}
                                onChange={e => updEl(el.id, { text: e.target.value } as Partial<TextEl>)}
                                onClick={e => { e.stopPropagation(); setSelId(el.id); setTool("select"); }}
                                onMouseDown={e => { e.stopPropagation(); setSelId(el.id); }}
                                placeholder="Type here…"
                                style={{
                                  display:"block", minWidth:60, minHeight:22,
                                  padding:"1px 4px",
                                  border: isSel ? selBorder : defBorder,
                                  borderRadius:3,
                                  fontSize: Math.round(te.fontSize * canvasScale),
                                  fontFamily: fontCss,
                                  fontWeight: te.bold ? "bold" : "normal",
                                  fontStyle: te.italic ? "italic" : "normal",
                                  textAlign: te.align,
                                  color: te.color,
                                  cursor:"text", resize:"both", lineHeight:1.3,
                                }} />
                            </div>
                          );
                        }

                        /* ── Rect / Highlight / Whiteout ── */
                        if (el.kind === "highlight" || el.kind === "rect" || el.kind === "whiteout") {
                          const re = el as RectEl;
                          const bg = el.kind==="whiteout" ? "#ffffff"
                                   : el.kind==="highlight" ? re.color
                                   : "transparent";
                          return (
                            <div key={el.id}
                              onClick={e => { e.stopPropagation(); setSelId(el.id); setTool("select"); }}
                              onMouseDown={e => { e.stopPropagation(); startDrag(el.id, e); }}
                              style={{
                                position:"absolute",
                                left:`${el.fx*100}%`, top:`${el.fy*100}%`,
                                width:`${re.fw*100}%`, height:`${re.fh*100}%`,
                                background: bg,
                                opacity: el.kind==="highlight" ? re.opacity : el.kind==="whiteout" ? 1 : re.opacity,
                                border: isSel ? selBorder
                                      : el.kind==="rect" ? `${re.strokeWidth}px solid ${re.color}`
                                      : "none",
                                outline: isSel && el.kind!=="rect" ? "2px solid #7c3aed" : "none",
                                cursor:"move", zIndex: isSel?20:10,
                                boxSizing:"border-box",
                              }}>
                              {isSel && (
                                <button onClick={e => { e.stopPropagation(); delEl(el.id); }}
                                  style={{ position:"absolute", top:-10, right:-10, width:20, height:20, borderRadius:"50%", background:"#ef4444", border:"none", color:"#fff", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", zIndex:30 }}>
                                  <X size={10}/>
                                </button>
                              )}
                            </div>
                          );
                        }

                        /* ── Stamp ── */
                        if (el.kind === "stamp") {
                          const se = el as StampEl;
                          const cfg = STAMP_CFG[se.label];
                          return (
                            <div key={el.id}
                              onClick={e => { e.stopPropagation(); setSelId(el.id); setTool("select"); }}
                              onMouseDown={e => startDrag(el.id, e)}
                              style={{
                                position:"absolute", left:`${el.fx*100}%`, top:`${el.fy*100}%`,
                                zIndex: isSel?20:10,
                                padding:"3px 10px",
                                border:`2.5px solid ${cfg.color}`,
                                borderRadius:4,
                                color: cfg.color,
                                fontFamily:"Georgia, serif", fontSize:16, fontWeight:700,
                                whiteSpace:"nowrap", cursor:"move", userSelect:"none",
                                outline: isSel ? `2px solid #7c3aed` : "none",
                                outlineOffset:2,
                                background: `${cfg.color}10`,
                              }}>
                              {cfg.display}
                              {isSel && (
                                <button onClick={e => { e.stopPropagation(); delEl(el.id); }}
                                  style={{ position:"absolute", top:-10, right:-10, width:20, height:20, borderRadius:"50%", background:"#ef4444", border:"none", color:"#fff", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" }}>
                                  <X size={10}/>
                                </button>
                              )}
                            </div>
                          );
                        }

                        return null;
                      })}
                    </div>
                  </div>

                  {/* ── Bottom floating pill ── */}
                  <div style={{ display:"flex", justifyContent:"center", marginTop:12 }}>
                    <div style={{
                      display:"inline-flex", alignItems:"center", gap:6,
                      padding:"7px 16px",
                      background:"rgba(15,23,42,0.88)",
                      backdropFilter:"blur(14px)",
                      borderRadius:50, boxShadow:"0 4px 20px rgba(0,0,0,0.2)",
                    }}>
                      {/* Page nav */}
                      <button onClick={() => { setPageNum(p=>Math.max(1,p-1)); setSelId(null); }} disabled={pageNum<=1}
                        style={{ background:"none", border:"none", color: pageNum>1?"#fff":"rgba(255,255,255,0.3)", cursor:pageNum>1?"pointer":"default", display:"flex", padding:"2px 6px" }}>
                        <ChevronLeft size={15}/>
                      </button>
                      <span style={{ fontSize:12, color:"rgba(255,255,255,0.8)", whiteSpace:"nowrap", padding:"0 2px" }}>
                        Page {pageNum} / {totalPages}
                      </span>
                      <button onClick={() => { setPageNum(p=>Math.min(totalPages,p+1)); setSelId(null); }} disabled={pageNum>=totalPages}
                        style={{ background:"none", border:"none", color: pageNum<totalPages?"#fff":"rgba(255,255,255,0.3)", cursor:pageNum<totalPages?"pointer":"default", display:"flex", padding:"2px 6px" }}>
                        <ChevronRight size={15}/>
                      </button>

                      {/* Divider */}
                      <div style={{ width:1, height:16, background:"rgba(255,255,255,0.15)", margin:"0 4px" }} />

                      {/* Zoom */}
                      <button onClick={() => setZoom(z => Math.max(0.4, +(z-0.25).toFixed(2)))} disabled={zoom<=0.4}
                        style={{ background:"none", border:"none", color:zoom>0.4?"#fff":"rgba(255,255,255,0.3)", cursor:"pointer", display:"flex", padding:"2px 6px" }}>
                        <ZoomOut size={14}/>
                      </button>
                      <button onClick={() => setZoom(1.0)}
                        style={{ padding:"3px 10px", borderRadius:6, background:"rgba(255,255,255,0.1)", border:"none", color:"rgba(255,255,255,0.8)", fontSize:12, cursor:"pointer", whiteSpace:"nowrap" }}>
                        {Math.round(canvasScale * 100)}%
                      </button>
                      <button onClick={() => setZoom(z => Math.min(3.0, +(z+0.25).toFixed(2)))} disabled={zoom>=3.0}
                        style={{ background:"none", border:"none", color:zoom<3.0?"#fff":"rgba(255,255,255,0.3)", cursor:"pointer", display:"flex", padding:"2px 6px" }}>
                        <ZoomIn size={14}/>
                      </button>
                    </div>
                  </div>
                </div>

                {/* ── Right panel ── */}
                <div style={{ width:230, flexShrink:0 }}>
                  <div style={{ background:"#fff", border:"1px solid #e2e8f0", borderRadius:14, overflow:"hidden", boxShadow:"0 2px 16px rgba(0,0,0,0.07)", position:"sticky", top:20 }}>
                    {/* Panel header */}
                    <div style={{ padding:"11px 15px", background:"#f8fafc", borderBottom:"1px solid #e2e8f0" }}>
                      <span style={{ fontSize:11, fontWeight:800, color:"#475569", letterSpacing:"0.07em", textTransform:"uppercase" }}>
                        {selEl ? (selEl.kind==="text"?"Text Styles":selEl.kind==="stamp"?"Stamp":"Shape") : "Elements"}
                      </span>
                    </div>

                    <div style={{ padding:"13px 15px", display:"flex", flexDirection:"column", gap:12 }}>

                      {/* ── Text styles ── */}
                      {selEl?.kind === "text" && (() => { const te = selEl as TextEl; return (<>
                        <div>
                          <label style={{ display:"block", fontSize:11, fontWeight:700, color:"#64748b", marginBottom:4 }}>Font</label>
                          <select value={te.fontFamily} onChange={e => updEl(te.id, { fontFamily: e.target.value as FontFamily } as Partial<TextEl>)}
                            style={{ width:"100%", padding:"6px 8px", borderRadius:7, border:"1px solid #e2e8f0", fontSize:12, outline:"none", cursor:"pointer" }}>
                            {FONTS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                          </select>
                        </div>
                        <div>
                          <label style={{ display:"block", fontSize:11, fontWeight:700, color:"#64748b", marginBottom:4 }}>Size</label>
                          <div style={{ display:"flex", gap:5 }}>
                            <button onClick={() => updEl(te.id,{fontSize:Math.max(6,te.fontSize-2)}as Partial<TextEl>)}
                              style={{ width:30, height:30, display:"flex", alignItems:"center", justifyContent:"center", borderRadius:6, border:"1px solid #e2e8f0", background:"#f8fafc", cursor:"pointer" }}>
                              <Minus size={12} color="#475569"/>
                            </button>
                            <input type="number" min={6} max={120} value={te.fontSize}
                              onChange={e => updEl(te.id,{fontSize:Number(e.target.value)}as Partial<TextEl>)}
                              style={{ flex:1, padding:"4px 6px", borderRadius:6, border:"1px solid #e2e8f0", fontSize:12, textAlign:"center", outline:"none" }}/>
                            <button onClick={() => updEl(te.id,{fontSize:Math.min(120,te.fontSize+2)}as Partial<TextEl>)}
                              style={{ width:30, height:30, display:"flex", alignItems:"center", justifyContent:"center", borderRadius:6, border:"1px solid #e2e8f0", background:"#f8fafc", cursor:"pointer" }}>
                              <Plus size={12} color="#475569"/>
                            </button>
                          </div>
                        </div>
                        <div>
                          <label style={{ display:"block", fontSize:11, fontWeight:700, color:"#64748b", marginBottom:5 }}>Style</label>
                          <div style={{ display:"flex", gap:5 }}>
                            {([["B","bold","bold"as const],["I","italic","italic"as const]] as [string,string,"bold"|"italic"][]).map(([lbl,prop,style]) => {
                              const on = te[prop as "bold"|"italic"];
                              return <button key={prop} onClick={() => updEl(te.id,{[prop]:!on}as Partial<TextEl>)}
                                style={{ flex:1, padding:"6px", borderRadius:7, border:"1.5px solid", cursor:"pointer", fontSize:14,
                                  ...(style==="bold"?{fontWeight:"bold"}:{fontStyle:"italic"}),
                                  background:on?"#7c3aed":"#fff", color:on?"#fff":"#475569", borderColor:on?"#7c3aed":"#e2e8f0" }}>
                                {lbl}
                              </button>;
                            })}
                            {(["left","center","right"] as const).map(a => (
                              <button key={a} onClick={() => updEl(te.id,{align:a}as Partial<TextEl>)}
                                style={{ flex:1, padding:"6px", borderRadius:7, border:"1.5px solid", cursor:"pointer",
                                  background:te.align===a?"#7c3aed":"#fff", color:te.align===a?"#fff":"#475569", borderColor:te.align===a?"#7c3aed":"#e2e8f0", display:"flex", alignItems:"center", justifyContent:"center" }}>
                                {a==="left"?<AlignLeft size={12}/>:a==="center"?<AlignCenter size={12}/>:<AlignRight size={12}/>}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <label style={{ display:"block", fontSize:11, fontWeight:700, color:"#64748b", marginBottom:5 }}>Color</label>
                          <div style={{ display:"flex", gap:5, flexWrap:"wrap" }}>
                            {TEXT_COLORS.map(c => (
                              <button key={c} onClick={() => updEl(te.id,{color:c}as Partial<TextEl>)}
                                style={{ width:24, height:24, borderRadius:5, background:c, border:`2.5px solid ${te.color===c?"#7c3aed":"rgba(0,0,0,0.1)"}`, cursor:"pointer", padding:0 }}/>
                            ))}
                            <input type="color" value={te.color} onChange={e => updEl(te.id,{color:e.target.value}as Partial<TextEl>)}
                              style={{ width:24, height:24, borderRadius:5, border:"1px solid #e2e8f0", cursor:"pointer", padding:1 }}/>
                          </div>
                        </div>
                      </>); })()}

                      {/* ── Shape styles ── */}
                      {(selEl?.kind==="highlight"||selEl?.kind==="rect"||selEl?.kind==="whiteout") && (() => { const re = selEl as RectEl; return (<>
                        {re.kind !== "whiteout" && (
                          <div>
                            <label style={{ display:"block", fontSize:11, fontWeight:700, color:"#64748b", marginBottom:5 }}>Color</label>
                            <div style={{ display:"flex", gap:5, flexWrap:"wrap" }}>
                              {HL_COLORS.map(c => (
                                <button key={c} onClick={() => updEl(re.id,{color:c}as Partial<RectEl>)}
                                  style={{ width:24, height:24, borderRadius:5, background:c, border:`2.5px solid ${re.color===c?"#7c3aed":"rgba(0,0,0,0.1)"}`, cursor:"pointer", padding:0 }}/>
                              ))}
                              <input type="color" value={re.color} onChange={e => updEl(re.id,{color:e.target.value}as Partial<RectEl>)}
                                style={{ width:24, height:24, borderRadius:5, border:"1px solid #e2e8f0", cursor:"pointer", padding:1 }}/>
                            </div>
                          </div>
                        )}
                        <div>
                          <label style={{ display:"block", fontSize:11, fontWeight:700, color:"#64748b", marginBottom:4 }}>Opacity: {Math.round((re.opacity)*100)}%</label>
                          <input type="range" min={0.1} max={1} step={0.05} value={re.opacity}
                            onChange={e => updEl(re.id,{opacity:parseFloat(e.target.value)}as Partial<RectEl>)}
                            style={{ width:"100%" }}/>
                        </div>
                        <div style={{ fontSize:11, color:"#94a3b8" }}>
                          {re.kind==="whiteout" ? "White cover block — hides content below." : re.kind==="highlight" ? "Transparent highlight overlay." : "Rectangle border box."}
                        </div>
                      </>); })()}

                      {/* ── Stamp ── */}
                      {selEl?.kind === "stamp" && (() => { const se = selEl as StampEl; return (
                        <div style={{ textAlign:"center" }}>
                          <div style={{ display:"inline-block", padding:"5px 14px", border:`2.5px solid ${STAMP_CFG[se.label].color}`, borderRadius:5, color:STAMP_CFG[se.label].color, fontFamily:"Georgia,serif", fontWeight:700, fontSize:16, marginBottom:10 }}>
                            {STAMP_CFG[se.label].display}
                          </div>
                          <p style={{ fontSize:11, color:"#94a3b8" }}>Drag to reposition. Change stamp in toolbar.</p>
                        </div>
                      ); })()}

                      {/* ── Layers list (nothing selected) ── */}
                      {!selEl && (
                        <div>
                          <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:8 }}>
                            <Layers size={13} color="#7c3aed"/>
                            <span style={{ fontSize:11, fontWeight:700, color:"#7c3aed" }}>Page {pageNum} Elements</span>
                          </div>
                          {pageEls.length === 0 && (
                            <p style={{ fontSize:12, color:"#94a3b8", textAlign:"center", padding:"16px 0" }}>
                              No elements on this page yet.{" "}<br/>Use the toolbar above to add content.
                            </p>
                          )}
                          <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
                            {pageEls.map(el => (
                              <div key={el.id}
                                onClick={() => { setSelId(el.id); setTool("select"); }}
                                style={{ display:"flex", alignItems:"center", gap:8, padding:"6px 10px", borderRadius:7, border:"1px solid #e2e8f0", background:"#f8fafc", cursor:"pointer" }}>
                                <span style={{ fontSize:14 }}>
                                  {el.kind==="text"?"T":el.kind==="stamp"?"✓":el.kind==="highlight"?"H":el.kind==="whiteout"?"□":"□"}
                                </span>
                                <span style={{ flex:1, fontSize:12, color:"#334155", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                                  {el.kind==="text" ? ((el as TextEl).text||"Empty text box")
                                   : el.kind==="stamp" ? (el as StampEl).label
                                   : el.kind==="highlight" ? "Highlight"
                                   : el.kind==="whiteout" ? "Cover block"
                                   : "Rectangle"}
                                </span>
                                <button onClick={e => { e.stopPropagation(); delEl(el.id); }}
                                  style={{ background:"none", border:"none", cursor:"pointer", color:"#f43f5e", display:"flex", padding:2 }}>
                                  <Trash2 size={11}/>
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Delete selected */}
                      {selEl && (
                        <button onClick={() => delEl(selEl.id)}
                          style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:6, width:"100%", padding:"7px", borderRadius:8, border:"1.5px solid #fecaca", background:"#fff5f5", cursor:"pointer", color:"#ef4444", fontSize:12, fontWeight:700 }}>
                          <Trash2 size={12}/> Remove element
                        </button>
                      )}
                    </div>

                    {/* Save button pinned at bottom of panel */}
                    <div style={{ padding:"12px 15px", borderTop:"1px solid #e2e8f0" }}>
                      <button onClick={handleSave} disabled={allFilled===0||appState==="processing"}
                        style={{
                          display:"flex", alignItems:"center", justifyContent:"center", gap:8,
                          width:"100%", padding:"10px", borderRadius:9, border:"none",
                          cursor: allFilled>0?"pointer":"not-allowed",
                          background: allFilled>0?"linear-gradient(135deg,#f43f5e,#7c3aed)":"#e2e8f0",
                          color: allFilled>0?"#fff":"#94a3b8",
                          fontSize:13, fontWeight:800,
                          boxShadow: allFilled>0?"0 3px 14px rgba(124,58,237,0.3)":"none",
                        }}>
                        <Download size={15}/>
                        {allFilled>0 ? `Save & Download PDF` : "Add content first"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {appState==="processing" && (
            <div className="tool-progress" style={{ marginTop:16 }}>
              <div className="tool-progress-label"><span>Saving PDF…</span></div>
              <div className="tool-progress-track"><div className="tool-progress-fill indeterminate"/></div>
            </div>
          )}
          {appState==="error" && err && <div className="tool-err"><AlertCircle size={16}/>{err}</div>}
          {appState==="done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>PDF saved — {allFilled} element{allFilled>1?"s":""}</span></div>
              <div className="tool-result-body"><div className="tool-result-btns">
                <a href={dlUrl} download={outName} className="tool-dl-btn"><Download size={15}/> Download {outName}</a>
                <button className="tool-ghost-btn" onClick={reset}>Edit another</button>
              </div></div>
            </div>
          )}
          {!file && <button className="tool-cta" disabled style={{ background:"linear-gradient(135deg,#f43f5e,#7c3aed)" }}>Select a PDF first</button>}
          <p className="tool-priv" style={{ marginTop:20 }}>🔒 Processed in-browser. No upload. No data retention.</p>
        </div>
      </div>

      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[
            { n:"1", c:"#f43f5e", t:"Upload PDF",        d:"Drop any PDF — it stays entirely in your browser. Never uploaded." },
            { n:"2", c:"#7c3aed", t:"Add & Edit",        d:"Click to add text, drag to draw highlights or boxes, click to stamp. Style with the right panel." },
            { n:"3", c:"#2563eb", t:"Save & Download",   d:"Hit Save & Download to bake all edits into the PDF and download instantly." },
          ].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background:s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
