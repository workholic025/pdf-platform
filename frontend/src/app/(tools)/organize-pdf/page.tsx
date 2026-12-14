"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, LayoutGrid, ArrowUp, ArrowDown } from "lucide-react";
import CloudPickButtons from "@/components/CloudPickButtons";

type State = "idle" | "processing" | "done" | "error";
function fmt(b: number) { return b < 1_048_576 ? `${(b/1024).toFixed(0)} KB` : `${(b/1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

export default function OrganizePdfPage() {
  const [file,      setFile]      = useState<File | null>(null);
  const [over,      setOver]      = useState(false);
  const [pageOrder, setPageOrder] = useState<number[]>([]);
  const [removed,   setRemoved]   = useState<Set<number>>(new Set());
  const [state,     setState]     = useState<State>("idle");
  const [dlUrl,     setDlUrl]     = useState<string | null>(null);
  const [err,       setErr]       = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null); setRemoved(new Set());
  };
  const reset = () => { setFile(null); setDlUrl(null); setState("idle"); setErr(null); setPageOrder([]); setRemoved(new Set()); };

  useEffect(() => {
    if (!file) { setPageOrder([]); return; }
    const w = new Worker(new URL("@/workers/pdf.worker.ts", import.meta.url));
    w.onmessage = e => { w.terminate(); if(e.data.status==="success") setPageOrder(Array.from({length:e.data.pageCount},(_,i)=>i)); };
    w.onerror = () => w.terminate();
    file.arrayBuffer().then(buf => w.postMessage({ type:"INSPECT", file:buf }));
  }, [file]);

  const moveUp   = (i: number) => setPageOrder(p => { if(i===0) return p; const n=[...p]; [n[i-1],n[i]]=[n[i],n[i-1]]; return n; });
  const moveDown = (i: number) => setPageOrder(p => { if(i>=p.length-1) return p; const n=[...p]; [n[i],n[i+1]]=[n[i+1],n[i]]; return n; });
  const toggleRemove = (orig: number) => setRemoved(s => { const n=new Set(s); n.has(orig)?n.delete(orig):n.add(orig); return n; });

  const handleApply = () => {
    if (!file) return;
    setState("processing"); setErr(null);
    const finalOrder = pageOrder.filter(p => !removed.has(p));
    if (!finalOrder.length) { setErr("Cannot remove all pages."); setState("error"); return; }
    const w = new Worker(new URL("@/workers/pdf.worker.ts", import.meta.url));
    w.onmessage = e => {
      w.terminate();
      if (e.data.status==="success") { setDlUrl(URL.createObjectURL(new Blob([e.data.bytes],{type:"application/pdf"}))); setState("done"); }
      else { setErr(e.data.message||"Failed"); setState("error"); }
    };
    w.onerror = () => { w.terminate(); setErr("Worker error"); setState("error"); };
    file.arrayBuffer().then(buf => w.postMessage({ type:"REORDER", file:buf, order:finalOrder }));
  };

  const outputName = file ? `${baseName(file)}_organized.pdf` : "organized.pdf";
  const keepCount  = pageOrder.filter(p => !removed.has(p)).length;

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>Organize PDF Pages</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background:"linear-gradient(90deg,#2563eb,#4f46e5)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background:"linear-gradient(135deg,#2563eb,#4f46e5)" }}>
            <LayoutGrid size={26} color="#fff" strokeWidth={2.2}/>
          </div>
          <div className="tool-info">
            <h1>Organize PDF Pages</h1>
            <span className="tool-badge" style={{ background:"rgba(37,99,235,0.1)",color:"#2563eb" }}>
              <span style={{ width:7,height:7,borderRadius:"50%",background:"#2563eb",flexShrink:0 }} />
              Browser-only · Zero upload
            </span>
            <p className="tool-desc">Reorder and delete pages visually. Mark pages for removal and rearrange the rest using arrows. All local.</p>
          </div>
        </div>
        <div className="tool-body">
          {!file && (
            <div role="button" tabIndex={0} className={`lum-dropzone py-8 px-5 flex flex-col items-center text-center ${over?"is-over":""}`}
              onClick={() => inputRef.current?.click()}
              onKeyDown={e => e.key==="Enter" && inputRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={e => { e.preventDefault(); setOver(false); setFileInput(e.dataTransfer.files[0]??null); }}>
              <div className="w-11 h-11 rounded-2xl bg-white border border-indigo-100 shadow-sm flex items-center justify-center text-indigo-600 mb-3"><Upload size={20} strokeWidth={2.2}/></div>
              <p className="font-bold text-slate-800 text-sm">{over?"Drop PDF now!":"Drop a PDF or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">Reorder and delete pages visually</p>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 16 }} onClick={e => e.stopPropagation()}>
                <button type="button" onClick={e=>{e.stopPropagation();inputRef.current?.click();}} className="lum-btn-primary text-xs px-5 py-2">Select File</button>
                <CloudPickButtons onFile={setFileInput} />
              </div>
              <input ref={inputRef} type="file" accept="application/pdf" className="hidden"
                onChange={e=>setFileInput(e.target.files?.[0]??null)} onClick={e=>e.stopPropagation()} />
            </div>
          )}
          {file && (
            <div className="tool-file-list">
              <div className="tool-file-row">
                <span className="tool-file-badge">PDF</span>
                <span className="tool-file-name">{file.name}</span>
                <span className="tool-file-meta">{fmt(file.size)}{pageOrder.length>0&&` · ${keepCount} of ${pageOrder.length} pages`}</span>
                <button className="tool-file-rm" onClick={reset}><X size={13}/></button>
              </div>
            </div>
          )}
          {pageOrder.length > 0 && state !== "done" && (
            <div className="tool-options">
              <div className="flex items-center justify-between mb-2">
                <span className="tool-opt-label" style={{marginBottom:0}}>Pages ({keepCount} kept, {removed.size} removed)</span>
                <button className="tool-file-clr" onClick={() => { setPageOrder(Array.from({length:pageOrder.length},(_,i)=>i)); setRemoved(new Set()); }}>Reset all</button>
              </div>
              <div className="tool-page-cards">
                {pageOrder.map((orig, i) => (
                  <div key={`${orig}-${i}`} className="tool-page-card" style={{ opacity: removed.has(orig)?0.4:1, animationDelay:`${i*20}ms` }}>
                    <div className="tool-page-card-num" style={{ background: removed.has(orig)?"#94a3b8":"linear-gradient(135deg,#2563eb,#4f46e5)" }}>{orig+1}</div>
                    <span className="flex-1 text-sm" style={{ textDecoration: removed.has(orig)?"line-through":"none" }}>Page {orig+1}</span>
                    <button className="tool-icon-btn" onClick={() => toggleRemove(orig)}
                      style={{ color: removed.has(orig)?"#059669":"#f43f5e", borderColor: removed.has(orig)?"#059669":"#fca5a5" }}
                      title={removed.has(orig)?"Restore":"Delete"}>
                      {removed.has(orig)?"↩":"✕"}
                    </button>
                    <div className="tool-page-card-actions">
                      <button className="tool-icon-btn" onClick={() => moveUp(i)} disabled={i===0}><ArrowUp size={12}/></button>
                      <button className="tool-icon-btn" onClick={() => moveDown(i)} disabled={i===pageOrder.length-1}><ArrowDown size={12}/></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {state==="processing" && <div className="tool-progress"><div className="tool-progress-label"><span>Applying changes…</span></div><div className="tool-progress-track"><div className="tool-progress-fill indeterminate"/></div></div>}
          {state==="error" && err && <div className="tool-err"><AlertCircle size={16}/>{err}</div>}
          {state==="done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>PDF organized — {keepCount} pages in final file</span></div>
              <div className="tool-result-body"><div className="tool-result-btns">
                <a href={dlUrl} download={outputName} className="tool-dl-btn"><Download size={15}/> Download {outputName}</a>
                <button className="tool-ghost-btn" onClick={reset}>Organize another</button>
              </div></div>
            </div>
          )}
          {file && state!=="done" && <button className="tool-cta" onClick={handleApply} disabled={state==="processing"||!pageOrder.length||keepCount===0}>{state==="processing"?<><span className="tool-spinner"/>Applying…</>:`Apply changes (keep ${keepCount} pages) →`}</button>}
          {!file && <button className="tool-cta" disabled>Select a PDF to organize</button>}
          <p className="tool-priv">🔒 Processed in-browser. No upload. No data retention.</p>
        </div>
      </div>
      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[{n:"1",c:"#2563eb",t:"Upload PDF",d:"Drop any PDF. All pages are listed for you to organize."},{n:"2",c:"#4f46e5",t:"Arrange & delete",d:"Click ✕ to mark pages for deletion, use arrows to reorder the rest."},{n:"3",c:"#7c3aed",t:"Download",d:"Click Apply and download the reorganized PDF."}].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{background:s.c}}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
