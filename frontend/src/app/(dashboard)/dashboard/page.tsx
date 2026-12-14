"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FileText, Zap, Shield, ArrowRight, TrendingUp, Grid3X3,
  Sparkles, Clock, Activity, ChevronRight, Merge, Scissors,
  Trash2, ArrowUpDown, LayoutGrid, RotateCw, Copy, Crop,
  Minimize2, Wrench, ScanLine, FileCheck, Camera, FilePlus,
  FileDown, FileSearch, FileBarChart2, Table2, Image,
  Globe, PenLine, Droplets, Hash, ClipboardList, PenTool,
  Lock, Unlock, EyeOff, GitCompare, FileSearch2, Languages,
  CheckCircle2, Star,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { authApi, UsageStats, ActivityLog } from "@/lib/auth-api";

// ── 38 tools — all free ──────────────────────────────────────────────────────
const TOOL_GROUPS = [
  {
    id: "organize",
    label: "Organize",
    desc: "Rearrange, merge & manage",
    color: "#2563eb",
    grad: "linear-gradient(135deg,#2563eb,#3b82f6)",
    icon: <LayoutGrid size={16}/>,
    tools: [
      { slug: "merge-pdf",     name: "Merge PDF",     icon: <Merge size={14}/> },
      { slug: "split-pdf",     name: "Split PDF",     icon: <Scissors size={14}/> },
      { slug: "remove-pages",  name: "Remove Pages",  icon: <Trash2 size={14}/> },
      { slug: "reorder-pages", name: "Reorder Pages", icon: <ArrowUpDown size={14}/> },
      { slug: "organize-pdf",  name: "Organize",      icon: <LayoutGrid size={14}/> },
      { slug: "rotate-pdf",    name: "Rotate PDF",    icon: <RotateCw size={14}/> },
      { slug: "copy-pdf",      name: "Copy PDF",      icon: <Copy size={14}/> },
      { slug: "crop-pdf",      name: "Crop PDF",      icon: <Crop size={14}/> },
    ],
  },
  {
    id: "optimize",
    label: "Optimize",
    desc: "Compress, repair & enhance",
    color: "#7c3aed",
    grad: "linear-gradient(135deg,#7c3aed,#a855f7)",
    icon: <Zap size={16}/>,
    tools: [
      { slug: "compress-pdf", name: "Compress PDF",  icon: <Minimize2 size={14}/> },
      { slug: "repair-pdf",   name: "Repair PDF",    icon: <Wrench size={14}/> },
      { slug: "ocr-pdf",      name: "OCR PDF",       icon: <ScanLine size={14}/> },
      { slug: "pdf-to-pdfa",  name: "PDF/A",         icon: <FileCheck size={14}/> },
      { slug: "scan-to-pdf",  name: "Scan to PDF",   icon: <Camera size={14}/> },
    ],
  },
  {
    id: "to-pdf",
    label: "Convert → PDF",
    desc: "Any format to PDF",
    color: "#059669",
    grad: "linear-gradient(135deg,#059669,#10b981)",
    icon: <FilePlus size={16}/>,
    tools: [
      { slug: "office-to-pdf",     name: "Office → PDF",    icon: <FileText size={14}/> },
      { slug: "word-to-pdf",       name: "Word → PDF",      icon: <FilePlus size={14}/> },
      { slug: "powerpoint-to-pdf", name: "PPT → PDF",       icon: <FileBarChart2 size={14}/> },
      { slug: "excel-to-pdf",      name: "Excel → PDF",     icon: <Table2 size={14}/> },
      { slug: "jpg-to-pdf",        name: "JPG → PDF",       icon: <Image size={14}/> },
      { slug: "web-to-pdf",        name: "Web → PDF",       icon: <Globe size={14}/> },
    ],
  },
  {
    id: "from-pdf",
    label: "Convert → Other",
    desc: "PDF to any format",
    color: "#f59e0b",
    grad: "linear-gradient(135deg,#f59e0b,#fbbf24)",
    icon: <FileDown size={16}/>,
    tools: [
      { slug: "pdf-to-word",        name: "PDF → Word",       icon: <FileText size={14}/> },
      { slug: "pdf-to-word-ocr",    name: "PDF → Word (OCR)", icon: <FileSearch size={14}/> },
      { slug: "pdf-to-powerpoint",  name: "PDF → PPT",        icon: <FileBarChart2 size={14}/> },
      { slug: "pdf-to-excel",       name: "PDF → Excel",      icon: <Table2 size={14}/> },
      { slug: "pdf-to-excel-ocr",   name: "PDF → Excel (OCR)",icon: <FileSearch2 size={14}/> },
      { slug: "pdf-to-jpg",         name: "PDF → JPG",        icon: <Image size={14}/> },
      { slug: "pdf-to-markdown",    name: "PDF → Markdown",   icon: <FileDown size={14}/> },
    ],
  },
  {
    id: "edit",
    label: "Edit & Forms",
    desc: "Annotate, watermark & fill",
    color: "#db2777",
    grad: "linear-gradient(135deg,#db2777,#ec4899)",
    icon: <PenLine size={16}/>,
    tools: [
      { slug: "edit-pdf",         name: "Edit PDF",      icon: <PenLine size={14}/> },
      { slug: "watermark-pdf",    name: "Watermark",     icon: <Droplets size={14}/> },
      { slug: "add-page-numbers", name: "Page Numbers",  icon: <Hash size={14}/> },
      { slug: "pdf-forms",        name: "PDF Forms",     icon: <ClipboardList size={14}/> },
    ],
  },
  {
    id: "security",
    label: "Security & Sign",
    desc: "Protect, sign & redact",
    color: "#0891b2",
    grad: "linear-gradient(135deg,#0891b2,#06b6d4)",
    icon: <Shield size={16}/>,
    tools: [
      { slug: "esign-pdf",    name: "E-Sign PDF",    icon: <PenTool size={14}/> },
      { slug: "protect-pdf",  name: "Protect PDF",   icon: <Lock size={14}/> },
      { slug: "unlock-pdf",   name: "Unlock PDF",    icon: <Unlock size={14}/> },
      { slug: "redact-pdf",   name: "Redact PDF",    icon: <EyeOff size={14}/> },
    ],
  },
  {
    id: "extract",
    label: "Extract & Analyze",
    desc: "Compare, extract & translate",
    color: "#64748b",
    grad: "linear-gradient(135deg,#475569,#64748b)",
    icon: <FileSearch size={16}/>,
    tools: [
      { slug: "compare-pdf",  name: "Compare PDF",   icon: <GitCompare size={14}/> },
      { slug: "pdf-extract",  name: "Extract Text",  icon: <FileSearch2 size={14}/> },
      { slug: "translate-pdf",name: "Translate PDF", icon: <Languages size={14}/> },
    ],
  },
];

