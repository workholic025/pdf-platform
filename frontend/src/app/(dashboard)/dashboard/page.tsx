"use client";

import ErrorNotice from "@/components/ErrorNotice";
import { useCallback, useEffect, useState, useRef, useMemo } from "react";
import Link from "next/link";
import {
  FileText, Zap, Shield, ArrowRight, TrendingUp, Grid3X3,
  Sparkles, Clock, Activity, ChevronRight, Merge, Scissors,
  Trash2, ArrowUpDown, LayoutGrid, RotateCw, Copy, Crop,
  Minimize2, Wrench, ScanLine, FileCheck, Camera, FilePlus,
  FileDown, FileSearch, FileBarChart2, Table2, Image,
  Globe, PenLine, Droplets, Hash, ClipboardList, PenTool,
  Lock, Unlock, EyeOff, GitCompare, FileSearch2, Languages,
  CheckCircle2, ImageIcon, Search, X, LogIn,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { authApi, dashApi, UsageStats, ActivityLog } from "@/lib/auth-api";
import { IMAGE_TOOLS } from "@/config/image-tools";
import ToolIcon from "@/components/ToolIcon";

// ── Tool-type icon (for top-tools row) ───────────────────────────────────────
function getToolIcon(slug: string) {
  if (slug.includes("merge"))                            return <Merge size={11} />;
  if (slug.includes("compress"))                         return <Minimize2 size={11} />;
  if (slug.includes("split"))                            return <Scissors size={11} />;
  if (slug.includes("ocr") || slug.includes("scan"))     return <ScanLine size={11} />;
  if (slug.includes("sign"))                             return <PenTool size={11} />;
  if (slug.includes("protect") || slug.includes("lock")) return <Lock size={11} />;
  if (slug.includes("word") || slug.includes("excel") ||
      slug.includes("convert") || slug.includes("pdf"))  return <FileText size={11} />;
  return <Zap size={11} />;
}

// ── Activity icon helper ──────────────────────────────────────────────────────
function getActivityIcon(action: string) {
  const a = action.toLowerCase();
  if (a.includes("login") || a.includes("sign_in")) return <LogIn size={12} />;
  if (a.includes("merge"))                           return <Merge size={12} />;
  if (a.includes("compress"))                        return <Minimize2 size={12} />;
  if (a.includes("ocr") || a.includes("scan"))       return <ScanLine size={12} />;
  if (a.includes("lock") || a.includes("protect"))   return <Lock size={12} />;
  if (a.includes("sign") || a.includes("esign"))     return <PenTool size={12} />;
  if (a.includes("convert") || a.includes("pdf"))    return <FileText size={12} />;
  return <Zap size={12} />;
}

// ── Relative timestamp ────────────────────────────────────────────────────────
function formatRelTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60_000);
  const h = Math.floor(diff / 3_600_000);
  const d = Math.floor(diff / 86_400_000);
  if (m  < 1)  return "Just now";
  if (m  < 60) return `${m}m ago`;
  if (h  < 24) return `${h}h ago`;
  if (d  <  7) return `${d}d ago`;
  return new Date(dateStr).toLocaleDateString("en", { month: "short", day: "numeric" });
}

// ── Animated counter ─────────────────────────────────────────────────────────
function CountUp({ to, duration = 1100 }: { to: number; duration?: number }) {
  const [val, setVal] = useState(0);
  const rafRef = useRef<number>(0);
  useEffect(() => {
    if (to === 0) { setVal(0); return; }
    let start: number | null = null;
    const step = (ts: number) => {
      if (!start) start = ts;
      const p = Math.min((ts - start) / duration, 1);
      setVal(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) { rafRef.current = requestAnimationFrame(step); }
    };
    rafRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafRef.current);
  }, [to, duration]);
  return <>{val}</>;
}

// ── Strict 2-color palette ────────────────────────────────────────────────────
const P = "#4f46e5"; // indigo  — primary
const S = "#7c3aed"; // violet  — secondary
const accent = (i: number) => i % 2 === 0 ? P : S;

