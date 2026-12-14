"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Upload, X, Download, AlertCircle, Lock } from "lucide-react";
import { protectPdf, getDownloadUrl } from "@/lib/api-client";
import CloudPickButtons from "@/components/CloudPickButtons";

type State = "idle" | "processing" | "done" | "error";
function fmt(b: number) { return b < 1_048_576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1_048_576).toFixed(1)} MB`; }
function baseName(f: File) { return f.name.replace(/\.[^/.]+$/, ""); }

export default function ProtectPdfPage() {
  const [file,     setFile]     = useState<File | null>(null);
  const [over,     setOver]     = useState(false);
  const [password, setPassword] = useState("");
  const [confirm,  setConfirm]  = useState("");
  const [state,    setState]    = useState<State>("idle");
  const [dlUrl,    setDlUrl]    = useState<string | null>(null);
  const [err,      setErr]      = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const setFileInput = (f: File | null) => {
    if (!f || f.type !== "application/pdf") return;
    setFile(f); setDlUrl(null); setState("idle"); setErr(null);
  };
  const reset = () => { setFile(null); setDlUrl(null); setState("idle"); setErr(null); setPassword(""); setConfirm(""); };

  const handleProtect = async () => {
    if (!file || !password) return;
    if (password !== confirm) { setErr("Passwords do not match."); return; }
    setState("processing"); setErr(null);
    try {
      const data = await protectPdf(file, password);
      setDlUrl(getDownloadUrl(data.download_url));
      setState("done");
    } catch (e) { setErr(e instanceof Error ? e.message : "Protection failed"); setState("error"); }
  };

  const outputName = file ? `${baseName(file)}_protected.pdf` : "protected.pdf";
  const passwordsMatch = password && confirm && password === confirm;

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>Protect PDF</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#059669,#2563eb)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#059669,#2563eb)" }}>
            <Lock size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>Protect PDF (AES-256)</h1>
            <span className="tool-badge" style={{ background: "rgba(5,150,105,0.1)", color: "#059669" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#059669", flexShrink: 0 }} />
              Server-side · pikepdf Encrypted
            </span>
            <p className="tool-desc">Encrypt PDFs with AES-256 passwords using pikepdf. Set both open and owner passwords with full permission controls.</p>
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
              <div className="w-11 h-11 rounded-2xl bg-white border border-green-100 shadow-sm flex items-center justify-center text-green-600 mb-3"><Upload size={20} strokeWidth={2.2} /></div>
              <p className="font-bold text-slate-800 text-sm">{over ? "Drop PDF now!" : "Drop a PDF or click to browse"}</p>
              <p className="text-xs text-slate-500 mt-1">AES-256 encryption with password protection</p>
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
              <div className="flex gap-3">
                <div className="flex-1">
                  <span className="tool-opt-label">Password</span>
                  <input type="password" className="tool-input" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter password…" />
                </div>
                <div className="flex-1">
                  <span className="tool-opt-label">Confirm password</span>
                  <input type="password" className={`tool-input ${confirm && !passwordsMatch ? "border-rose-400" : ""}`} value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Repeat password…" />
                </div>
              </div>
              {confirm && !passwordsMatch && <p className="text-xs text-rose-500 mt-1">Passwords do not match.</p>}
              {passwordsMatch && <p className="text-xs text-green-600 mt-1">✓ Passwords match</p>}
            </div>
          )}
          {state === "processing" && <div className="tool-progress"><div className="tool-progress-label"><span>Encrypting PDF…</span></div><div className="tool-progress-track"><div className="tool-progress-fill indeterminate" style={{ background: "linear-gradient(90deg,#059669,#2563eb)" }} /></div></div>}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>PDF encrypted with AES-256</span></div>
              <div className="tool-result-body"><div className="tool-result-btns">
                <a href={dlUrl} download={outputName} className="tool-dl-btn"><Download size={15} /> Download {outputName}</a>
                <button className="tool-ghost-btn" onClick={reset}>Protect another</button>
              </div></div>
            </div>
          )}
          {file && state !== "done" && <button className="tool-cta" onClick={handleProtect} disabled={state === "processing" || !passwordsMatch} style={{ background: "linear-gradient(135deg,#059669,#2563eb)" }}>{state === "processing" ? <><span className="tool-spinner" />Encrypting…</> : "Encrypt PDF →"}</button>}
          {!file && <button className="tool-cta" disabled style={{ background: "linear-gradient(135deg,#059669,#2563eb)" }}>Select a PDF first</button>}
          <p className="tool-priv">🔒 Encrypted via pikepdf (AES-256). File auto-deleted from server within 10 minutes.</p>
        </div>
      </div>
      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[{ n: "1", c: "#059669", t: "Upload PDF", d: "Drop any PDF. Sent securely over HTTPS." }, { n: "2", c: "#2563eb", t: "Set password", d: "Enter a strong password. pikepdf encrypts with AES-256-CBC." }, { n: "3", c: "#4f46e5", t: "Download protected", d: "Anyone opening the PDF will need your password." }].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background: s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
