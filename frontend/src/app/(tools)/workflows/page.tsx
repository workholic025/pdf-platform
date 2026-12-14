"use client";

import Link from "next/link";
import { Zap, ChevronRight } from "lucide-react";

const STEPS = [
  { icon: "📄", label: "Input PDF" },
  { icon: "🔧", label: "OCR" },
  { icon: "🗜️", label: "Compress" },
  { icon: "🔒", label: "Protect" },
  { icon: "📤", label: "Output" },
];

const TEMPLATES = [
  { name: "Scan → OCR → Compress", desc: "Deskew a scan, make it searchable, then compress.", steps: ["Scan to PDF", "OCR PDF", "Compress PDF"], color: "#7c3aed" },
  { name: "Word → PDF → Protect", desc: "Convert a Word document, then password-protect it.", steps: ["Word to PDF", "Protect PDF"], color: "#2563eb" },
  { name: "Merge → Watermark → Compress", desc: "Combine PDFs, stamp a watermark, then reduce size.", steps: ["Merge PDF", "Add Watermark", "Compress PDF"], color: "#f97316" },
  { name: "OCR → Extract → Markdown", desc: "Make a scan searchable then export its text as Markdown.", steps: ["OCR PDF", "PDF Extract", "PDF to Markdown"], color: "#10b981" },
];

export default function WorkflowsPage() {
  return (
    <main className="tool-page">
      <div className="tool-breadcrumb"><Link href="/">DoxPDF</Link><span>›</span><span>Automated Workflows</span></div>
      <div className="tool-shell">
        <div className="tool-accent-bar" style={{ background: "linear-gradient(90deg,#f97316,#7c3aed)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background: "linear-gradient(135deg,#f97316,#7c3aed)" }}>
            <Zap size={26} color="#fff" strokeWidth={2.2} />
          </div>
          <div className="tool-info">
            <h1>Automated Workflows</h1>
            <span className="tool-badge" style={{ background: "rgba(249,115,22,0.1)", color: "#f97316" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#f97316", flexShrink: 0 }} />
              Celery Pipeline · Coming Soon
            </span>
            <p className="tool-desc">Chain multiple PDF tools into automated repeatable pipelines. Run OCR → Compress → Protect in one click.</p>
          </div>
        </div>
        <div className="tool-body">
          <div className="rounded-xl border border-orange-100 bg-orange-50 p-5 mb-5">
            <div className="flex items-center gap-2 mb-2">
              <Zap size={16} className="text-orange-500" />
              <span className="font-semibold text-orange-700 text-sm">Workflows are under active development</span>
            </div>
            <p className="text-sm text-orange-600">The workflow builder will let you visually chain any combination of DoxPDF tools into a single automated pipeline — powered by Celery workers on the backend.</p>
          </div>

          <div className="mb-6">
            <h3 className="text-sm font-semibold text-slate-700 mb-3">Pipeline preview</h3>
            <div className="flex items-center gap-2 flex-wrap">
              {STEPS.map((s, i) => (
                <span key={i} className="flex items-center gap-2">
                  <span className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-100 shadow-sm text-sm font-medium text-slate-700">
                    <span>{s.icon}</span> {s.label}
                  </span>
                  {i < STEPS.length - 1 && <ChevronRight size={14} className="text-slate-300 flex-shrink-0" />}
                </span>
              ))}
            </div>
          </div>

          <h3 className="text-sm font-semibold text-slate-700 mb-3">Planned workflow templates</h3>
          <div className="grid gap-3">
            {TEMPLATES.map(t => (
              <div key={t.name} className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center" style={{ background: `${t.color}20` }}>
                  <Zap size={15} style={{ color: t.color }} />
                </div>
                <div className="flex-1">
                  <div className="font-semibold text-slate-800 text-sm">{t.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{t.desc}</div>
                  <div className="flex gap-1 mt-2 flex-wrap">
                    {t.steps.map((s, i) => (
                      <span key={i}>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-slate-50 border border-slate-100 text-slate-600">{s}</span>
                        {i < t.steps.length - 1 && <span className="text-xs text-slate-300 mx-1">→</span>}
                      </span>
                    ))}
                  </div>
                </div>
                <span className="text-xs text-slate-400 flex-shrink-0 mt-1">Soon</span>
              </div>
            ))}
          </div>

          <div className="mt-5 p-4 rounded-xl bg-gradient-to-r from-indigo-50 to-violet-50 border border-indigo-100">
            <p className="text-sm text-indigo-700 font-medium">Want this feature prioritized?</p>
            <p className="text-xs text-indigo-500 mt-1">Workflows will support batch processing, scheduled runs, and webhook notifications when complete.</p>
          </div>
          <p className="tool-priv">🔒 When available, all files in workflows will be auto-purged after pipeline completion.</p>
        </div>
      </div>
      <div className="tool-how">
        <h2 className="tool-how-title">How it will work</h2>
        <div className="tool-steps">
          {[{ n: "1", c: "#f97316", t: "Design pipeline", d: "Drag tools into a sequence — Merge → Watermark → Compress for example." }, { n: "2", c: "#7c3aed", t: "Upload files", d: "Drop your files and start the pipeline. Celery workers process each step." }, { n: "3", c: "#2563eb", t: "Download results", d: "Get all output files in a zip. Schedule to run again or save as a template." }].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background: s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );
}
