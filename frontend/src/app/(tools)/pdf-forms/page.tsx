"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Upload, X, Download, AlertCircle, ClipboardList,
  MousePointer, Type, CheckSquare, ChevronDown, PenLine,
  Tag, AlignLeft, Trash2, ChevronLeft, ChevronRight,
  Undo2, Redo2, FlipVertical,
} from "lucide-react";
import CloudPickButtons from "@/components/CloudPickButtons";

// pdfjs-dist is loaded lazily on first use so the page compiles instantly
let _pdfjsCache: typeof import("pdfjs-dist") | null = null;
async function getPdfjs() {
  if (!_pdfjsCache) {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    _pdfjsCache = pdfjs;
  }
  return _pdfjsCache;
}

// ─── types ──────────────────────────────────────────────────────────────────

type FieldKind = "text" | "textarea" | "checkbox" | "dropdown" | "radio" | "signature" | "label";
type Mode = "fill" | "edit";
type AppState = "upload" | "ready" | "saving" | "done" | "error";

interface FormField {
  id: string;
  kind: FieldKind;
  page: number;
  fx: number; fy: number; fw: number; fh: number;
  name: string;
  value: string;
  checked: boolean;
  options: string[];
  multiline: boolean;
  readonly: boolean;
  required: boolean;
  fontSize: number;
  groupName: string;
  isExisting: boolean;
}