const QUICK = [
  { href: "/merge-pdf",    label: "Merge PDF",    color: "#2563eb", bg: "rgba(37,99,235,0.1)",   icon: <Merge size={18}/> },
  { href: "/compress-pdf", label: "Compress",     color: "#7c3aed", bg: "rgba(124,58,237,0.1)",  icon: <Minimize2 size={18}/> },
  { href: "/pdf-to-word",  label: "PDF → Word",   color: "#f59e0b", bg: "rgba(245,158,11,0.1)",  icon: <FileText size={18}/> },
  { href: "/ocr-pdf",      label: "OCR PDF",      color: "#059669", bg: "rgba(5,150,105,0.1)",   icon: <ScanLine size={18}/> },
  { href: "/esign-pdf",    label: "E-Sign",        color: "#db2777", bg: "rgba(219,39,119,0.1)",  icon: <PenTool size={18}/> },
  { href: "/protect-pdf",  label: "Protect",      color: "#0891b2", bg: "rgba(8,145,178,0.1)",   icon: <Lock size={18}/> },
];

const totalTools = TOOL_GROUPS.reduce((s, g) => s + g.tools.length, 0);

export default function DashboardPage() {
  const { user }                    = useAuth();
  const [usage,    setUsage]        = useState<UsageStats | null>(null);
  const [activity, setActivity]     = useState<ActivityLog[]>([]);
  const [loading,  setLoading]      = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("doxpdf_token");
    const base  = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
    Promise.all([
      authApi.getUsage(),
      fetch(`${base}/dashboard/activity?limit=6`, {
        headers: { Authorization: `Bearer ${token}` },
      }).then(r => r.ok ? r.json() : []),
    ])
      .then(([u, a]) => { setUsage(u); setActivity(a); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const topTools  = Object.entries(usage?.tasks_by_tool ?? {}).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const firstName = user?.full_name?.split(" ")[0] ?? user?.email?.split("@")[0] ?? "there";

  return (
    <div className="dp-wrap">

      {/* ── Hero banner ─────────────────────────────────────────── */}
      <div className="dp-hero">
        <div className="dp-hero-glow dp-hero-glow-1"/>
        <div className="dp-hero-glow dp-hero-glow-2"/>
        <div className="dp-hero-left">
          <div className="dp-hero-av">
            {user?.avatar_url
              ? <img src={user.avatar_url} alt="" className="dp-hero-av-img"/>
              : <span className="dp-hero-av-txt">{firstName[0]?.toUpperCase()}</span>}
          </div>
          <div>
            <p className="dp-hero-greet">Good day,</p>
            <h1 className="dp-hero-name">{firstName}</h1>
            <p className="dp-hero-sub">All {totalTools} tools are free — forever.</p>
          </div>
        </div>
        <div className="dp-hero-badges">
          <div className="dp-hero-badge">
            <CheckCircle2 size={14}/>
            <span>No sign-in needed for tools</span>
          </div>
          <div className="dp-hero-badge">
            <Star size={14}/>
            <span>500 MB free upload limit</span>
          </div>
          <Link href="/dashboard/billing/plans" className="dp-hero-cta">
            <Sparkles size={13}/>
            Upgrade for 2 GB
            <ChevronRight size={13}/>
          </Link>
        </div>
      </div>

      {/* ── Stats ───────────────────────────────────────────────── */}
      <div className="dp-stats-row">
        {[
          { v: loading ? null : (usage?.total_tasks ?? 0), label: "Conversions",  icon: <FileText size={20}/>,  color: "#4f46e5", bg: "#eef2ff" },
          { v: loading ? null : Object.keys(usage?.tasks_by_tool??{}).length, label: "Tools Used", icon: <Grid3X3 size={20}/>,  color: "#059669", bg: "#ecfdf5" },
          { v: totalTools,  label: "Free Tools",   icon: <Zap size={20}/>,      color: "#f59e0b", bg: "#fffbeb" },
          { v: loading ? null : (usage?.plan_tier ?? user?.plan_tier ?? "Free"), label: "Current Plan", icon: <Sparkles size={20}/>, color: "#7c3aed", bg: "#f5f3ff" },
        ].map((s, i) => (
          <div key={s.label} className="dp-stat" style={{ animationDelay:`${i*70}ms` }}>
            <div className="dp-stat-ic" style={{ background: s.bg, color: s.color }}>{s.icon}</div>
            <div className="dp-stat-body">
              <div className="dp-stat-val" style={{ color: s.color }}>
                {s.v === null ? <span className="dp-skel-inline"/> : <span className="dp-stat-num">{s.v}</span>}
              </div>
              <div className="dp-stat-lbl">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Quick launch ────────────────────────────────────────── */}
      <div className="dp-section-title">
        <Activity size={15} className="dp-sec-ic"/>
        <span>Quick Launch</span>
      </div>
      <div className="dp-quick-row">
        {QUICK.map(q => (
          <Link key={q.href} href={q.href} className="dp-quick" style={{"--qc":q.color,"--qb":q.bg} as React.CSSProperties}>
            <div className="dp-quick-ic">{q.icon}</div>
            <span className="dp-quick-lbl">{q.label}</span>
            <ArrowRight size={12} className="dp-quick-arr"/>
          </Link>
        ))}
      </div>

      {/* ── All 38 tools ────────────────────────────────────────── */}
      <div className="dp-section-title" style={{marginTop:36}}>
        <Sparkles size={15} className="dp-sec-ic" style={{color:"#f59e0b"}}/>
        <span>All {totalTools} Tools</span>
        <span className="dp-all-free-badge">
          <CheckCircle2 size={11}/>
          100% Free
        </span>
      </div>

      <div className="dp-groups">
        {TOOL_GROUPS.map((g, gi) => (
          <div key={g.id} className="dp-group-card" style={{ animationDelay:`${gi*40}ms` }}>
            {/* Card header */}
            <div className="dp-group-head" style={{ background: g.grad }}>
              <div className="dp-group-head-icon">{g.icon}</div>
              <div>
                <div className="dp-group-head-title">{g.label}</div>
                <div className="dp-group-head-desc">{g.desc}</div>
              </div>
              <div className="dp-group-head-count">{g.tools.length}</div>
            </div>
            {/* Tools grid */}
            <div className="dp-tools-grid">
              {g.tools.map(t => (
                <Link key={t.slug} href={`/${t.slug}`} className="dp-tool-btn" style={{"--tc":g.color} as React.CSSProperties}>
                  <span className="dp-tool-ic" style={{ background:`${g.color}15`, color: g.color }}>{t.icon}</span>
                  <span className="dp-tool-nm">{t.name}</span>
                  <span className="dp-tool-free">FREE</span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* ── Bottom: top tools + activity ────────────────────────── */}
      <div className="dp-bottom">

        <div className="dp-bottom-card">
          <div className="dp-bottom-head">
            <TrendingUp size={15} style={{color:"#4f46e5"}}/>
            <h3>Your Top Tools</h3>
          </div>
          {loading ? (
            <div className="dp-skels">{[1,2,3].map(i=><div key={i} className="dp-skel-row"/>)}</div>
          ) : topTools.length === 0 ? (
            <div className="dp-empty">
              <FileText size={32} style={{color:"#cbd5e1"}}/>
              <p>No conversions yet</p>
              <Link href="/merge-pdf" className="dp-empty-link">Try Merge PDF →</Link>
            </div>
          ) : (
            topTools.map(([tool, count], i) => (
              <div key={tool} className="dp-top-row">
                <span className="dp-top-rank">{i+1}</span>
                <Link href={`/${tool}`} className="dp-top-name">{tool.replace(/-/g," ")}</Link>
                <div className="dp-top-bar-wrap">
                  <div className="dp-top-bar" style={{ width:`${Math.min(100, (count / (topTools[0]?.[1] ?? 1)) * 100)}%` }}/>
                </div>
                <span className="dp-top-cnt">{count}×</span>
              </div>
            ))
          )}
        </div>

        <div className="dp-bottom-card">
          <div className="dp-bottom-head">
            <Clock size={15} style={{color:"#059669"}}/>
            <h3>Recent Activity</h3>
          </div>
          {loading ? (
            <div className="dp-skels">{[1,2,3].map(i=><div key={i} className="dp-skel-row"/>)}</div>
          ) : activity.length === 0 ? (
            <div className="dp-empty">
              <Shield size={32} style={{color:"#cbd5e1"}}/>
              <p>No activity yet</p>
            </div>
          ) : (
            activity.map(a => (
              <div key={a.id} className="dp-act-row">
                <span className="dp-act-dot"/>
                <div className="dp-act-body">
                  <span className="dp-act-label">{a.action.replace(/_/g," ")}</span>
                  <span className="dp-act-desc">{a.description}</span>
                </div>
                <span className="dp-act-time">{new Date(a.created_at).toLocaleDateString("en",{month:"short",day:"numeric"})}</span>
              </div>
            ))
          )}
        </div>

      </div>
    </div>
  );
}
