"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, PenTool } from "lucide-react";
import { esignPdf, getDownloadUrl } from "@/lib/api-client";

type State = "idle" | "processing" | "done" | "error";
function fmt(b: number) { return b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

export default function EsignPdfPage() {
  const [file,  setFile]  = useState<File | null>(null);
  const [sig,   setSig]   = useState<File | null>(null);
  const [page,  setPage]  = useState(1);
  const [over,  setOver]  = useState(false);
  const [state, setState] = useState<State>("idle");
  const [dlUrl, setDlUrl] = useState<string | null>(null);
  const [err,   setErr]   = useState<string | null>(null);
  const pdfRef = useRef<HTMLInputElement>(null);
  const sigRef = useRef<HTMLInputElement>(null);

  const reset = () => { setFile(null); setSig(null); setDlUrl(null); setState("idle"); setErr(null); };

  const handleSign = async () => {
    if (!file || !sig) return;
    setState("processing"); setErr(null);
    try {
      const data = await esignPdf(file, sig, page);
      setDlUrl(getDownloadUrl(data.download_url));
      setState("done");
    } catch (e) { setErr(e instanceof Error ? e.message : "Signing failed"); setState("error"); }
  };

  const outputName = file ? `${baseName(file)}_signed.pdf` : "signed.pdf";

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>Sign PDF</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#059669,#0ea5e9)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#059669,#0ea5e9)" }}>
            <PenTool size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>Sign PDF (Visual)</h1>
            <span className="tool-badge" style={{ background: "rgba(5,150,105,0.1)", color: "#059669" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#059669", flexShrink: 0 }} />
              Server-side · pyHanko
            </span>
            <p className="tool-desc">Add a visual signature image to your PDF. Upload your signature as a PNG/JPG and choose the page. Processed via pyHanko.</p>
          </div>
        </div>
        <div className="tool-body">
          <div className="grid grid-cols-1 gap-4" style={{ gridTemplateColumns: "1fr 1fr" }}>
            <div>
              <span className="tool-opt-label">PDF to sign</span>
              {!file ? (
                <div role="button" tabIndex={0} className={`lum-dropzone py-6 px-4 flex flex-col items-center text-center ${over ? "is-over" : ""}`}
                  onClick={() => pdfRef.current?.click()}
                  onDragOver={e => { e.preventDefault(); setOver(true); }}
                  onDragLeave={() => setOver(false)}
                  onDrop={e => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f?.type === "application/pdf") setFile(f); }}>
                  <Upload size={18} className="text-slate-400 mb-2" />
                  <p className="text-xs text-slate-500">Drop PDF or click</p>
                  <input ref={pdfRef} type="file" accept="application/pdf" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) setFile(f); }} />
                </div>
              ) : (
                <div className="tool-file-row mt-1">
                  <span className="tool-file-badge">PDF</span>
                  <span className="tool-file-name">{file.name}</span>
                  <span className="tool-file-meta">{fmt(file.size)}</span>
                  <button className="tool-file-rm" onClick={() => setFile(null)}><X size={13} /></button>
                </div>
              )}
            </div>
            <div>
              <span className="tool-opt-label">Signature image</span>
              {!sig ? (
                <div role="button" tabIndex={0} className="lum-dropzone py-6 px-4 flex flex-col items-center text-center"
                  onClick={() => sigRef.current?.click()}>
                  <Upload size={18} className="text-slate-400 mb-2" />
                  <p className="text-xs text-slate-500">Drop PNG/JPG or click</p>
                  <input ref={sigRef} type="file" accept="image/png,image/jpeg" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) setSig(f); }} />
                </div>
              ) : (
                <div className="tool-file-row mt-1">
                  <span className="tool-file-badge" style={{ background: "rgba(5,150,105,0.1)", color: "#059669" }}>SIG</span>
                  <span className="tool-file-name">{sig.name}</span>
                  <span className="tool-file-meta">{fmt(sig.size)}</span>
                  <button className="tool-file-rm" onClick={() => setSig(null)}><X size={13} /></button>
                </div>
              )}
            </div>
          </div>
          {file && state !== "done" && (
            <div className="tool-options mt-3">
              <span className="tool-opt-label">Place signature on page</span>
              <input type="number" min={1} className="tool-input" value={page} onChange={e => setPage(Number(e.target.value))} placeholder="1" />
            </div>
          )}
          {state === "processing" && <div className="tool-progress"><div className="tool-progress-label"><span>Applying signature…</span></div><div className="tool-progress-track"><div className="tool-progress-fill indeterminate" style={{ background: "linear-gradient(90deg,#059669,#0ea5e9)" }} /></div></div>}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>PDF signed successfully</span></div>
              <div className="tool-result-body"><div className="tool-result-btns">
                <a href={dlUrl} download={outputName} className="tool-dl-btn"><Download size={15} /> Download {outputName}</a>
                <button className="tool-ghost-btn" onClick={reset}>Sign another</button>
              </div></div>
            </div>
          )}
          {(file || sig) && state !== "done" && <button className="tool-cta" onClick={handleSign} disabled={state === "processing" || !file || !sig} style={{ background: "linear-gradient(135deg,#059669,#0ea5e9)" }}>{state === "processing" ? <><span className="tool-spinner" />Signing…</> : "Sign PDF →"}</button>}
          {!file && !sig && <button className="tool-cta" disabled style={{ background: "linear-gradient(135deg,#059669,#0ea5e9)" }}>Upload PDF and signature</button>}
          <p className="tool-priv">🔒 Processed via pyHanko. Files auto-deleted from server within 10 minutes.</p>
        </div>
      </div>
      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[{ n: "1", c: "#059669", t: "Upload PDF + signature", d: "Drop the PDF and your signature PNG/JPG." }, { n: "2", c: "#0ea5e9", t: "Choose page", d: "Select which page to stamp your signature on." }, { n: "3", c: "#2563eb", t: "Download signed PDF", d: "pyHanko embeds the signature and returns the signed PDF." }].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background: s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
