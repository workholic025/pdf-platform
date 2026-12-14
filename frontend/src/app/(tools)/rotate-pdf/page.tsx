"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, RotateCw } from "lucide-react";
import CloudPickButtons from "@/components/CloudPickButtons";

type State = "idle" | "rotating" | "done" | "error";
function fmt(b: number) { return b < 1_048_576 ? `${(b/1024).toFixed(0)} KB` : `${(b/1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

export default function RotatePdfPage() {
  const [file,     setFile]     = useState<File | null>(null);
  const [over,     setOver]     = useState(false);
  const [pageCount,setPageCount]= useState(0);
  const [angle,    setAngle]    = useState<90|180|270>(90);
  const [applyTo,  setApplyTo]  = useState<"all"|"specific">("all");
  const [specific, setSpecific] = useState("");
  const [state,    setState]    = useState<State>("idle");
  const [dlUrl,    setDlUrl]    = useState<string | null>(null);
  const [err,      setErr]      = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null);
  };
  const reset = () => { setFile(null); setDlUrl(null); setState("idle"); setErr(null); setPageCount(0); };

  useEffect(() => {
    if (!file) { setPageCount(0); return; }
    const w = new Worker(new URL("@/workers/pdf.worker.ts", import.meta.url));
    w.onmessage = e => { w.terminate(); if (e.data.status==="success") setPageCount(e.data.pageCount); };
    w.onerror = () => w.terminate();
    file.arrayBuffer().then(buf => w.postMessage({ type:"INSPECT", file:buf }));
  }, [file]);

  const handleRotate = () => {
    if (!file) return;
    setState("rotating"); setErr(null);
    let indices: number[];
    if (applyTo === "all") {
      indices = Array.from({ length: pageCount }, (_, i) => i);
    } else {
      const parsed: number[] = [];
      for (const p of specific.split(",").map(s=>s.trim()).filter(Boolean)) {
        if (p.includes("-")) {
          const [a,b] = p.split("-").map(Number);
          for (let i=Math.max(1,a); i<=Math.min(pageCount,b); i++) parsed.push(i-1);
        } else {
          const n = Number(p)-1;
          if (n>=0 && n<pageCount) parsed.push(n);
        }
      }
      indices = [...new Set(parsed)];
    }
    const rotations: Record<string,number> = {};
    indices.forEach(i => (rotations[String(i)] = angle));
    const w = new Worker(new URL("@/workers/pdf.worker.ts", import.meta.url));
    w.onmessage = e => {
      w.terminate();
      if (e.data.status==="success") {
        setDlUrl(URL.createObjectURL(new Blob([e.data.bytes],{type:"application/pdf"})));
        setState("done");
      } else { setErr(e.data.message||"Rotation failed"); setState("error"); }
    };
    w.onerror = () => { w.terminate(); setErr("Worker error"); setState("error"); };
    file.arrayBuffer().then(buf => w.postMessage({ type:"ROTATE", file:buf, rotations }));
  };

  const outputName = file ? `${baseName(file)}_rotated.pdf` : "rotated.pdf";
  const isRotating = state === "rotating";
  const angles = [{ v:90 as const, l:"90° Clockwise" }, { v:180 as const, l:"180°" }, { v:270 as const, l:"90° Counter-CW" }];

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>Rotate PDF</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background:"linear-gradient(90deg,#2563eb,#4f46e5)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background:"linear-gradient(135deg,#2563eb,#4f46e5)" }}>
            <RotateCw size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>Rotate PDF</h1>
            <span className="tool-badge" style={{ background:"rgba(37,99,235,0.1)",color:"#2563eb" }}>
              <span style={{ width:7,height:7,borderRadius:"50%",background:"#2563eb",flexShrink:0 }} />
              Browser-only · Zero upload
            </span>
            <p className="tool-desc">Rotate all pages or specific pages in any direction. 100% local — your file never leaves your browser.</p>
          </div>
        </div>

        <div className="tool-body">
          {!file && (
            <div role="button" tabIndex={0} aria-label="Drop a PDF to rotate"
              className={`lum-dropzone py-8 px-5 flex flex-col items-center text-center ${over?"is-over":""}`}
              onClick={() => inputRef.current?.click()}
              onKeyDown={e => e.key==="Enter" && inputRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={e => { e.preventDefault(); setOver(false); setFileInput(e.dataTransfer.files[0]??null); }}>
              <div className="w-11 h-11 rounded-2xl bg-white border border-indigo-100 shadow-sm flex items-center justify-center text-indigo-600 mb-3">
                <Upload size={20} strokeWidth={2.2} /></div>
              <p className="font-bold text-slate-800 text-sm">{over?"Drop PDF now!":"Drop a PDF or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">One PDF — rotate pages in any direction</p>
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
                <span className="tool-file-meta">{fmt(file.size)}{pageCount>0&&` · ${pageCount} pages`}</span>
                <button className="tool-file-rm" onClick={reset}><X size={13}/></button>
              </div>
            </div>
          )}

          {file && state !== "done" && (
            <div className="tool-options">
              <div>
                <span className="tool-opt-label">Rotation angle</span>
                <div className="tool-seg">
                  {angles.map(a => (
                    <button key={a.v} className={`tool-seg-btn ${angle===a.v?"active":""}`} onClick={() => setAngle(a.v)}>{a.l}</button>
                  ))}
                </div>
              </div>
              <div>
                <span className="tool-opt-label">Apply to</span>
                <div className="tool-seg">
                  <button className={`tool-seg-btn ${applyTo==="all"?"active":""}`} onClick={()=>setApplyTo("all")}>All pages</button>
                  <button className={`tool-seg-btn ${applyTo==="specific"?"active":""}`} onClick={()=>setApplyTo("specific")}>Specific pages</button>
                </div>
                {applyTo==="specific" && (
                  <input className="tool-input mt-2" placeholder={pageCount>0?`e.g. 1, 3-5, ${pageCount}`:"e.g. 1, 3-5, 9"}
                    value={specific} onChange={e=>setSpecific(e.target.value)} />
                )}
              </div>
            </div>
          )}

          {isRotating && (
            <div className="tool-progress">
              <div className="tool-progress-label"><span>Rotating pages…</span></div>
              <div className="tool-progress-track"><div className="tool-progress-fill indeterminate" /></div>
            </div>
          )}

          {state==="error" && err && <div className="tool-err"><AlertCircle size={16}/>{err}</div>}

          {state==="done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Rotation applied successfully</span></div>
              <div className="tool-result-body">
                <div className="tool-result-btns">
                  <a href={dlUrl} download={outputName} className="tool-dl-btn"><Download size={15}/> Download {outputName}</a>
                  <button className="tool-ghost-btn" onClick={reset}>Rotate another</button>
                </div>
              </div>
            </div>
          )}

          {file && state !== "done" && (
            <button className="tool-cta" onClick={handleRotate}
              disabled={isRotating||(applyTo==="specific"&&!specific.trim())}>
              {isRotating?<><span className="tool-spinner"/>Rotating…</>:`Rotate ${applyTo==="all"?"all pages":"selected pages"} →`}
            </button>
          )}
          {!file && <button className="tool-cta" disabled>Select a PDF to rotate</button>}
          <p className="tool-priv">🔒 Processed in-browser. No upload. No data retention.</p>
        </div>
      </div>

      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[
            {n:"1",c:"#2563eb",t:"Upload PDF",d:"Drop any PDF. It stays local — nothing is sent to any server."},
            {n:"2",c:"#4f46e5",t:"Choose rotation",d:"Pick 90°, 180°, or 270°. Apply to all pages or specific ones by number."},
            {n:"3",c:"#7c3aed",t:"Download",d:"Instant download of the rotated PDF with your original filename."},
          ].map(s => (
            <div className="tool-step" key={s.n}>
              <div className="tool-step-n" style={{background:s.c}}>{s.n}</div>
              <h3>{s.t}</h3><p>{s.d}</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