// ── Tool groups (no per-group colors — computed at render) ────────────────────
const TOOL_GROUPS = [
  {
    id: "organize", label: "Organize", desc: "Rearrange, merge & manage",
    icon: <LayoutGrid size={16} />,
    tools: [
      { slug: "merge-pdf",     name: "Merge PDF",     icon: <Merge size={14} /> },
      { slug: "split-pdf",     name: "Split PDF",     icon: <Scissors size={14} /> },
      { slug: "remove-pages",  name: "Remove Pages",  icon: <Trash2 size={14} /> },
      { slug: "reorder-pages", name: "Reorder Pages", icon: <ArrowUpDown size={14} /> },
      { slug: "organize-pdf",  name: "Organize",      icon: <LayoutGrid size={14} /> },
      { slug: "rotate-pdf",    name: "Rotate PDF",    icon: <RotateCw size={14} /> },
      { slug: "copy-pdf",      name: "Copy PDF",      icon: <Copy size={14} /> },
      { slug: "crop-pdf",      name: "Crop PDF",      icon: <Crop size={14} /> },
    ],
  },
  {
    id: "optimize", label: "Optimize", desc: "Compress, repair & enhance",
    icon: <Zap size={16} />,
    tools: [
      { slug: "compress-pdf", name: "Compress PDF", icon: <Minimize2 size={14} /> },
      { slug: "repair-pdf",   name: "Repair PDF",   icon: <Wrench size={14} /> },
      { slug: "ocr-pdf",      name: "OCR PDF",      icon: <ScanLine size={14} /> },
      { slug: "pdf-to-pdfa",  name: "PDF/A",        icon: <FileCheck size={14} /> },
      { slug: "scan-to-pdf",  name: "Scan to PDF",  icon: <Camera size={14} /> },
    ],
  },
  {
    id: "to-pdf", label: "Convert → PDF", desc: "Any format to PDF",
    icon: <FilePlus size={16} />,
    tools: [
      { slug: "office-to-pdf",     name: "Office → PDF", icon: <FileText size={14} /> },
      { slug: "word-to-pdf",       name: "Word → PDF",   icon: <FilePlus size={14} /> },
      { slug: "powerpoint-to-pdf", name: "PPT → PDF",    icon: <FileBarChart2 size={14} /> },
      { slug: "excel-to-pdf",      name: "Excel → PDF",  icon: <Table2 size={14} /> },
      { slug: "jpg-to-pdf",        name: "JPG → PDF",    icon: <Image size={14} /> },
      { slug: "web-to-pdf",        name: "Web → PDF",    icon: <Globe size={14} /> },
    ],
  },
  {
    id: "from-pdf", label: "Convert → Other", desc: "PDF to any format",
    icon: <FileDown size={16} />,
    tools: [
      { slug: "pdf-to-word",       name: "PDF → Word",       icon: <FileText size={14} /> },
      { slug: "pdf-to-word-ocr",   name: "PDF → Word (OCR)", icon: <FileSearch size={14} /> },
      { slug: "pdf-to-powerpoint", name: "PDF → PPT",        icon: <FileBarChart2 size={14} /> },
      { slug: "pdf-to-excel",      name: "PDF → Excel",      icon: <Table2 size={14} /> },
      { slug: "pdf-to-excel-ocr",  name: "PDF → Excel (OCR)",icon: <FileSearch2 size={14} /> },
      { slug: "pdf-to-jpg",        name: "PDF → JPG",        icon: <Image size={14} /> },
      { slug: "pdf-to-markdown",   name: "PDF → Markdown",   icon: <FileDown size={14} /> },
    ],
  },
  {
    id: "edit", label: "Edit & Forms", desc: "Annotate, watermark & fill",
    icon: <PenLine size={16} />,
    tools: [
      { slug: "edit-pdf",         name: "Edit PDF",     icon: <PenLine size={14} /> },
      { slug: "watermark-pdf",    name: "Watermark",    icon: <Droplets size={14} /> },
      { slug: "add-page-numbers", name: "Page Numbers", icon: <Hash size={14} /> },
      { slug: "pdf-forms",        name: "PDF Forms",    icon: <ClipboardList size={14} /> },
    ],
  },
  {
    id: "security", label: "Security & Sign", desc: "Protect, sign & redact",
    icon: <Shield size={16} />,
    tools: [
      { slug: "esign-pdf",   name: "E-Sign PDF",  icon: <PenTool size={14} /> },
      { slug: "protect-pdf", name: "Protect PDF", icon: <Lock size={14} /> },
      { slug: "unlock-pdf",  name: "Unlock PDF",  icon: <Unlock size={14} /> },
      { slug: "redact-pdf",  name: "Redact PDF",  icon: <EyeOff size={14} /> },
    ],
  },
  {
    id: "extract", label: "Extract & Analyze", desc: "Compare, extract & translate",
    icon: <FileSearch size={16} />,
    tools: [
      { slug: "compare-pdf",   name: "Compare PDF",  icon: <GitCompare size={14} /> },
      { slug: "pdf-extract",   name: "Extract Text", icon: <FileSearch2 size={14} /> },
      { slug: "translate-pdf", name: "Translate PDF",icon: <Languages size={14} /> },
    ],
  },
];

