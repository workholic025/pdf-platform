"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Scissors } from "lucide-react";
import CloudPickButtons from "@/components/CloudPickButtons";

type State = "idle" | "processing" | "done" | "error";
interface SplitResult { url: string; name: string; }
function fmt(b: number) { return b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

export default function SplitPdfPage() {
  const [file,      setFile]      = useState<File | null>(null);
  const [over,      setOver]      = useState(false);
  const [pageCount, setPageCount] = useState(0);
  const [ranges,    setRanges]    = useState("");
  const [results,   setResults]   = useState<SplitResult[]>([]);
  const [state,     setState]     = useState<State>("idle");
  const [err,       setErr]       = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setResults([]); setState("idle"); setErr(null);
  };
  const reset = () => { results.forEach(r => URL.revokeObjectURL(r.url)); setFile(null); setResults([]); setState("idle"); setErr(null); setPageCount(0); setRanges(""); };

  useEffect(() => {
    if (!file) { setPageCount(0); return; }
    const w = new Worker(new URL("@/workers/pdf.worker.ts", import.meta.url));
    w.onmessage = e => { w.terminate(); if (e.data.status === "success") setPageCount(e.data.pageCount); };
    w.onerror = () => w.terminate();
    file.arrayBuffer().then(buf => w.postMessage({ type: "INSPECT", file: buf }));
  }, [file]);

  const handleSplit = () => {
    if (!file) return;
    setState("processing"); setErr(null);
    const w = new Worker(new URL("@/workers/pdf.worker.ts", import.meta.url));
    w.onmessage = e => {
      w.terminate();
      if (e.data.status === "success") {
        const bn = baseName(file);
        const splits: SplitResult[] = (e.data.parts as ArrayBuffer[]).map((buf, i) => ({
          url: URL.createObjectURL(new Blob([buf], { type: "application/pdf" })),
          name: `${bn}_part${i + 1}.pdf`
        }));
        setResults(splits); setState("done");
      } else { setErr(e.data.message || "Failed"); setState("error"); }
    };
    w.onerror = () => { w.terminate(); setErr("Worker error"); setState("error"); };
    file.arrayBuffer().then(buf => w.postMessage({ type: "SPLIT", file: buf, ranges: ranges.trim() || undefined }));
  };

  const downloadAll = () => results.forEach(r => { const a = document.createElement("a"); a.href = r.url; a.download = r.name; a.click(); });

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>Split PDF</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#2563eb,#4f46e5)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#2563eb,#4f46e5)" }}>
            <Scissors size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>Split PDF</h1>
            <span className="tool-badge" style={{ background: "rgba(37,99,235,0.1)", color: "#2563eb" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#2563eb", flexShrink: 0 }} />
              Browser-only · Zero upload
            </span>
            <p className="tool-desc">Split by page ranges or extract individual pages. Leave blank to split every page. All local — zero upload.</p>
          </div>
        </div>
        <div className="tool-body">
          {!file && (
            <div role="button" tabIndex={0} className={`lum-dropzone py-8 px-5 flex flex-col items-center text-center ${over ? "is-over" : ""}`}
              onClick={() => inputRef.current?.click()}
              onKeyDown={e => e.key === "Enter" && inputRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={e => { e.preventDefault(); setOver(false); setFileInput(e.dataTransfer.files[0] ?? null); }}>
              <div className="w-11 h-11 rounded-2xl bg-white border border-indigo-100 shadow-sm flex items-center justify-center text-indigo-600 mb-3"><Upload size={20} strokeWidth={2.2} /></div>
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop PDF now!" : "Drop a PDF or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">Split into individual pages or by custom ranges</p>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 16 }} onClick={e => e.stopPropagation()}>
                <button type="button" onClick={e => { e.stopPropagation(); inputRef.current?.click(); }} className="lum-btn-primary text-xs px-5 py-2">Select File</button>
                <CloudPickButtons onFile={setFileInput} />
              </div>
              <input ref={inputRef} type="file" accept="application/pdf" className="hidden" onChange={e => setFileInput(e.target.files?.[0] ?? null)} onClick={e => e.stopPropagation()} />
            </div>
          )}
          {file && (
            <div className="tool-file-list">
              <div className="tool-file-row">
                <span className="tool-file-badge">PDF</span>
                <span className="tool-file-name">{file.name}</span>
                <span className="tool-file-meta">{fmt(file.size)}{pageCount > 0 && ` · ${pageCount} pages`}</span>
                <button className="tool-file-rm" onClick={reset}><X size={13} /></button>
              </div>
            </div>
          )}
          {file && state !== "done" && (
            <div className="tool-options">
              <span className="tool-opt-label">Split ranges (optional)</span>
              <input type="text" className="tool-input" value={ranges} onChange={e => setRanges(e.target.value)} placeholder={pageCount ? `e.g. 1-3, 4-${pageCount}` : "e.g. 1-3, 4-7, 8"} />
              <p className="text-xs text-slate-400 mt-1">Leave blank to split every page into separate files. Use commas to define multiple ranges.</p>
            </div>
          )}
          {state === "processing" && <div className="tool-progress"><div className="tool-progress-label"><span>Splitting PDF…</span></div><div className="tool-progress-track"><div className="tool-progress-fill indeterminate" /></div></div>}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && results.length > 0 && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Split into {results.length} file{results.length > 1 ? "s" : ""}</span></div>
              <div className="tool-result-body">
                <div className="tool-file-list mt-2">
                  {results.map(r => (
                    <div className="tool-file-row" key={r.url}>
                      <span className="tool-file-badge">PDF</span>
                      <span className="tool-file-name">{r.name}</span>
                      <a href={r.url} download={r.name} className="tool-icon-btn text-indigo-600 ml-auto"><Download size={14} /></a>
                    </div>
                  ))}
                </div>
                <div className="tool-result-btns mt-3">
                  {results.length > 1 && <button className="tool-dl-btn" onClick={downloadAll}><Download size={15} /> Download all ({results.length} files)</button>}
                  <button className="tool-ghost-btn" onClick={reset}>Split another</button>
                </div>
              </div>
            </div>
          )}
          {file && state !== "done" && <button className="tool-cta" onClick={handleSplit} disabled={state === "processing"}>{state === "processing" ? <><span className="tool-spinner" />Splitting…</> : "Split PDF →"}</button>}
          {!file && <button className="tool-cta" disabled>Select a PDF first</button>}
          <p className="tool-priv">🔒 Processed in-browser. No upload. No data retention.</p>
        </div>
      </div>
      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[{ n: "1", c: "#2563eb", t: "Upload PDF", d: "Drop any PDF. Everything stays local in your browser." }, { n: "2", c: "#4f46e5", t: "Define ranges", d: "Enter page ranges like '1-3, 4-7' or leave blank to split every page." }, { n: "3", c: "#7c3aed", t: "Download", d: "Download each part named after the original with _part1, _part2 suffix." }].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background: s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