function uid() { return Math.random().toString(36).slice(2, 10); }
function fmt(b: number) { return b < 1_048_576 ? `${(b/1024).toFixed(0)} KB` : `${(b/1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

const KIND_LABEL: Record<FieldKind, string> = {
  text: "Text Field", textarea: "Text Area", checkbox: "Checkbox",
  dropdown: "Dropdown", radio: "Radio", signature: "Signature", label: "Label",
};

const TOOL_COLOR = "#4f46e5";
const ACCENT = "linear-gradient(135deg,#4f46e5,#6366f1)";

// ─── toolbar button style helper ────────────────────────────────────────────
function tb(active: boolean, accent = TOOL_COLOR): React.CSSProperties {
  return {
    display: "flex", alignItems: "center", gap: 5,
    padding: "5px 10px", borderRadius: 7, border: "none",
    fontSize: 12, fontWeight: 600, cursor: "pointer",
    background: active ? `${accent}18` : "rgba(255,255,255,0.7)",
    color: active ? accent : "#475569",
    boxShadow: active ? `0 0 0 1.5px ${accent}55` : "none",
    transition: "all 0.15s",
  };
}

// ─── component ───────────────────────────────────────────────────────────────

export default function PdfFormsPage() {
  const [file, setFile]           = useState<File | null>(null);
  const [over, setOver]           = useState(false);
  const [appState, setAppState]   = useState<AppState>("upload");
  const [mode, setMode]           = useState<Mode>("fill");
  const [err, setErr]             = useState<string | null>(null);
  const [dlUrl, setDlUrl]         = useState<string | null>(null);
  const [flatten, setFlatten]     = useState(false);

  // canvas / rendering
  const [pageNum, setPageNum]     = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [canvasScale, setCanvasScale] = useState(1);
  const [rendering, setRendering] = useState(false);

  // form fields
  const [fields, setFields]       = useState<FormField[]>([]);
  const [selId, setSelId]         = useState<string | null>(null);
  const [history, setHistory]     = useState<FormField[][]>([]);
  const [future, setFuture]       = useState<FormField[][]>([]);

  // edit-mode drag
  const [addKind, setAddKind]     = useState<FieldKind>("text");
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [drawPreview, setDrawPreview] = useState<{ fx: number; fy: number; fw: number; fh: number } | null>(null);
  const dragRef = useRef<{ id: string; ox: number; oy: number; ifx: number; ify: number } | null>(null);

  // sidebar
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [thumbnails, setThumbnails]   = useState<string[]>([]);

  const fileRef   = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const innerRef  = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pdfDocRef = useRef<import("pdfjs-dist").PDFDocumentProxy | null>(null);

  // ── load PDF ──────────────────────────────────────────────────────────────
  const setFileInput = useCallback(async (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f);
    setErr(null);
    setDlUrl(null);
    setFields([]);
    setSelId(null);
    setHistory([]);
    setFuture([]);
    setPageNum(1);
    setAppState("ready");
    setRendering(true);

    try {
      const buf = await f.arrayBuffer();
      const { getDocument } = await getPdfjs();
      const pdf = await getDocument({ data: buf }).promise;
      pdfDocRef.current = pdf;
      setPageCount(pdf.numPages);

      // Detect existing AcroForm fields via annotations
      const detectedFields: FormField[] = [];
      for (let pg = 1; pg <= pdf.numPages; pg++) {
        const page = await pdf.getPage(pg);
        const viewport = page.getViewport({ scale: 1 });
        const anns = (await page.getAnnotations()) as Record<string, unknown>[];
        for (const ann of anns) {
          if (ann.subtype !== "Widget") continue;
          const [x1, y1, x2, y2] = ann.rect as number[];
          const fw = (x2 - x1) / viewport.width;
          const fh = (y2 - y1) / viewport.height;
          const fy = 1 - y2 / viewport.height;
          const fx = x1 / viewport.width;
          let kind: FieldKind = "text";
          if (ann.checkBox) kind = "checkbox";
          else if (ann.radioButton) kind = "radio";
          else if (ann.fieldType === "Ch") kind = "dropdown";
          else if (ann.multiLine) kind = "textarea";
          const annName   = typeof ann.fieldName  === "string" ? ann.fieldName  : `field_${detectedFields.length + 1}`;
          const annValue  = typeof ann.fieldValue === "string" ? ann.fieldValue : "";
          const annOpts   = Array.isArray(ann.options)
            ? (ann.options as { displayValue: string }[]).map(o => o.displayValue)
            : [];
          detectedFields.push({
            id: uid(), kind, page: pg,
            fx, fy, fw: Math.max(fw, 0.02), fh: Math.max(fh, 0.02),
            name: annName,
            value: annValue,
            checked: !!ann.checkBox && (annValue === "Yes" || annValue === "On"),
            options: annOpts,
            multiline: !!ann.multiLine,
            readonly: !!ann.readOnly,
            required: !!ann.required,
            fontSize: 11,
            groupName: "",
            isExisting: true,
          });
        }
      }
      setFields(detectedFields);

      // Generate thumbnails
      const thumbs: string[] = [];
      for (let pg = 1; pg <= Math.min(pdf.numPages, 20); pg++) {
        const page = await pdf.getPage(pg);
        const vp = page.getViewport({ scale: 0.2 });
        const c = document.createElement("canvas");
        c.width = vp.width; c.height = vp.height;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (page.render as any)({ canvasContext: c.getContext("2d")!, viewport: vp, canvas: c }).promise;
        thumbs.push(c.toDataURL());
      }
      setThumbnails(thumbs);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load PDF");
      setAppState("error");
    } finally {
      setRendering(false);
    }
  }, []);

  // ── render page ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (!pdfDocRef.current || appState === "upload") return;
    let cancelled = false;
    setRendering(true);
    (async () => {
      try {
        const pdf = pdfDocRef.current!;
        const page = await pdf.getPage(pageNum);
        const baseVp = page.getViewport({ scale: 1 });
        const colW = (scrollRef.current?.offsetWidth ?? window.innerWidth - 320) - 48;
        const sc = Math.max(0.4, colW / baseVp.width);
        const vp = page.getViewport({ scale: sc });
        if (cancelled || !canvasRef.current) return;
        const canvas = canvasRef.current;
        canvas.width = vp.width;
        canvas.height = vp.height;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (page.render as any)({ canvasContext: canvas.getContext("2d")!, viewport: vp, canvas }).promise;
        if (!cancelled) setCanvasScale(sc);
      } catch { /* ignore */ }
      if (!cancelled) setRendering(false);
    })();
    return () => { cancelled = true; };
  }, [pageNum, appState]);

  // ── field helpers ────────────────────────────────────────────────────────
  const pushHistory = useCallback((prev: FormField[]) => {
    setHistory(h => [...h.slice(-29), prev]);
    setFuture([]);
  }, []);

  const updateField = useCallback((id: string, patch: Partial<FormField>) => {
    setFields(fs => {
      pushHistory(fs);
      return fs.map(f => f.id === id ? { ...f, ...patch } : f);
    });
  }, [pushHistory]);

  const deleteField = useCallback((id: string) => {
    setFields(fs => { pushHistory(fs); return fs.filter(f => f.id !== id); });
    setSelId(null);
  }, [pushHistory]);

  const undo = () => {
    if (!history.length) return;
    setFuture(fu => [fields, ...fu]);
    const prev = history[history.length - 1];
    setHistory(h => h.slice(0, -1));
    setFields(prev);
  };

  const redo = () => {
    if (!future.length) return;
    setHistory(h => [...h, fields]);
    const next = future[0];
    setFuture(fu => fu.slice(1));
    setFields(next);
  };

  // ── drag to place (edit mode) ────────────────────────────────────────────
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (mode !== "edit" || !innerRef.current || dragRef.current) return;
    const rect = innerRef.current.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    setDrawStart({ x: rx, y: ry });
    setDrawPreview({ fx: rx, fy: ry, fw: 0, fh: 0 });
    e.preventDefault();
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragRef.current && innerRef.current) {
      const rect = innerRef.current.getBoundingClientRect();
      const rx = (e.clientX - rect.left) / rect.width;
      const ry = (e.clientY - rect.top) / rect.height;
      const { id, ox, oy, ifx, ify } = dragRef.current;
      updateField(id, {
        fx: Math.max(0, Math.min(0.98, ifx + rx - ox)),
        fy: Math.max(0, Math.min(0.98, ify + ry - oy)),
      });
      return;
    }
    if (!drawStart || !innerRef.current) return;
    const rect = innerRef.current.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    setDrawPreview({
      fx: Math.min(drawStart.x, rx),
      fy: Math.min(drawStart.y, ry),
      fw: Math.abs(rx - drawStart.x),
      fh: Math.abs(ry - drawStart.y),
    });
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragRef.current) { dragRef.current = null; return; }
    if (!drawStart || !drawPreview) return;
    if (drawPreview.fw > 0.01 && drawPreview.fh > 0.005) {
      const newField: FormField = {
        id: uid(), kind: addKind, page: pageNum,
        fx: drawPreview.fx, fy: drawPreview.fy,
        fw: drawPreview.fw, fh: drawPreview.fh,
        name: `${addKind}_${uid().slice(0,4)}`,
        value: "", checked: false, options: [],
        multiline: addKind === "textarea",
        readonly: false, required: false,
        fontSize: 11, groupName: "",
        isExisting: false,
      };
      setFields(fs => { pushHistory(fs); return [...fs, newField]; });
      setSelId(newField.id);
    }
    setDrawStart(null);
    setDrawPreview(null);
    e.stopPropagation();
  };

  const startDrag = (id: string, e: React.MouseEvent) => {
    if (!innerRef.current) return;
    const rect = innerRef.current.getBoundingClientRect();
    const field = fields.find(f => f.id === id)!;
    dragRef.current = {
      id,
      ox: (e.clientX - rect.left) / rect.width,
      oy: (e.clientY - rect.top) / rect.height,
      ifx: field.fx, ify: field.fy,
    };
    e.preventDefault();
    e.stopPropagation();
  };

  // ── save / download ───────────────────────────────────────────────────────
  const handleSave = () => {
    if (!file) return;
    setAppState("saving");
    setErr(null);
    const w = new Worker(new URL("@/workers/pdf.worker.ts", import.meta.url));
    w.onmessage = e => {
      w.terminate();
      if (e.data.status === "success") {
        const url = URL.createObjectURL(new Blob([e.data.bytes], { type: "application/pdf" }));
        setDlUrl(url);
        setAppState("done");
      } else {
        setErr(e.data.message || "Failed to save form");
        setAppState("error");
      }
    };
    w.onerror = () => { w.terminate(); setErr("Worker error"); setAppState("error"); };
    file.arrayBuffer().then(buf => {
      if (mode === "fill") {
        // Fill existing AcroForm fields
        const fieldValues: Record<string, string> = {};
        for (const f of fields) {
          if (f.isExisting) {
            if (f.kind === "checkbox") fieldValues[f.name] = f.checked ? "checked" : "false";
            else fieldValues[f.name] = f.value;
          }
        }
        w.postMessage({ type: "FILL_FORMS", file: buf, fieldValues, flatten });
      } else {
        // Create form from new fields
        const newFields = fields.filter(f => !f.isExisting);
        w.postMessage({ type: "SAVE_PDF_FORM", file: buf, fields: newFields, flatten });
      }
    });
  };

  const reset = () => {
    setFile(null); setAppState("upload"); setErr(null); setDlUrl(null);
    setFields([]); setSelId(null); setPageNum(1); setPageCount(0);
    setThumbnails([]); setHistory([]); setFuture([]);
    pdfDocRef.current = null;
  };

  // ── derived ───────────────────────────────────────────────────────────────
  const pageFields = fields.filter(f => f.page === pageNum);
  const selField   = fields.find(f => f.id === selId) ?? null;
  const outputName = file ? `${baseName(file)}_form.pdf` : "form.pdf";
  const hasNew     = fields.some(f => !f.isExisting);
  const hasExisting = fields.some(f => f.isExisting);

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <main className="tool-page">
      <div className="tool-breadcrumb">
        <Link href="/">DoxPDF</Link><span>›</span><span>PDF Forms</span>
      </div>

      {/* ── Upload state ── */}
      {appState === "upload" && (
        <div className="tool-shell">
          <div className="tool-accent-bar" style={{ background: ACCENT }} />
          <div className="tool-header">
            <div className="tool-icon" style={{ background: ACCENT }}>
              <ClipboardList size={26} color="#fff" strokeWidth={2.2} />
            </div>
            <div className="tool-info">
              <h1>PDF Forms</h1>
              <span className="tool-badge" style={{ background: "rgba(79,70,229,0.1)", color: TOOL_COLOR }}>
                <span style={{ width:7, height:7, borderRadius:"50%", background: TOOL_COLOR, flexShrink:0 }} />
                Browser-only · Zero upload
              </span>
              <p className="tool-desc">
                Fill existing AcroForm fields visually, or design a new form by dragging field widgets onto any PDF — all 100% in-browser.
              </p>
            </div>
          </div>
          <div className="tool-body">
            <div role="button" tabIndex={0}
              className={`lum-dropzone py-10 px-5 flex flex-col items-center text-center ${over ? "is-over" : ""}`}
              onClick={() => fileRef.current?.click()}
              onKeyDown={e => e.key === "Enter" && fileRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={e => { e.preventDefault(); setOver(false); setFileInput(e.dataTransfer.files[0] ?? null); }}>
              <div className="w-14 h-14 rounded-2xl bg-white border border-rose-100 shadow flex items-center justify-center text-rose-500 mb-4">
                <Upload size={24} strokeWidth={2} />
              </div>
              <p className="font-bold text-slate-800">{over ? "Drop PDF now!" : "Drop a PDF or click to browse"}</p>
              <p className="text-sm text-slate-500 mt-1">Fill or design form fields — works on any PDF</p>
              <div style={{ display:"flex", gap:8, marginTop:20 }} onClick={e => e.stopPropagation()}>
                <button type="button" className="lum-btn-primary px-6 py-2.5"
                  onClick={e => { e.stopPropagation(); fileRef.current?.click(); }}>Select File</button>
                <CloudPickButtons onFile={setFileInput} />
              </div>
              <input ref={fileRef} type="file" accept="application/pdf" className="hidden"
                onChange={e => setFileInput(e.target.files?.[0] ?? null)} onClick={e => e.stopPropagation()} />
            </div>
            <button className="tool-cta" disabled style={{ background: ACCENT }}>Select a PDF to begin</button>
            <p className="tool-priv">🔒 Processed entirely in your browser. Nothing is uploaded.</p>
          </div>
        </div>
      )}

      {/* ── Editor workspace ── */}
      {appState !== "upload" && file && appState !== "done" && (
        <div style={{ display:"flex", flexDirection:"column", gap:0 }}>

          {/* Top toolbar */}
          <div style={{
            display:"flex", alignItems:"center", gap:8, flexWrap:"wrap",
            padding:"10px 16px",
            background:"rgba(255,255,255,0.88)", backdropFilter:"blur(20px)",
            borderBottom:"1px solid rgba(0,0,0,0.07)",
            position:"sticky", top:0, zIndex:100,
            boxShadow:"0 2px 12px rgba(0,0,0,0.06)",
          }}>
            {/* File name */}
            <div style={{ display:"flex", alignItems:"center", gap:8, marginRight:8 }}>
              <div style={{ width:28, height:28, borderRadius:7, background: ACCENT, display:"flex", alignItems:"center", justifyContent:"center" }}>
                <ClipboardList size={15} color="#fff" strokeWidth={2.2} />
              </div>
              <span style={{ fontSize:13, fontWeight:700, color:"#1e293b", maxWidth:160, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                {file.name}
              </span>
              <button onClick={reset} style={{ background:"none", border:"none", cursor:"pointer", color:"#94a3b8", display:"flex", padding:2 }}>
                <X size={14} />
              </button>
            </div>

            <div style={{ width:1, height:24, background:"rgba(0,0,0,0.08)" }} />

            {/* Mode switcher */}
            <div style={{ display:"flex", background:"rgba(0,0,0,0.05)", borderRadius:8, padding:2 }}>
              {(["fill","edit"] as Mode[]).map(m => (
                <button key={m} onClick={() => setMode(m)}
                  style={{
                    padding:"4px 14px", borderRadius:6, border:"none",
                    fontSize:12, fontWeight:700, cursor:"pointer",
                    background: mode === m ? "#fff" : "transparent",
                    color: mode === m ? TOOL_COLOR : "#64748b",
                    boxShadow: mode === m ? "0 1px 4px rgba(0,0,0,0.12)" : "none",
                    transition:"all 0.15s",
                  }}>
                  {m === "fill" ? "Fill Form" : "Edit Form"}
                </button>
              ))}
            </div>

            <div style={{ width:1, height:24, background:"rgba(0,0,0,0.08)" }} />

            {/* Edit mode: field tools */}
            {mode === "edit" && (
              <div style={{ display:"flex", gap:4, alignItems:"center" }}>
                {([
                  { kind:"text" as FieldKind, icon:<Type size={12}/>, label:"Text" },
                  { kind:"textarea" as FieldKind, icon:<AlignLeft size={12}/>, label:"Area" },
                  { kind:"checkbox" as FieldKind, icon:<CheckSquare size={12}/>, label:"Check" },
                  { kind:"dropdown" as FieldKind, icon:<ChevronDown size={12}/>, label:"Select" },
                  { kind:"signature" as FieldKind, icon:<PenLine size={12}/>, label:"Sign" },
                  { kind:"label" as FieldKind, icon:<Tag size={12}/>, label:"Label" },
                ] as { kind: FieldKind; icon: React.ReactNode; label: string }[]).map(({ kind, icon, label }) => (
                  <button key={kind} onClick={() => setAddKind(kind)} style={tb(addKind === kind)}>
                    {icon} {label}
                  </button>
                ))}
              </div>
            )}

            {/* Fill mode: select hint */}
            {mode === "fill" && hasExisting && (
              <span style={{ fontSize:12, color:"#64748b", display:"flex", alignItems:"center", gap:5 }}>
                <MousePointer size={12} /> Click a field to fill it
              </span>
            )}
            {mode === "fill" && !hasExisting && (
              <span style={{ fontSize:12, color:"#64748b", fontWeight:600 }}>
                No AcroForm fields detected — switch to Edit Form to create fields
              </span>
            )}

            <div style={{ flex:1 }} />

            {/* Undo / redo */}
            <button onClick={undo} disabled={!history.length} style={tb(false)} title="Undo">
              <Undo2 size={13} />
            </button>
            <button onClick={redo} disabled={!future.length} style={tb(false)} title="Redo">
              <Redo2 size={13} />
            </button>

            <div style={{ width:1, height:24, background:"rgba(0,0,0,0.08)" }} />

            {/* Flatten toggle */}
            <label style={{ display:"flex", alignItems:"center", gap:6, cursor:"pointer" }}>
              <span style={{ fontSize:12, color:"#64748b" }}>Flatten</span>
              <div style={{ position:"relative", width:34, height:18 }}>
                <input type="checkbox" checked={flatten} onChange={e => setFlatten(e.target.checked)}
                  style={{ position:"absolute", opacity:0, width:0, height:0 }} />
                <div onClick={() => setFlatten(v => !v)} style={{
                  width:34, height:18, borderRadius:9,
                  background: flatten ? TOOL_COLOR : "#cbd5e1",
                  transition:"background 0.2s", cursor:"pointer",
                }}>
                  <div style={{
                    position:"absolute", top:2,
                    left: flatten ? 18 : 2,
                    width:14, height:14, borderRadius:"50%",
                    background:"#fff", transition:"left 0.2s",
                    boxShadow:"0 1px 3px rgba(0,0,0,0.2)",
                  }} />
                </div>
              </div>
            </label>

            {/* Save button */}
            <button onClick={handleSave} disabled={appState === "saving"}
              style={{
                padding:"6px 18px", borderRadius:8, border:"none",
                background: ACCENT, color:"#fff",
                fontSize:13, fontWeight:700, cursor:"pointer",
                display:"flex", alignItems:"center", gap:6,
                boxShadow:"0 2px 10px rgba(244,63,94,0.3)",
              }}>
              {appState === "saving" ? <><span className="tool-spinner" style={{ borderTopColor:"#fff" }} />Saving…</> : <><Download size={14} />Save PDF</>}
            </button>
          </div>

          {/* Workspace */}
          <div style={{ display:"flex", flex:1, minHeight:0 }}>

            {/* Left thumbnail sidebar */}
            <div style={{
              width: sidebarOpen ? 100 : 0, minWidth: sidebarOpen ? 100 : 0,
              overflow:"hidden", transition:"width 0.2s, min-width 0.2s",
              background:"rgba(248,250,252,0.95)",
              borderRight:"1px solid rgba(0,0,0,0.07)",
              display:"flex", flexDirection:"column",
            }}>
              <div style={{ padding:"8px 6px", overflowY:"auto", flex:1 }}>
                {thumbnails.map((src, i) => (
                  <div key={i} onClick={() => setPageNum(i+1)}
                    style={{
                      marginBottom:6, cursor:"pointer", borderRadius:5, overflow:"hidden",
                      border: pageNum === i+1 ? `2px solid ${TOOL_COLOR}` : "2px solid transparent",
                      boxShadow: pageNum === i+1 ? `0 0 0 1px ${TOOL_COLOR}44` : "0 1px 4px rgba(0,0,0,0.1)",
                    }}>
                    <img src={src} alt={`Page ${i+1}`} style={{ width:"100%", display:"block" }} />
                    <div style={{ textAlign:"center", fontSize:9, color:"#64748b", padding:"2px 0" }}>{i+1}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Sidebar toggle */}
            <button onClick={() => setSidebarOpen(o => !o)}
              style={{
                position:"absolute", left: sidebarOpen ? 100 : 0, top:"50%",
                transform:"translateY(-50%)",
                width:16, height:40, borderRadius:"0 6px 6px 0",
                background:"rgba(255,255,255,0.9)", border:"1px solid rgba(0,0,0,0.1)",
                borderLeft:"none", cursor:"pointer", zIndex:200,
                display:"flex", alignItems:"center", justifyContent:"center",
                boxShadow:"2px 0 6px rgba(0,0,0,0.08)", transition:"left 0.2s",
              }}>
              {sidebarOpen ? <ChevronLeft size={10} color="#64748b" /> : <ChevronRight size={10} color="#64748b" />}
            </button>

            {/* Center canvas */}
            <div ref={scrollRef} style={{
              flex:1, overflowY:"auto", padding:20,
              background:"#e8edf2",
              display:"flex", flexDirection:"column", alignItems:"center",
            }}>
              {rendering && (
                <div style={{ display:"flex", alignItems:"center", gap:10, padding:40 }}>
                  <div className="tool-spinner" style={{ width:24, height:24, borderTopColor: TOOL_COLOR }} />
                  <span style={{ color:"#64748b", fontSize:13 }}>Rendering…</span>
                </div>
              )}

              {/* Page canvas with overlays */}
              <div ref={innerRef}
                style={{
                  position:"relative", display:"inline-block", lineHeight:0,
                  boxShadow:"0 4px 32px rgba(0,0,0,0.22)", borderRadius:2,
                  cursor: mode === "edit" ? "crosshair" : "default",
                }}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onClick={() => setSelId(null)}>

                <canvas ref={canvasRef} style={{ display:"block" }} />

                {/* Draw preview */}
                {drawPreview && drawPreview.fw > 0 && drawPreview.fh > 0 && (
                  <div style={{
                    position:"absolute",
                    left:`${drawPreview.fx*100}%`, top:`${drawPreview.fy*100}%`,
                    width:`${drawPreview.fw*100}%`, height:`${drawPreview.fh*100}%`,
                    border:`2px dashed ${TOOL_COLOR}`,
                    background:`${TOOL_COLOR}15`,
                    pointerEvents:"none", zIndex:50,
                  }} />
                )}

                {/* Field overlays */}
                {pageFields.map(f => {
                  const isSel = selId === f.id;
                  return (
                    <div key={f.id}
                      style={{
                        position:"absolute",
                        left:`${f.fx*100}%`, top:`${f.fy*100}%`,
                        width:`${f.fw*100}%`, height:`${f.fh*100}%`,
                        zIndex: isSel ? 20 : 10,
                        boxSizing:"border-box",
                      }}
                      onClick={e => { e.stopPropagation(); setSelId(f.id); }}>

                      {/* Drag handle (edit mode) */}
                      {mode === "edit" && (
                        <div onMouseDown={e => startDrag(f.id, e)}
                          style={{
                            position:"absolute", top:-18, left:0, zIndex:30,
                            background: isSel ? "rgba(244,63,94,0.9)" : "rgba(71,85,105,0.7)",
                            borderRadius:4, padding:"1px 6px",
                            fontSize:9, color:"#fff", fontWeight:700,
                            cursor:"move", userSelect:"none",
                            opacity: isSel ? 1 : 0, transition:"opacity 0.1s",
                            display:"flex", alignItems:"center", gap:3,
                          }}>
                          ⠿ {KIND_LABEL[f.kind]}
                        </div>
                      )}

                      {/* Field widget */}
                      {(f.kind === "text" || f.kind === "textarea") && (
                        <div style={{ width:"100%", height:"100%", position:"relative" }}>
                          {mode === "fill" ? (
                            <input
                              type="text"
                              value={f.value}
                              readOnly={f.readonly}
                              onChange={e => updateField(f.id, { value: e.target.value })}
                              onClick={e => e.stopPropagation()}
                              style={{
                                width:"100%", height:"100%",
                                border:`1.5px solid ${isSel ? TOOL_COLOR : "rgba(100,116,139,0.5)"}`,
                                borderRadius:3, padding:"2px 5px",
                                fontSize: Math.max(9, f.fontSize * canvasScale * 0.85),
                                background: isSel ? "rgba(255,255,255,0.97)" : "rgba(255,255,255,0.75)",
                                outline:"none", boxSizing:"border-box",
                                boxShadow: isSel ? `0 0 0 2px ${TOOL_COLOR}30` : "none",
                              }}
                            />
                          ) : (
                            <div style={{
                              width:"100%", height:"100%",
                              border:`1.5px solid ${isSel ? TOOL_COLOR : "rgba(100,116,139,0.4)"}`,
                              borderRadius:3,
                              background: isSel ? `${TOOL_COLOR}10` : "rgba(255,255,255,0.6)",
                              display:"flex", alignItems:"center", justifyContent:"center",
                              fontSize:9, color:"#64748b",
                            }}>
                              {f.kind === "textarea" ? <AlignLeft size={10}/> : <Type size={10}/>}
                            </div>
                          )}
                        </div>
                      )}

                      {f.kind === "checkbox" && (
                        <div style={{
                          width:"100%", height:"100%",
                          display:"flex", alignItems:"center", justifyContent:"center",
                        }}>
                          <div
                            onClick={e => { e.stopPropagation(); if (mode === "fill" && !f.readonly) updateField(f.id, { checked: !f.checked }); setSelId(f.id); }}
                            style={{
                              width: Math.min(f.fw, f.fh) * (canvasRef.current?.width ?? 400) * 0.8,
                              height: Math.min(f.fw, f.fh) * (canvasRef.current?.height ?? 600) * 0.8,
                              minWidth:12, minHeight:12, maxWidth:24, maxHeight:24,
                              border:`1.5px solid ${isSel ? TOOL_COLOR : "#64748b"}`,
                              borderRadius:3,
                              background: f.checked ? TOOL_COLOR : "#fff",
                              display:"flex", alignItems:"center", justifyContent:"center",
                              cursor: mode === "fill" ? "pointer" : "default",
                            }}>
                            {f.checked && <span style={{ color:"#fff", fontSize:10, fontWeight:900 }}>✓</span>}
                          </div>
                        </div>
                      )}

                      {f.kind === "dropdown" && (
                        mode === "fill" ? (
                          <select value={f.value} disabled={f.readonly}
                            onChange={e => { e.stopPropagation(); updateField(f.id, { value: e.target.value }); }}
                            onClick={e => e.stopPropagation()}
                            style={{
                              width:"100%", height:"100%",
                              border:`1.5px solid ${isSel ? TOOL_COLOR : "rgba(100,116,139,0.5)"}`,
                              borderRadius:3, fontSize: Math.max(9, f.fontSize * canvasScale * 0.85),
                              background:"rgba(255,255,255,0.9)", outline:"none",
                            }}>
                            {f.options.length === 0 && <option value="">Select…</option>}
                            {f.options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                          </select>
                        ) : (
                          <div style={{
                            width:"100%", height:"100%",
                            border:`1.5px solid ${isSel ? TOOL_COLOR : "rgba(100,116,139,0.4)"}`,
                            borderRadius:3,
                            background: isSel ? `${TOOL_COLOR}10` : "rgba(255,255,255,0.6)",
                            display:"flex", alignItems:"center", justifyContent:"center", gap:3,
                            fontSize:9, color:"#64748b",
                          }}>
                            <ChevronDown size={10}/>Select
                          </div>
                        )
                      )}

                      {f.kind === "signature" && (
                        <div style={{
                          width:"100%", height:"100%",
                          border:`1.5px dashed ${isSel ? "#7c3aed" : "rgba(124,58,237,0.5)"}`,
                          borderRadius:3,
                          background: isSel ? "rgba(124,58,237,0.06)" : "rgba(124,58,237,0.03)",
                          display:"flex", alignItems:"center", justifyContent:"center",
                          fontSize:9, color:"#7c3aed",
                        }}>
                          <PenLine size={10}/>&nbsp;Signature
                        </div>
                      )}

                      {f.kind === "label" && (
                        mode === "fill" ? (
                          <div style={{
                            width:"100%", height:"100%", display:"flex", alignItems:"center",
                            fontSize: Math.max(9, f.fontSize * canvasScale * 0.85),
                            color:"#1e293b", paddingLeft:2,
                          }}>{f.value || f.name}</div>
                        ) : (
                          <div style={{
                            width:"100%", height:"100%",
                            border:`1.5px solid ${isSel ? TOOL_COLOR : "rgba(100,116,139,0.4)"}`,
                            borderRadius:3,
                            background: isSel ? `${TOOL_COLOR}10` : "rgba(255,255,255,0.6)",
                            display:"flex", alignItems:"center", justifyContent:"center",
                            fontSize:9, color:"#64748b",
                          }}>
                            <Tag size={10}/>&nbsp;Label
                          </div>
                        )
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Page nav */}
              {pageCount > 1 && (
                <div style={{
                  display:"flex", alignItems:"center", gap:12, marginTop:16,
                  background:"rgba(255,255,255,0.85)", backdropFilter:"blur(12px)",
                  border:"1px solid rgba(255,255,255,0.7)", borderRadius:24,
                  padding:"6px 16px", boxShadow:"0 2px 12px rgba(0,0,0,0.1)",
                }}>
                  <button onClick={() => setPageNum(p => Math.max(1, p-1))} disabled={pageNum <= 1}
                    style={{ background:"none", border:"none", cursor:"pointer", color:"#64748b", display:"flex", padding:0 }}>
                    <ChevronLeft size={16} />
                  </button>
                  <span style={{ fontSize:13, fontWeight:600, color:"#1e293b" }}>
                    {pageNum} / {pageCount}
                  </span>
                  <button onClick={() => setPageNum(p => Math.min(pageCount, p+1))} disabled={pageNum >= pageCount}
                    style={{ background:"none", border:"none", cursor:"pointer", color:"#64748b", display:"flex", padding:0 }}>
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}

              {err && (
                <div className="tool-err" style={{ marginTop:12, maxWidth:500 }}>
                  <AlertCircle size={16} /> {err}
                </div>
              )}
            </div>

            {/* Right properties panel */}
            <div style={{
              width:220, flexShrink:0,
              background:"rgba(255,255,255,0.88)", backdropFilter:"blur(16px)",
              borderLeft:"1px solid rgba(0,0,0,0.07)",
              overflowY:"auto", padding:14,
            }}>
              {!selField && (
                <div style={{ padding:"20px 0", textAlign:"center" }}>
                  <ClipboardList size={28} color="#cbd5e1" strokeWidth={1.5} style={{ margin:"0 auto 8px" }} />
                  <p style={{ fontSize:12, color:"#94a3b8", lineHeight:1.5 }}>
                    {mode === "fill" ? "Click a field to edit its value" : "Click a field or draw on the canvas to place a new field"}
                  </p>
                </div>
              )}

              {selField && (
                <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
                  {/* Field type badge */}
                  <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                    <span style={{
                      fontSize:11, fontWeight:700, padding:"3px 8px", borderRadius:5,
                      background:`${TOOL_COLOR}15`, color: TOOL_COLOR,
                    }}>
                      {KIND_LABEL[selField.kind]}
                    </span>
                    {!selField.isExisting && (
                      <button onClick={() => deleteField(selField.id)}
                        style={{ background:"none", border:"none", cursor:"pointer", color:"#ef4444", display:"flex", padding:2 }}
                        title="Delete field">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>

                  <PropRow label="Field name">
                    <input value={selField.name}
                      onChange={e => updateField(selField.id, { name: e.target.value })}
                      style={inputSt} />
                  </PropRow>

                  {selField.kind !== "checkbox" && selField.kind !== "radio" && selField.kind !== "signature" && (
                    <PropRow label="Value">
                      <input value={selField.value}
                        onChange={e => updateField(selField.id, { value: e.target.value })}
                        style={inputSt} />
                    </PropRow>
                  )}

                  {selField.kind === "checkbox" && (
                    <PropRow label="Checked">
                      <input type="checkbox" checked={selField.checked}
                        onChange={e => updateField(selField.id, { checked: e.target.checked })}
                        style={{ width:16, height:16, cursor:"pointer" }} />
                    </PropRow>
                  )}

                  {selField.kind === "dropdown" && (
                    <PropRow label="Options (one per line)">
                      <textarea
                        value={selField.options.join("\n")}
                        onChange={e => updateField(selField.id, { options: e.target.value.split("\n").filter(Boolean) })}
                        style={{ ...inputSt, height:70, resize:"vertical" }} />
                    </PropRow>
                  )}

                  <PropRow label="Font size">
                    <input type="number" min={6} max={48} value={selField.fontSize}
                      onChange={e => updateField(selField.id, { fontSize: Number(e.target.value) })}
                      style={{ ...inputSt, width:60 }} />
                  </PropRow>

                  {!selField.isExisting && (
                    <>
                      <PropRow label="Group name">
                        <input value={selField.groupName}
                          onChange={e => updateField(selField.id, { groupName: e.target.value })}
                          style={inputSt} />
                      </PropRow>

                      <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                        {[
                          { key:"required", label:"Required" },
                          { key:"readonly", label:"Read-only" },
                          { key:"multiline", label:"Multiline" },
                        ].map(({ key, label }) => (
                          <label key={key} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", cursor:"pointer" }}>
                            <span style={{ fontSize:12, color:"#475569" }}>{label}</span>
                            <input type="checkbox"
                              checked={selField[key as keyof FormField] as boolean}
                              onChange={e => updateField(selField.id, { [key]: e.target.checked })}
                              style={{ width:14, height:14, cursor:"pointer" }} />
                          </label>
                        ))}
                      </div>
                    </>
                  )}

                  {/* Flatten toggle for this session */}
                  <div style={{ borderTop:"1px solid rgba(0,0,0,0.06)", paddingTop:10 }}>
                    <label style={{ display:"flex", alignItems:"center", justifyContent:"space-between", cursor:"pointer" }}>
                      <span style={{ fontSize:12, color:"#475569", display:"flex", alignItems:"center", gap:4 }}>
                        <FlipVertical size={12}/> Flatten on save
                      </span>
                      <input type="checkbox" checked={flatten}
                        onChange={e => setFlatten(e.target.checked)}
                        style={{ width:14, height:14, cursor:"pointer" }} />
                    </label>
                    <p style={{ fontSize:10, color:"#94a3b8", marginTop:4 }}>
                      Flattens all fields into static content.
                    </p>
                  </div>

                  <button onClick={() => { handleSave(); }}
                    disabled={appState === "saving"}
                    style={{
                      padding:"8px 0", borderRadius:8, border:"none",
                      background: ACCENT, color:"#fff",
                      fontSize:13, fontWeight:700, cursor:"pointer",
                      display:"flex", alignItems:"center", justifyContent:"center", gap:6,
                    }}>
                    {appState === "saving"
                      ? <><span className="tool-spinner" style={{ borderTopColor:"#fff" }} />Saving…</>
                      : <><Download size={14}/>Save PDF</>}
                  </button>
                </div>
              )}

              {/* Summary */}
              {fields.length > 0 && (
                <div style={{ marginTop:16, borderTop:"1px solid rgba(0,0,0,0.06)", paddingTop:12 }}>
                  <p style={{ fontSize:11, fontWeight:700, color:"#64748b", marginBottom:6 }}>
                    Fields ({fields.length})
                  </p>
                  {fields.filter(f => f.page === pageNum).map(f => (
                    <div key={f.id} onClick={() => setSelId(f.id)}
                      style={{
                        padding:"4px 8px", borderRadius:5, marginBottom:3, cursor:"pointer",
                        background: selId === f.id ? `${TOOL_COLOR}12` : "transparent",
                        border: selId === f.id ? `1px solid ${TOOL_COLOR}44` : "1px solid transparent",
                        fontSize:11, color:"#475569",
                        display:"flex", alignItems:"center", gap:5,
                      }}>
                      <span style={{ fontSize:9, fontWeight:700, color: TOOL_COLOR }}>{f.kind.slice(0,2).toUpperCase()}</span>
                      <span style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{f.name}</span>
                      {f.isExisting && <span style={{ marginLeft:"auto", fontSize:9, color:"#94a3b8" }}>existing</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Done state ── */}
      {appState === "done" && dlUrl && (
        <div className="tool-shell">
          <div className="tool-accent-bar" style={{ background: ACCENT }} />
          <div className="tool-body" style={{ paddingTop:24 }}>
            <div className="tool-result">
              <div className="tool-result-head">
                <span className="tool-result-check">✓</span>
                <span>PDF form {flatten ? "saved and flattened" : "saved"} successfully</span>
              </div>
              <div className="tool-result-body">
                <div className="tool-result-btns">
                  <a href={dlUrl} download={outputName} className="tool-dl-btn">
                    <Download size={15} /> Download {outputName}
                  </a>
                  <button className="tool-ghost-btn" onClick={reset}>Start over</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── How it works ── */}
      {appState === "upload" && (
        <div className="tool-how">
          <h2 className="tool-how-title">How it works</h2>
          <div className="tool-steps">
            {[
              { n:"1", c:"#4f46e5", t:"Open any PDF", d:"Drop a PDF with existing AcroForm fields or a blank document." },
              { n:"2", c:"#6366f1", t:"Fill or design", d:"In Fill mode, type into detected fields. In Edit mode, drag to place text, checkbox, dropdown, and signature widgets." },
              { n:"3", c:"#a855f7", t:"Save & download", d:"Click Save PDF — optionally flatten fields for a final, non-editable output." },
            ].map(s => (
              <div className="tool-step" key={s.n}>
                <div className="tool-step-n" style={{ background: s.c }}>{s.n}</div>
                <h3>{s.t}</h3><p>{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="tool-priv" style={{ display: appState !== "upload" ? "none" : undefined }}>
        🔒 Processed entirely in your browser. Nothing is uploaded.
      </p>
    </main>
  );
}

// ── small helpers ─────────────────────────────────────────────────────────

const inputSt: React.CSSProperties = {
  width:"100%", padding:"4px 7px", borderRadius:5,
  border:"1px solid rgba(0,0,0,0.12)", fontSize:12,
  background:"rgba(255,255,255,0.9)", outline:"none",
  boxSizing:"border-box",
};

function PropRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:3 }}>
      <span style={{ fontSize:11, fontWeight:600, color:"#64748b" }}>{label}</span>
      {children}
    </div>
  );
}