const QUICK = [
  { href: "/merge-pdf",    label: "Merge PDF",  icon: <Merge size={18} /> },
  { href: "/compress-pdf", label: "Compress",   icon: <Minimize2 size={18} /> },
  { href: "/pdf-to-word",  label: "PDF → Word", icon: <FileText size={18} /> },
  { href: "/ocr-pdf",      label: "OCR PDF",    icon: <ScanLine size={18} /> },
  { href: "/esign-pdf",    label: "E-Sign",      icon: <PenTool size={18} /> },
  { href: "/protect-pdf",  label: "Protect",    icon: <Lock size={18} /> },
];

const IMG_GROUPS = [
  { id: "edit",    label: "Edit",     desc: "Resize, crop, rotate & watermark", slugs: ["resize-image","crop-image","rotate-image","watermark-image","photo-editor"] },
  { id: "convert", label: "Convert",  desc: "JPEG, PNG, WebP conversions",       slugs: ["convert-to-jpg","convert-from-jpg","html-to-image"] },
  { id: "enhance", label: "Enhance",  desc: "Compress, upscale & optimise",      slugs: ["compress-image","upscale-image"] },
  { id: "ai",      label: "AI Tools", desc: "Background removal & blur",         slugs: ["remove-background","blur-face"] },
  { id: "create",  label: "Create",   desc: "Memes and custom graphics",         slugs: ["meme-generator"] },
];

const totalTools = TOOL_GROUPS.reduce((s, g) => s + g.tools.length, 0);

