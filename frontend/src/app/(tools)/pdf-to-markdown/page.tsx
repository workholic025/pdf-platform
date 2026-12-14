"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, FileCode } from "lucide-react";
import { pdfToMarkdown, getDownloadUrl } from "@/lib/api-client";
import CloudPickButtons from "@/components/CloudPickButtons";

type State = "idle" | "processing" | "done" | "error";
function fmt(b: number) { return b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

export default function PdfToMarkdownPage() {
  const [file,    setFile]    = useState<File | null>(null);
  const [over,    setOver]    = useState(false);
  const [state,   setState]   = useState<State>("idle");
  const [dlUrl,   setDlUrl]   = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [err,     setErr]     = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setDlUrl(null); setPreview(null); setState("idle"); setErr(null);
  };
  const reset = () => { setFile(null); setDlUrl(null); setPreview(null); setState("idle"); setErr(null); };

  const handleConvert = async () => {
    if (!file) return;
    setState("processing"); setErr(null);
    try {
      const data = await pdfToMarkdown(file);
      if (data.download_url) setDlUrl(getDownloadUrl(data.download_url));
      if (data.markdown_preview) setPreview(data.markdown_preview);
      setState("done");
    } catch (e) { setErr(e instanceof Error ? e.message : "Conversion failed"); setState("error"); }
  };

  const outputName = file ? `${baseName(file)}.md` : "document.md";

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>PDF to Markdown</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#0ea5e9,#4f46e5)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#0ea5e9,#4f46e5)" }}>
            <FileCode size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>PDF to Markdown</h1>
            <span className="tool-badge" style={{ background: "rgba(14,165,233,0.1)", color: "#0ea5e9" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#0ea5e9", flexShrink: 0 }} />
              Server-side · pymupdf4llm
            </span>
            <p className="tool-desc">Convert PDF content to clean, structured Markdown using pymupdf4llm. Perfect for feeding documents into LLMs or CMS systems.</p>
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
              <div className="w-11 h-11 rounded-2xl bg-white border border-sky-100 shadow-sm flex items-center justify-center text-sky-500 mb-3"><Upload size={20} strokeWidth={2.2} /></div>
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop PDF now!" : "Drop a PDF or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">Outputs clean .md with headings, lists, and code blocks</p>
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
                <span className="tool-file-meta">{fmt(file.size)}</span>
                <button className="tool-file-rm" onClick={reset}><X size={13} /></button>
              </div>
            </div>
          )}
          {state === "processing" && <div className="tool-progress"><div className="tool-progress-label"><span>Converting to Markdown…</span></div><div className="tool-progress-track"><div className="tool-progress-fill indeterminate" style={{ background: "linear-gradient(90deg,#0ea5e9,#4f46e5)" }} /></div></div>}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Converted to Markdown</span></div>
              <div className="tool-result-body">
                {preview && <div className="tool-text-out mb-3"><code style={{ whiteSpace: "pre-wrap", fontSize: "0.75rem" }}>{preview.slice(0, 600)}{preview.length > 600 ? "\n…" : ""}</code></div>}
                <div className="tool-result-btns">
                  {dlUrl && <a href={dlUrl} download={outputName} className="tool-dl-btn"><Download size={15} /> Download {outputName}</a>}
                  <button className="tool-ghost-btn" onClick={reset}>Convert another</button>
                </div>
              </div>
            </div>
          )}
          {file && state !== "done" && <button className="tool-cta" onClick={handleConvert} disabled={state === "processing"} style={{ background: "linear-gradient(135deg,#0ea5e9,#4f46e5)" }}>{state === "processing" ? <><span className="tool-spinner" />Converting…</> : "Convert to .md →"}</button>}
          {!file && <button className="tool-cta" disabled style={{ background: "linear-gradient(135deg,#0ea5e9,#4f46e5)" }}>Select a PDF first</button>}
          <p className="tool-priv">🔒 Processed via pymupdf4llm. File auto-deleted from server within 10 minutes.</p>
        </div>
      </div>
      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[{ n: "1", c: "#0ea5e9", t: "Upload PDF", d: "Drop any text-based PDF — reports, documentation, articles." }, { n: "2", c: "#4f46e5", t: "pymupdf4llm converts", d: "Headings, paragraphs, lists, and tables are converted to proper Markdown syntax." }, { n: "3", c: "#2563eb", t: "Download .md", d: "Get a clean Markdown file ready for Notion, GitHub, or LLM ingestion." }].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background: s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
