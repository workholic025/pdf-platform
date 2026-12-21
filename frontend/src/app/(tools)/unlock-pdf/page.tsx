"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Unlock } from "lucide-react";
import { unlockPdf, getDownloadUrl } from "@/lib/api-client";
import CloudPickButtons from "@/components/CloudPickButtons";

type State = "idle" | "processing" | "done" | "error";
function fmt(b: number) { return b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

export default function UnlockPdfPage() {
  const [file,     setFile]     = useState<File | null>(null);
  const [over,     setOver]     = useState(false);
  const [password, setPassword] = useState("");
  const [state,    setState]    = useState<State>("idle");
  const [dlUrl,    setDlUrl]    = useState<string | null>(null);
  const [err,      setErr]      = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null);
  };
  const reset = () => { setFile(null); setDlUrl(null); setState("idle"); setErr(null); setPassword(""); };

  const handleUnlock = async () => {
    if (!file || !password) return;
    setState("processing"); setErr(null);
    try {
      const data = await unlockPdf(file, password);
      setDlUrl(getDownloadUrl(data.download_url));
      setState("done");
    } catch (e) { setErr(e instanceof Error ? e.message : "Unlock failed — wrong password?"); setState("error"); }
  };

  const outputName = file ? `${baseName(file)}_unlocked.pdf` : "unlocked.pdf";

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>Unlock PDF</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#6366f1,#4f46e5)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#6366f1,#4f46e5)" }}>
            <Unlock size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>Unlock PDF</h1>
            <span className="tool-badge" style={{ background: "rgba(99,102,241,0.1)", color: "#6366f1" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#6366f1", flexShrink: 0 }} />
              Server-side · Auto-purged 10 min
            </span>
            <p className="tool-desc">Remove a known password from a PDF to restore full access. You must provide the correct password — this tool does not crack passwords.</p>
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
              <div className="w-11 h-11 rounded-2xl bg-white border border-amber-100 shadow-sm flex items-center justify-center text-amber-500 mb-3"><Upload size={20} strokeWidth={2.2} /></div>
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop PDF now!" : "Drop a password-protected PDF or click"}</p>
              <p className="text-xs text-slate-500 mt-1">Requires the correct password to unlock</p>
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
          {file && state !== "done" && (
            <div className="tool-options">
              <span className="tool-opt-label">PDF password</span>
              <input type="password" className="tool-input" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter the PDF password…" />
              <p className="text-xs text-slate-400 mt-1">This tool removes an encryption password you already know. It cannot crack unknown passwords.</p>
            </div>
          )}
          {state === "processing" && <div className="tool-progress"><div className="tool-progress-label"><span>Removing encryption…</span></div><div className="tool-progress-track"><div className="tool-progress-fill indeterminate" style={{ background: "linear-gradient(90deg,#6366f1,#4f46e5)" }} /></div></div>}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>PDF unlocked — password removed</span></div>
              <div className="tool-result-body"><div className="tool-result-btns">
                <a href={dlUrl} download={outputName} className="tool-dl-btn"><Download size={15} /> Download {outputName}</a>
                <button className="tool-ghost-btn" onClick={reset}>Unlock another</button>
              </div></div>
            </div>
          )}
          {file && state !== "done" && <button className="tool-cta" onClick={handleUnlock} disabled={state === "processing" || !password} style={{ background: "linear-gradient(135deg,#6366f1,#4f46e5)" }}>{state === "processing" ? <><span className="tool-spinner" />Unlocking…</> : "Unlock PDF →"}</button>}
          {!file && <button className="tool-cta" disabled style={{ background: "linear-gradient(135deg,#6366f1,#4f46e5)" }}>Select a protected PDF</button>}
          <p className="tool-priv">🔒 Processed via pikepdf. File auto-deleted from server within 10 minutes.</p>
        </div>
      </div>
      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[{ n: "1", c: "#6366f1", t: "Upload protected PDF", d: "Drop the password-protected PDF." }, { n: "2", c: "#4f46e5", t: "Enter password", d: "Provide the known password. pikepdf decrypts and strips protection." }, { n: "3", c: "#2563eb", t: "Download unlocked", d: "Get an open PDF with no password required to access." }].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background: s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