// Flat list for search — computed once at module load
const ALL_TOOLS_FLAT = [
  ...TOOL_GROUPS.flatMap(g => g.tools.map(t => ({ name: t.name, slug: t.slug, cat: g.label }))),
  ...(IMAGE_TOOLS as Array<{ name: string; slug: string }>).map(t => ({ name: t.name, slug: t.slug, cat: "Image Tools" })),
];

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [usage,    setUsage]    = useState<UsageStats | null>(null);
  const [activity, setActivity] = useState<ActivityLog[]>([]);
  const [loading,  setLoading]  = useState(true);
  const revealRef    = useRef<(HTMLDivElement | null)[]>([]);
  const searchRef    = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showDrop,    setShowDrop]    = useState(false);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return ALL_TOOLS_FLAT.filter(t =>
      t.name.toLowerCase().includes(q) || t.slug.includes(q) || t.cat.toLowerCase().includes(q)
    ).slice(0, 8);
  }, [searchQuery]);

  // Ctrl+K / Cmd+K — focus search
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const [loadError, setLoadError] = useState(false);

  const loadDashboard = useCallback(() => {
    setLoading(true);
    setLoadError(false);
    Promise.allSettled([
      authApi.getUsage(),
      dashApi.getActivity(6),
    ]).then(([usageRes, activityRes]) => {
      if (usageRes.status    === "fulfilled") setUsage(usageRes.value);
      if (activityRes.status === "fulfilled") setActivity(activityRes.value);
      if (usageRes.status    === "rejected")  console.error("Usage fetch failed:", usageRes.reason);
      if (activityRes.status === "rejected")  console.error("Activity fetch failed:", activityRes.reason);
      if (usageRes.status === "rejected" || activityRes.status === "rejected") setLoadError(true);
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    // Wait until the auth context has finished reading from localStorage
    if (authLoading) return;
    loadDashboard();
  }, [authLoading, loadDashboard]);

  // Scroll-reveal with stagger for tool group cards + bottom cards
  useEffect(() => {
    const els = revealRef.current.filter(Boolean) as HTMLDivElement[];
    if (!els.length) return;
    const obs = new IntersectionObserver(
      entries => entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add("is-visible"); obs.unobserve(e.target); }
      }),
      { threshold: 0.06, rootMargin: "0px 0px -30px 0px" }
    );
    els.forEach(el => obs.observe(el));
    return () => obs.disconnect();
  }, [loading]);

  const topTools  = Object.entries(usage?.tasks_by_tool ?? {}).sort((a,b) => b[1]-a[1]).slice(0,5);
  const firstName = user?.full_name?.split(" ")[0] ?? user?.email?.split("@")[0] ?? "there";

  return (
    <div className="dp-wrap">
      {loadError && <ErrorNotice message="We couldn't load your usage and recent activity. Your files are safe — please try again." onRetry={loadDashboard} />}

      {/* ── Banner header ─────────────────────────────────── */}
      <div className="dp-banner">
        <div className="dp-banner-left">
          <div className="dp-banner-av-wrap">
            <div className="dp-banner-av">
              {user?.avatar_url
                ? <img src={user.avatar_url} alt="" className="dp-banner-av-img" />
                : <span className="dp-banner-av-txt">{firstName[0]?.toUpperCase()}</span>}
            </div>
          </div>
          <div className="dp-banner-text">
            <p className="dp-banner-greet">Welcome back</p>
            <h1 className="dp-banner-name">{firstName}</h1>
            <div className="dp-banner-sub">
              <span className="dp-banner-pill">
                <CheckCircle2 size={10} style={{ display:"inline", verticalAlign:"middle", marginRight:4 }} />
                {totalTools + IMAGE_TOOLS.length} Tools · 100% Free
              </span>
            </div>
          </div>
        </div>
        <div className="dp-banner-right">
          <Link href="/dashboard/billing/plans" className="dp-banner-cta">
            <Sparkles size={13} />
            Upgrade to Pro
            <ChevronRight size={12} />
          </Link>
        </div>
      </div>

      <div style={{ padding: "24px 28px 0" }}>

        {/* ── Stats ────────────────────────────────────────── */}
        <div className="dp-stats-row">
          {([
            { v: loading ? null : (usage?.total_tasks ?? 0),                                                              num: true,  label: "Conversions",  sub: "This month",    icon: <FileText size={17} /> },
            { v: loading ? null : Object.keys(usage?.tasks_by_tool ?? {}).length,                                         num: true,  label: "Tools Used",   sub: "Active",         icon: <Grid3X3 size={17} /> },
            { v: totalTools as (number | null),                                                                            num: true,  label: "Free Tools",   sub: "100% unlocked",  icon: <Zap size={17} /> },
            { v: loading ? null : (usage?.plan_tier ?? user?.plan_tier ?? "Free") as string | number | null, num: false, label: "Current Plan", sub: "Upgrade →",       icon: <Sparkles size={17} />, plan: true },
          ] as const).map((s, i) => (
            <div key={s.label}
              className={`dp-stat${(s as any).plan ? " dp-stat--plan" : ""}`}
              style={{ animationDelay: `${i * 80}ms`, "--sc": accent(i) } as React.CSSProperties}>
              <div className="dp-stat-head">
                <span className="dp-stat-lbl">{s.label}</span>
                <div className="dp-stat-ic">{s.icon}</div>
              </div>
              <div className="dp-stat-val">
                {s.v === null
                  ? <span className="dp-skel-inline" />
                  : <span className="dp-stat-num">
                      {s.num && typeof s.v === "number"
                        ? <CountUp to={s.v} duration={900 + i * 120} />
                        : s.v}
                    </span>}
              </div>
              <div className="dp-stat-sub">
                {(s as any).plan
                  ? <Link href="/dashboard/billing/plans" className="dp-stat-sub-link">{s.sub}</Link>
                  : s.sub}
              </div>
            </div>
          ))}
        </div>

        {/* ── Tool search (Ctrl+K) ─────────────────────────── */}
        <div className="dp-search-wrap">
          <div className="dp-search-box">
            <Search size={15} className="dp-search-ic" />
            <input
              ref={searchRef}
              className="dp-search-input"
              placeholder={`Search ${totalTools + IMAGE_TOOLS.length} tools…`}
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); setShowDrop(true); }}
              onFocus={() => { if (searchQuery) setShowDrop(true); }}
              onBlur={() => setTimeout(() => setShowDrop(false), 160)}
              onKeyDown={e => {
                if (e.key === "Escape") {
                  setSearchQuery(""); setShowDrop(false);
                  (e.target as HTMLInputElement).blur();
                }
              }}
            />
            {searchQuery
              ? <button className="dp-search-clear"
                  onMouseDown={e => { e.preventDefault(); setSearchQuery(""); setShowDrop(false); }}>
                  <X size={13} />
                </button>
              : <kbd className="dp-search-kbd">Ctrl+K</kbd>}
          </div>
          {showDrop && searchQuery.trim() && (
            <div className="dp-search-results">
              {searchResults.length === 0
                ? <div className="dp-search-empty">No tools match "{searchQuery}"</div>
                : searchResults.map(t => (
                    <Link key={t.slug} href={`/${t.slug}`} className="dp-search-result-item"
                      onMouseDown={() => { setSearchQuery(""); setShowDrop(false); }}>
                      <span className="dp-search-result-name">{t.name}</span>
                      <span className="dp-search-result-cat">{t.cat}</span>
                    </Link>
                  ))}
            </div>
          )}
        </div>

        {/* ── Quick launch ─────────────────────────────────── */}
        <div className="dp-section-title" style={{ animationDelay: "320ms" }}>
          <Activity size={15} className="dp-sec-ic" />
          <span>Quick Launch</span>
        </div>
        <div className="dp-quick-row">
          {QUICK.map((q, qi) => {
            const c = accent(qi);
            return (
              <Link key={q.href} href={q.href} className="dp-quick"
                style={{ "--qc": c, "--qb": `${c}18`, "--qi-delay": `${qi * 55}ms` } as React.CSSProperties}>
                <div className="dp-quick-ic" style={{ background: "transparent", boxShadow: "none" }}><ToolIcon slug={q.href.slice(1)} size={46} /></div>
                <span className="dp-quick-lbl">{q.label}</span>
                <ArrowRight size={12} className="dp-quick-arr" />
              </Link>
            );
          })}
        </div>

        {/* ── All PDF tools ─────────────────────────────────── */}
        <div className="dp-section-title" style={{ marginTop: 36, animationDelay: "400ms" }}>
          <Sparkles size={15} className="dp-sec-ic" />
          <span>All {totalTools} PDF Tools</span>
          <span className="dp-all-free-badge">
            <CheckCircle2 size={11} />
            100% Free
          </span>
        </div>

        <div className="dp-groups">
          {TOOL_GROUPS.map((g, gi) => {
            const c = accent(gi);
            return (
              <div key={g.id} className="dp-group-card dp-reveal"
                ref={el => { revealRef.current[gi] = el; }}
                style={{ transitionDelay: `${(gi % 2) * 70}ms` }}>
                <div className="dp-group-head">
                  <div className="dp-group-head-icon" style={{ color: c }}>{g.icon}</div>
                  <div>
                    <div className="dp-group-head-title">{g.label}</div>
                    <div className="dp-group-head-desc">{g.desc}</div>
                  </div>
                  <div className="dp-group-head-count">{g.tools.length}</div>
                </div>
                <div className="dp-tools-grid">
                  {g.tools.map(t => (
                    <Link key={t.slug} href={`/${t.slug}`} className="dp-tool-btn"
                      style={{ "--tc": c } as React.CSSProperties}>
                      <span className="dp-tool-ic" style={{ background: "transparent" }}><ToolIcon slug={t.slug} size={28} /></span>
                      <span className="dp-tool-nm">{t.name}</span>
                      <span className="dp-tool-free">FREE</span>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* ── Image Tools ───────────────────────────────────── */}
        <div style={{ marginTop: 32, marginBottom: 8 }}>
          <div className="dp-section-title" style={{ animationDelay: "500ms" }}>
            <ImageIcon size={15} className="dp-sec-ic" />
            <span>Image Tools</span>
            <span className="dp-all-free-badge">{IMAGE_TOOLS.length} tools</span>
          </div>
          <div className="dp-groups">
            {IMG_GROUPS.map((g, gi) => {
              const c = accent(gi);
              const idx = TOOL_GROUPS.length + gi;
              return (
                <div key={g.id} className="dp-group-card dp-reveal"
                  ref={el => { revealRef.current[idx] = el; }}
                  style={{ transitionDelay: `${(gi % 2) * 70}ms` }}>
                  <div className="dp-group-head">
                    <div className="dp-group-head-icon" style={{ color: c }}><ImageIcon size={16} /></div>
                    <div>
                      <div className="dp-group-head-title">{g.label}</div>
                      <div className="dp-group-head-desc">{g.desc}</div>
                    </div>
                    <div className="dp-group-head-count">{g.slugs.length}</div>
                  </div>
                  <div className="dp-tools-grid">
                    {g.slugs.map(slug => {
                      const tool = IMAGE_TOOLS.find(t => t.slug === slug);
                      return (
                        <Link key={slug} href={`/${slug}`} className="dp-tool-btn"
                          style={{ "--tc": c } as React.CSSProperties}>
                          <span className="dp-tool-ic" style={{ background: "transparent" }}><ToolIcon slug={slug} size={28} /></span>
                          <span className="dp-tool-nm">{tool?.name ?? slug}</span>
                          <span className="dp-tool-free">FREE</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Bottom: top tools + activity ─────────────────── */}
        <div className="dp-bottom">
          <div className="dp-bottom-card dp-reveal"
            ref={el => { revealRef.current[TOOL_GROUPS.length + IMG_GROUPS.length] = el; }}>
            <div className="dp-bottom-head">
              <TrendingUp size={15} style={{ color: P }} />
              <h3>Your Top Tools</h3>
            </div>
            {loading ? (
              <div className="dp-skels">{[1,2,3].map(i => <div key={i} className="dp-skel-row" />)}</div>
            ) : topTools.length === 0 ? (
              <div className="dp-empty">
                <FileText size={32} style={{ color:"#cbd5e1" }} />
                <p>No conversions yet</p>
                <Link href="/merge-pdf" className="dp-empty-link">Try Merge PDF →</Link>
              </div>
            ) : (
              topTools.map(([tool, count], i) => {
                const pct = Math.min(100, (count / (topTools[0]?.[1] ?? 1)) * 100);
                return (
                  <div key={tool} className="dp-top-row"
                    style={{ animationDelay: `${i * 60}ms` }}>
                    <span className={`dp-top-rank${i < 3 ? " dp-top-rank--top" : ""}`}>{i + 1}</span>
                    <div className="dp-top-tool-ic">{getToolIcon(tool)}</div>
                    <Link href={`/${tool}`} className="dp-top-name">{tool.replace(/-/g, " ")}</Link>
                    <div className="dp-top-bar-wrap">
                      <div className="dp-top-bar"
                        style={{ "--bar-w": `${pct}%`, "--bar-delay": `${i * 90 + 180}ms` } as React.CSSProperties} />
                    </div>
                    <div className="dp-top-cnt">
                      <span className="dp-top-cnt-num">{count}×</span>
                      <span className="dp-top-cnt-lbl">used</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="dp-bottom-card dp-reveal"
            ref={el => { revealRef.current[TOOL_GROUPS.length + IMG_GROUPS.length + 1] = el; }}
            style={{ transitionDelay: "80ms" }}>
            <div className="dp-bottom-head">
              <Clock size={15} style={{ color: S }} />
              <h3>Recent Activity</h3>
            </div>
            {loading ? (
              <div className="dp-skels">{[1,2,3].map(i => <div key={i} className="dp-skel-row" />)}</div>
            ) : activity.length === 0 ? (
              <div className="dp-empty">
                <Shield size={32} style={{ color:"#cbd5e1" }} />
                <p>No activity yet</p>
              </div>
            ) : (
              <div className="dp-timeline">
                {activity.map((a, ai) => (
                  <div key={a.id} className="dp-act-row"
                    style={{ animationDelay: `${ai * 50}ms` }}>
                    <div className={`dp-act-dot${ai === 0 ? " dp-act-dot--latest" : ""}`} />
                    <div className="dp-act-icon-badge">{getActivityIcon(a.action)}</div>
                    <div className="dp-act-body">
                      <span className="dp-act-label">{a.action.replace(/_/g, " ")}</span>
                      <span className="dp-act-desc">{a.description}</span>
                    </div>
                    <span className="dp-act-time">{formatRelTime(a.created_at)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>{/* /inner padding */}
    </div>
  );
}
