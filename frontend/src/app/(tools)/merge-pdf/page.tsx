"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, ArrowUp, ArrowDown } from "lucide-react";
import CloudPickButtons from "@/components/CloudPickButtons";
import RelatedTools from "@/components/RelatedTools";
import { useConversionHistory, timeAgo } from "@/hooks/useConversionHistory";

type State = "idle" | "merging" | "done" | "error";
function fmt(b: number) { return b < 1_048_576 ? `${(b/1024).toFixed(0)} KB` : `${(b/1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }
function fileKey(f: File) { return `${f.name}-${f.size}`; }

export default function MergePdfPage() {
  const [files,      setFiles]      = useState<File[]>([]);
  const [over,       setOver]       = useState(false);
  const [state,      setState]      = useState<State>("idle");
  const [dlUrl,      setDlUrl]      = useState<string | null>(null);
  const [err,        setErr]        = useState<string | null>(null);
  const [pageCounts, setPageCounts] = useState<Record<string, number>>({});
  const inputRef = useRef<HTMLInputElement>(null);

  const { addEntry, history, clearHistory } = useConversionHistory();

  // Run INSPECT for each newly added file to get page counts
  useEffect(() => {
    files.forEach(f => {
      const key = fileKey(f);
      if (pageCounts[key]) return;
      f.arrayBuffer().then(buf => {
        const w = new Worker(new URL("@/workers/pdf.worker.ts", import.meta.url));
        w.onmessage = e => {
          w.terminate();
          if (e.data?.status === "success" && e.data.pageCount) {
            setPageCounts(prev => ({ ...prev, [key]: e.data.pageCount }));
          }
        };
        w.onerror = () => w.terminate();
        w.postMessage({ type: "INSPECT", file: buf });
      });
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files]);

  const addFiles = (list: File[]) => {
    const pdfs = list.filter(f => f.type === "application/pdf");
    if (!pdfs.length) return;
    setFiles(p => [...p, ...pdfs]);
    setDlUrl(null); setState("idle"); setErr(null);
  };
  const remove = (i: number) => { setFiles(p => p.filter((_, idx) => idx !== i)); setDlUrl(null); setState("idle"); };
  const reset  = () => { setFiles([]); setDlUrl(null); setState("idle"); setErr(null); setPageCounts({}); };
  const moveUp   = (i: number) => setFiles(p => { const n=[...p]; [n[i-1],n[i]]=[n[i],n[i-1]]; return n; });
  const moveDown = (i: number) => setFiles(p => { if(i>=p.length-1) return p; const n=[...p]; [n[i],n[i+1]]=[n[i+1],n[i]]; return n; });

  const outputName = files.length ? `${baseName(files[0])}_merged.pdf` : "merged.pdf";

  const handleMerge = async () => {
    if (files.length < 2) return;
    setState("merging"); setErr(null);
    try {
      const buffers = await Promise.all(files.map(f => f.arrayBuffer()));
      const worker = new Worker(new URL("@/workers/pdf.worker.ts", import.meta.url));
      worker.onmessage = e => {
        worker.terminate();
        if (e.data.status === "success") {
          setDlUrl(URL.createObjectURL(new Blob([e.data.bytes], { type: "application/pdf" })));
          setState("done");
          addEntry({ toolSlug: "merge-pdf", toolName: "Merge PDF", inputName: `${files.length} files`, outputName });
        } else { setErr(e.data.message || "Merge failed"); setState("error"); }
      };
      worker.onerror = () => { worker.terminate(); setErr("Worker error"); setState("error"); };
      worker.postMessage({ type: "MERGE", files: buffers });
    } catch { setErr("Failed to read files."); setState("error"); }
  };

  const isMerging = state === "merging";
  const isDone    = state === "done";

  const totalPages = files.reduce((sum, f) => sum + (pageCounts[fileKey(f)] ?? 0), 0);

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb">
        <Link href="/">DoxPDF</Link><span>›</span><span>Merge PDF</span>
      </div>

      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#2563eb,#4f46e5)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#2563eb,#4f46e5)" }}>
            <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 6h16M4 10h16M4 14h16M4 18h7" />
            </svg>
          </div>
          <div className="tool-info">
            <h1>Merge PDF</h1>
            <span className="tool-badge" style={{ background:"rgba(37,99,235,0.1)", color:"#2563eb" }}>
              <span style={{ width:7,height:7,borderRadius:"50%",background:"#2563eb",flexShrink:0 }} />
              Browser-only · Zero upload
            </span>
            <p className="tool-desc">Combine multiple PDFs into one seamless file. All processing happens locally in your browser — files never leave your device.</p>
          </div>
        </div>

        <div className="tool-body">
          {/* Drop zone */}
          <div
            role="button" tabIndex={0} aria-label="Drop PDFs to merge"
            className={`lum-dropzone py-8 px-5 flex flex-col items-center text-center ${over ? "is-over" : ""}`}
            onClick={() => inputRef.current?.click()}
            onKeyDown={e => e.key === "Enter" && inputRef.current?.click()}
            onDragOver={e => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={e => { e.preventDefault(); setOver(false); addFiles(Array.from(e.dataTransfer.files)); }}
          >
            <div className="w-11 h-11 rounded-2xl bg-white border border-indigo-100 shadow-sm flex items-center justify-center text-indigo-600 mb-3">
              <Upload size={20} strokeWidth={2.2} />
            </div>
            <p className="font-bold text-slate-800 text-sm">{over ? "Drop PDFs now!" : "Drop PDFs here or click to browse"}</p>
            <p className="text-xs text-slate-500 mt-1">Select 2 or more PDF files to combine</p>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 16 }} onClick={e => e.stopPropagation()}>
              <button type="button" onClick={e => { e.stopPropagation(); inputRef.current?.click(); }}
                className="lum-btn-primary text-xs px-5 py-2">Select Files</button>
              <CloudPickButtons onFile={f => addFiles([f])} />
            </div>
            <input ref={inputRef} type="file" accept="application/pdf" multiple className="hidden"
              onChange={e => addFiles(Array.from(e.target.files || []))}
              onClick={e => e.stopPropagation()} />
          </div>

          {/* File list */}
          {files.length > 0 && (
            <div className="tool-file-list">
              <div className="tool-file-hdr">
                <span>
                  {files.length} file{files.length !== 1 ? "s" : ""} queued
                  {totalPages > 0 && <span style={{ color: "var(--lum-indigo)", fontWeight: 700, marginLeft: 6 }}>· {totalPages} pages total</span>}
                </span>
                <button className="tool-file-clr" onClick={reset}>Clear all</button>
              </div>
              {files.map((f, i) => {
                const pc = pageCounts[fileKey(f)];
                return (
                  <div key={`${f.name}-${i}`} className="tool-file-row" style={{ animationDelay: `${i*40}ms` }}>
                    <span className="tool-file-badge">PDF</span>
                    <span className="tool-file-name">{f.name}</span>
                    <span className="tool-file-meta">{fmt(f.size)}</span>
                    {pc && <span className="tool-file-pages">{pc}p</span>}
                    <div className="tool-page-card-actions">
                      <button className="tool-icon-btn" onClick={() => moveUp(i)} disabled={i===0} aria-label="Move up"><ArrowUp size={12}/></button>
                      <button className="tool-icon-btn" onClick={() => moveDown(i)} disabled={i===files.length-1} aria-label="Move down"><ArrowDown size={12}/></button>
                    </div>
                    <button className="tool-file-rm" onClick={e => { e.stopPropagation(); remove(i); }} aria-label="Remove">
                      <X size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Progress */}
          {isMerging && (
            <div className="tool-progress">
              <div className="tool-progress-label"><span>Merging locally…</span></div>
              <div className="tool-progress-track">
                <div className="tool-progress-fill indeterminate" />
              </div>
            </div>
          )}

          {/* Error */}
          {state === "error" && err && (
            <div className="tool-err"><AlertCircle size={16} />{err}</div>
          )}

          {/* Result */}
          {isDone && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head">
                <span className="tool-result-check">✓</span>
                <span>{files.length} PDFs merged into one file</span>
              </div>
              <div className="tool-result-body">
                <div className="tool-result-btns">
                  <a href={dlUrl} download={outputName} className="tool-dl-btn">
                    <Download size={15} /> Download {outputName}
                  </a>
                  <button className="tool-ghost-btn" onClick={reset}>Merge again</button>
                </div>
              </div>
              <RelatedTools currentSlug="merge-pdf" />
            </div>
          )}

          {/* CTA */}
          {!isDone && (
            <button className="tool-cta" onClick={handleMerge} disabled={files.length < 2 || isMerging}>
              {isMerging ? <><span className="tool-spinner" />Merging…</> :
               files.length === 0 ? "Select PDFs to merge" :
               files.length === 1 ? "Add 1 more PDF to continue" :
               `Merge ${files.length} PDFs →`}
            </button>
          )}

          <p className="tool-priv">🔒 Processed in-browser via Web Worker. No server upload. No data retention.</p>

          {history.filter(h => h.toolSlug === "merge-pdf").length > 0 && (
            <div className="tool-history">
              <div className="tool-history-header">
                <p className="tool-history-title">Recent merges</p>
                <button className="tool-history-clear" onClick={clearHistory}>Clear</button>
              </div>
              {history.filter(h => h.toolSlug === "merge-pdf").slice(0, 4).map(h => (
                <div key={h.id} className="tool-history-row">
                  <div className="tool-history-icon">
                    <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16M4 10h16M4 14h16M4 18h7"/></svg>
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
            { n:"1", c:"#2563eb", t:"Upload PDFs", d:"Drop 2+ PDFs into the zone. Files stay in your browser — nothing is uploaded." },
            { n:"2", c:"#4f46e5", t:"Arrange order", d:"Use ↑ ↓ arrows to put files in your desired merge order." },
            { n:"3", c:"#7c3aed", t:"Download result", d:"Click Merge and your browser combines the PDFs instantly. Download with original name." },
          ].map(s => (
            <div className="tool-step" key={s.n}>
              <div className="tool-step-n" style={{ background:s.c }}>{s.n}</div>
              <h3>{s.t}</h3><p>{s.d}</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
