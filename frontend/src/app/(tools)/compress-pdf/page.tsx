"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle } from "lucide-react";
import { compressPdfRemote, getDownloadUrl } from "@/lib/api-client";
import CloudPickButtons from "@/components/CloudPickButtons";
import RelatedTools from "@/components/RelatedTools";
import { usePdfMeta } from "@/hooks/usePdfMeta";
import { useSimulatedProgress } from "@/hooks/useSimulatedProgress";
import { useConversionHistory, timeAgo } from "@/hooks/useConversionHistory";

type State = "idle" | "compressing" | "done" | "error";
interface CompressResult { original_bytes: number; compressed_bytes: number; saved_percent: number; download_url: string; }
function fmt(b: number) { return b < 1_048_576 ? `${(b/1024).toFixed(0)} KB` : `${(b/1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

export default function CompressPdfPage() {
  const [file,     setFile]     = useState<File | null>(null);
  const [over,     setOver]     = useState(false);
  const [targetKb, setTargetKb] = useState(300);
  const [state,    setState]    = useState<State>("idle");
  const [result,   setResult]   = useState<CompressResult | null>(null);
  const [err,      setErr]      = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { pageCount } = usePdfMeta(file);
  const prog = useSimulatedProgress();
  const { addEntry, history, clearHistory } = useConversionHistory();

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setResult(null); setState("idle"); setErr(null); prog.reset();
  };
  const reset = () => { setFile(null); setResult(null); setState("idle"); setErr(null); prog.reset(); };

  const handleCompress = async () => {
    if (!file) return;
    setState("compressing"); setResult(null); setErr(null);
    prog.start();
    try {
      const data = await compressPdfRemote(file, targetKb);
      prog.finish();
      setResult(data); setState("done");
      addEntry({ toolSlug: "compress-pdf", toolName: "Compress PDF", inputName: file.name, outputName: `${baseName(file)}_compressed.pdf` });
    } catch (e) {
      prog.reset();
      setErr(e instanceof Error ? e.message : "Compression failed"); setState("error");
    }
  };

  const targetLabel = targetKb >= 1000 ? `${(targetKb/1000).toFixed(1)} MB` : `${targetKb} KB`;
  const outputName  = file ? `${baseName(file)}_compressed.pdf` : "compressed.pdf";
  const pct = Math.round(((targetKb - 50) / (2000 - 50)) * 100);

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>Compress PDF</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background:"linear-gradient(90deg,#7c3aed,#a855f7)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background:"linear-gradient(135deg,#7c3aed,#a855f7)" }}>
            <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 14h4v7H4zM10 9h4v12h-4zM16 4h4v17h-4z" />
            </svg>
          </div>
          <div className="tool-info">
            <h1>Compress PDF</h1>
            <span className="tool-badge" style={{ background:"rgba(124,58,237,0.1)",color:"#7c3aed" }}>
              <span style={{ width:7,height:7,borderRadius:"50%",background:"#7c3aed",flexShrink:0 }} />
              Server-side · Auto-purged 10 min
            </span>
            <p className="tool-desc">Reduce PDF size to a precise target. Processed via PyMuPDF — your file is auto-deleted within 10 minutes. Ideal for government portals and email attachments.</p>
          </div>
        </div>

        <div className="tool-body">
          {!file && (
            <div role="button" tabIndex={0} aria-label="Drop a PDF to compress"
              className={`lum-dropzone py-8 px-5 flex flex-col items-center text-center ${over?"is-over":""}`}
              onClick={() => inputRef.current?.click()}
              onKeyDown={e => e.key==="Enter" && inputRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={e => { e.preventDefault(); setOver(false); setFileInput(e.dataTransfer.files[0]??null); }}>
              <div className="w-11 h-11 rounded-2xl bg-white border border-violet-100 shadow-sm flex items-center justify-center text-violet-600 mb-3">
                <Upload size={20} strokeWidth={2.2} /></div>
              <p className="font-bold text-slate-800 text-sm">{over?"Drop PDF now!":"Drop a PDF or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">Single PDF — server compresses and returns a smaller version</p>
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
                <span className="tool-file-meta">{fmt(file.size)}</span>
                {pageCount > 0 && <span className="tool-file-pages">{pageCount}p</span>}
                <button className="tool-file-rm" onClick={reset}><X size={13}/></button>
              </div>
            </div>
          )}

          {file && state !== "done" && (
            <div className="tool-options">
              <div className="tool-slider-wrap">
                <div className="tool-slider-top">
                  <span>Target file size</span>
                  <span className="font-bold text-violet-600">Under {targetLabel}</span>
                </div>
                <input type="range" min={50} max={2000} step={50} value={targetKb}
                  onChange={e=>setTargetKb(Number(e.target.value))}
                  className="tool-slider"
                  style={{ background:`linear-gradient(to right,#7c3aed ${pct}%,#e2e8f0 ${pct}%)` }}
                  disabled={state==="compressing"} />
                <div className="tool-slider-minmax"><span>50 KB</span><span>2 MB</span></div>
              </div>
            </div>
          )}

          {state==="compressing" && (
            <div className="tool-progress">
              <div className="tool-progress-row">
                <span>{prog.label}</span>
                <span className="tool-progress-pct">{prog.pct}%</span>
              </div>
              <div className="tool-progress-track">
                <div className="tool-progress-fill pct-mode" style={{ width:`${prog.pct}%`, background:"linear-gradient(90deg,#7c3aed,#a855f7)" }} />
              </div>
            </div>
          )}

          {state==="error" && err && <div className="tool-err"><AlertCircle size={16}/>{err}</div>}

          {state==="done" && result && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Compression complete</span></div>
              <div className="tool-result-body">
                <div className="tool-stats">
                  <div className="tool-stat"><b>{fmt(result.original_bytes)}</b><small>Original</small></div>
                  <span className="tool-stat-arr">→</span>
                  <div className="tool-stat"><b style={{color:"#7c3aed"}}>{fmt(result.compressed_bytes)}</b><small>Compressed</small></div>
                  <span className="tool-saved">{result.saved_percent}% saved</span>
                </div>
                <div className="tool-result-btns">
                  <a href={getDownloadUrl(result.download_url)} download={outputName} className="tool-dl-btn">
                    <Download size={15}/> Download {outputName}
                  </a>
                  <button className="tool-ghost-btn" onClick={reset}>Compress another</button>
                </div>
              </div>
              <RelatedTools currentSlug="compress-pdf" />
            </div>
          )}

          {file && state !== "done" && (
            <button className="tool-cta" onClick={handleCompress} disabled={state==="compressing"}
              style={{ background:"linear-gradient(135deg,#7c3aed,#a855f7)" }}>
              {state==="compressing"?<><span className="tool-spinner"/>Compressing…</>:`Compress to under ${targetLabel} →`}
            </button>
          )}
          {!file && <button className="tool-cta" disabled style={{background:"linear-gradient(135deg,#7c3aed,#a855f7)"}}>Select a PDF to compress</button>}
          <p className="tool-priv">🔒 Processed via PyMuPDF. File auto-deleted from server within 10 minutes.</p>

          {history.filter(h => h.toolSlug === "compress-pdf").length > 0 && (
            <div className="tool-history">
              <div className="tool-history-header">
                <p className="tool-history-title">Recent compressions</p>
                <button className="tool-history-clear" onClick={clearHistory}>Clear</button>
              </div>
              {history.filter(h => h.toolSlug === "compress-pdf").slice(0, 4).map(h => (
                <div key={h.id} className="tool-history-row">
                  <div className="tool-history-icon">
                    <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"><path d="M4 14h4v7H4zM10 9h4v12h-4zM16 4h4v17h-4z"/></svg>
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
            {n:"1",c:"#7c3aed",t:"Upload PDF",d:"Drop any PDF. Sent over HTTPS to the server for processing."},
            {n:"2",c:"#a855f7",t:"Set target size",d:"Drag the slider to your required size limit — 50 KB up to 2 MB."},
            {n:"3",c:"#4f46e5",t:"Download & done",d:"PyMuPDF compresses images and streams. Original is deleted within 10 min."},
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
