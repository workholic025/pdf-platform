"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, AlertCircle, Globe } from "lucide-react";
import { webToPdf, getDownloadUrl } from "@/lib/api-client";

type State = "idle" | "processing" | "done" | "error";

export default function WebToPdfPage() {
  const [url,   setUrl]   = useState("");
  const [state, setState] = useState<State>("idle");
  const [dlUrl, setDlUrl] = useState<string | null>(null);
  const [err,   setErr]   = useState<string | null>(null);

  const reset = () => { setUrl(""); setDlUrl(null); setState("idle"); setErr(null); };

  const handleConvert = async () => {
    if (!url.trim()) return;
    setState("processing"); setErr(null);
    try {
      const data = await webToPdf(url.trim());
      setDlUrl(getDownloadUrl(data.download_url));
      setState("done");
    } catch (e) { setErr(e instanceof Error ? e.message : "Conversion failed"); setState("error"); }
  };

  const urlHost = (() => { try { return new URL(url).hostname; } catch { return "webpage"; } })();
  const outputName = `${urlHost.replace(/[^a-z0-9]/gi, "_")}.pdf`;

  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>Web to PDF</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#10b981,#0ea5e9)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#10b981,#0ea5e9)" }}>
            <Globe size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>Web to PDF</h1>
            <span className="tool-badge" style={{ background: "rgba(16,185,129,0.1)", color: "#10b981" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#10b981", flexShrink: 0 }} />
              Server-side · Headless Chromium
            </span>
            <p className="tool-desc">Save any web page or URL as a full-fidelity PDF via headless Chromium. JavaScript rendered, all styles captured.</p>
          </div>
        </div>
        <div className="tool-body">
          <div className="tool-options">
            <span className="tool-opt-label">Web page URL</span>
            <input type="url" className="tool-input" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://example.com/article" disabled={state === "processing"} />
            <p className="text-xs text-slate-400 mt-1">Paste any public URL — the page will be fully rendered including JavaScript before capturing.</p>
          </div>
          {state === "processing" && <div className="tool-progress"><div className="tool-progress-label"><span>Loading and capturing page (may take 15–30s)…</span></div><div className="tool-progress-track"><div className="tool-progress-fill indeterminate" style={{ background: "linear-gradient(90deg,#10b981,#0ea5e9)" }} /></div></div>}
          {state === "error" && err && <div className="tool-err"><AlertCircle size={16} />{err}</div>}
          {state === "done" && dlUrl && (
            <div className="tool-result">
              <div className="tool-result-head"><span className="tool-result-check">✓</span><span>Web page captured as PDF</span></div>
              <div className="tool-result-body"><div className="tool-result-btns">
                <a href={dlUrl} download={outputName} className="tool-dl-btn"><Download size={15} /> Download {outputName}</a>
                <button className="tool-ghost-btn" onClick={reset}>Convert another URL</button>
              </div></div>
            </div>
          )}
          {state !== "done" && <button className="tool-cta" onClick={handleConvert} disabled={state === "processing" || !url.trim()} style={{ background: "linear-gradient(135deg,#10b981,#0ea5e9)" }}>{state === "processing" ? <><span className="tool-spinner" />Capturing…</> : "Capture as PDF →"}</button>}
          <p className="tool-priv">🔒 Rendered via headless Chromium on our server. Output PDF auto-deleted within 10 minutes.</p>
        </div>
      </div>
      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[{ n: "1", c: "#10b981", t: "Enter URL", d: "Paste any public URL — blog posts, articles, docs, landing pages." }, { n: "2", c: "#0ea5e9", t: "Chromium renders", d: "Headless Chromium loads the page, executes JavaScript, and applies all CSS." }, { n: "3", c: "#2563eb", t: "Download PDF", d: "Get a full-fidelity PDF of the rendered page." }].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background: s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
