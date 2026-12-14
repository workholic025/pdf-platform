"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { ACTIVE_TOOLS, PdfToolItem } from "@/config/tools";
import { ChevronDown, LogIn, Menu, X } from "lucide-react";

const CATEGORIES: Array<"ALL" | PdfToolItem["category"]> = [
  "ALL",
  "ORGANIZE",
  "OPTIMIZE",
  "CONVERT TO PDF",
  "CONVERT FROM PDF",
  "EDIT & FORMS",
  "SECURITY & SIGN",
  "EXTRACT & WORKFLOW",
];

const KEEP: Record<string, string> = { pdf: "PDF", ocr: "OCR", to: "to", and: "and" };
const titleFromSlug = (slug: string) =>
  slug
    .split("-")
    .map((w) => KEEP[w] ?? w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

const formatCategory = (s: string) => {
  if (s === "ALL") return "All Tools";
  const t = s.toLowerCase().replace(/\bpdf\b/g, "PDF");
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/* ------------------------------------------------------------------ */
/* Showcase Operations                                                  */
/* ------------------------------------------------------------------ */
const OPERATIONS = [
  {
    id: "merge",
    label: "Merge PDFs",
    slug: "merge-pdf",
    badge: "Organize",
    accent: "#2563eb",
    desc: "Combine multiple PDF files into one seamless, ordered document locally.",
  },
  {
    id: "compress",
    label: "Smart Lossless Compression",
    slug: "compress-pdf",
    badge: "Optimize",
    accent: "#4f46e5",
    desc: "Shrink PDF file sizes by up to 62% while preserving crisp vector text.",
  },
  {
    id: "convert",
    label: "Universal Format Convert",
    slug: "pdf-to-word",
    badge: "Convert",
    accent: "#0ea5e9",
    desc: "Transform PDFs into editable Word, Excel, JPG, or HTML in seconds.",
  },
  {
    id: "ocr",
    label: "Multi-Language OCR",
    slug: "ocr-pdf",
    badge: "AI Vision",
    accent: "#7c3aed",
    desc: "Turn scanned documents into searchable text in English, Hindi & Marathi.",
  },
  {
    id: "sign",
    label: "Sign & Certify",
    slug: "sign-pdf",
    badge: "Security",
    accent: "#10b981",
    desc: "Apply PKCS#12 cryptographic digital signatures with full audit trails.",
  },
];

const POPULAR_STUDIOS = [
  {
    tag: "ORGANIZE",
    tagBg: "#eff6ff",
    tagColor: "#2563eb",
    title: "Merge & Split Studio",
    desc: "Combine reports, reorder pages, or extract individual sheets with zero upload.",
    slug: "merge-pdf",
  },
  {
    tag: "OPTIMIZE",
    tagBg: "#fff1f2",
    tagColor: "#e11d48",
    title: "PDF Compressor",
    desc: "Perceptual encoding shrinks heavy PDFs to exact target sizes with clarity intact.",
    slug: "compress-pdf",
  },
  {
    tag: "CONVERT",
    tagBg: "#eef2ff",
    tagColor: "#4f46e5",
    title: "Document Flow",
    desc: "Convert PDF to DOCX, XLSX, PPTX, or HTML with preserved typography & layout.",
    slug: "pdf-to-word",
  },
  {
    tag: "AI VISION",
    tagBg: "#f5f3ff",
    tagColor: "#7c3aed",
    title: "3-Language OCR",
    desc: "Extract selectable, searchable text from scans in English, Hindi, and Marathi.",
    slug: "ocr-pdf",
  },
  {
    tag: "SECURITY",
    tagBg: "#ecfdf5",
    tagColor: "#059669",
    title: "Sign & Certify",
    desc: "Draw signatures or apply PKCS#12 certificates with verifiable audit trails.",
    slug: "sign-pdf",
  },
  {
    tag: "PROTECT",
    tagBg: "#fffbeb",
    tagColor: "#d97706",
    title: "Encrypt & Unlock",
    desc: "Lock sensitive documents with AES-256 passwords or remove restrictions fast.",
    slug: "protect-pdf",
  },
  {
    tag: "IMAGES",
    tagBg: "#f0f9ff",
    tagColor: "#0284c7",
    title: "PDF ↔ Image Engine",
    desc: "Render crisp high-DPI JPG/PNG pages or compile images into a single PDF.",
    slug: "pdf-to-jpg",
  },
  {
    tag: "FORMS",
    tagBg: "#fdf2f8",
    tagColor: "#db2777",
    title: "Edit & Fill Forms",
    desc: "Annotate, fill interactive AcroForms, stamp watermarks, and number pages.",
    slug: "edit-pdf",
  },
];

const FAQS = [
  {
    q: "Are my uploaded PDF files private and secure?",
    a: "Yes. Everyday tools (merge, split, rotate, organize) run 100% inside your browser so your files never leave your device. Heavy server jobs use TLS 1.3 encryption and auto-purge files within 10 minutes.",
  },
  {
    q: "Which languages does DoxPDF OCR support?",
    a: "DoxPDF OCR natively supports English, Hindi (Devanagari), and Marathi, converting scanned pages into clean, searchable, copy-able PDFs.",
  },
  {
    q: "Do I need an account or credit card to use the tools?",
    a: "No. All 38 core PDF tools work immediately without an account. Creating a free account unlocks your signature vault, audit logs, and synced privacy settings.",
  },
  {
    q: "Does compression reduce text sharpness or vector quality?",
    a: "No. Our optimizer targets embedded raster images and redundant metadata while keeping vector text, fonts, and line art razor sharp.",
  },
  {
    q: "Can I process multiple PDF files in a single batch?",
    a: "Yes. Drop multiple files directly into the workspace queue to merge, compress, or convert in one streamlined workflow.",
  },
];

/* ------------------------------------------------------------------ */
/* Animated Operation Visuals                                           */
/* ------------------------------------------------------------------ */
function OpVisual({ id }: { id: string }) {
  if (id === "merge") {
    return (
      <div className="flex flex-col items-center gap-4 w-full max-w-md">
        <div className="flex items-center justify-center gap-3">
          {["Q1.pdf", "Q2.pdf", "Q3.pdf"].map((name, idx) => (
            <div
              key={name}
              className="w-20 h-24 rounded-xl bg-white border border-indigo-200/80 shadow-sm flex flex-col justify-between p-2.5 lum-hero-enter-1"
              style={{ animationDelay: `${idx * 100}ms` }}
            >
              <div className="space-y-1.5">
                <div className="h-1.5 w-full rounded bg-slate-200" />
                <div className="h-1.5 w-3/4 rounded bg-slate-200" />
                <div className="h-1.5 w-5/6 rounded bg-slate-100" />
              </div>
              <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded text-center">
                {name}
              </span>
            </div>
          ))}
        </div>
        <div className="text-indigo-400 text-lg font-bold">↓</div>
        <div className="px-5 py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-indigo-500/25 flex items-center gap-3 lum-hero-enter-3">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-300" />
          <span className="text-sm font-semibold">Combined_Report.pdf</span>
          <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full">3 → 1</span>
        </div>
      </div>
    );
  }

  if (id === "compress") {
    return (
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Original</p>
            <p className="text-xl font-bold text-slate-400 line-through">8.40 MB</p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-600 border border-emerald-200">
            -62% Saved
          </span>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-500">Optimized</p>
            <p className="text-xl font-bold text-indigo-600">3.18 MB</p>
          </div>
        </div>
        <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden p-0.5">
          <div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-violet-600 lum-compress-bar-anim" />
        </div>
        <p className="text-xs text-slate-500 mt-3 text-center">
          Vector fonts preserved • Zero visible quality loss
        </p>
      </div>
    );
  }

  if (id === "convert") {
    const fmts = [
      { ext: "DOCX", color: "text-blue-600 bg-blue-50 border-blue-200" },
      { ext: "XLSX", color: "text-emerald-600 bg-emerald-50 border-emerald-200" },
      { ext: "JPG", color: "text-violet-600 bg-violet-50 border-violet-200" },
      { ext: "HTML", color: "text-amber-600 bg-amber-50 border-amber-200" },
    ];
    return (
      <div className="flex items-center gap-5 w-full max-w-md justify-center">
        <div className="w-24 h-28 rounded-2xl bg-white border border-rose-200 shadow-sm p-3 flex flex-col justify-between">
          <div className="space-y-1.5">
            <div className="h-2 w-full rounded bg-rose-100" />
            <div className="h-2 w-4/5 rounded bg-slate-100" />
            <div className="h-2 w-2/3 rounded bg-slate-100" />
          </div>
          <span className="text-xs font-bold text-rose-600 bg-rose-50 py-1 rounded-lg text-center">
            PDF
          </span>
        </div>
        <div className="flex flex-col items-center gap-1 text-indigo-500">
          <div className="w-10 h-10 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center font-bold">
            ⇄
          </div>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Instant</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {fmts.map((f, idx) => (
            <div
              key={f.ext}
              className={`px-4 py-2.5 rounded-xl border text-xs font-bold shadow-xs lum-hero-enter-1 ${f.color}`}
              style={{ animationDelay: `${idx * 90}ms` }}
            >
              .{f.ext}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (id === "ocr") {
    return (
      <div className="flex flex-col items-center gap-4">
        <div className="relative w-52 h-56 rounded-2xl bg-white border border-violet-200 shadow-md p-5 overflow-hidden">
          <div
            className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-violet-500 to-transparent lum-ocr-beam"
            style={{ boxShadow: "0 0 12px 2px rgba(124,58,237,0.45)" }}
          />
          <div className="space-y-3 mt-2">
            {[100, 82, 92, 65, 88, 72].map((w, i) => (
              <div
                key={i}
                className="h-2.5 rounded-full bg-violet-100"
                style={{ width: `${w}%` }}
              />
            ))}
          </div>
          <div className="mt-6 flex items-center gap-1.5">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-50 text-violet-600 border border-violet-200">
              EN
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-50 text-violet-600 border border-violet-200">
              हिंदी
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-50 text-violet-600 border border-violet-200">
              मराठी
            </span>
          </div>
        </div>
        <span className="text-xs font-semibold text-violet-700 bg-violet-50 px-3.5 py-1.5 rounded-full border border-violet-200">
          ✓ Searchable text layer embedded
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="w-60 rounded-2xl bg-white border border-slate-200 shadow-md p-5">
        <div className="space-y-2 mb-4">
          <div className="h-2 w-full rounded bg-slate-100" />
          <div className="h-2 w-4/5 rounded bg-slate-100" />
          <div className="h-2 w-3/5 rounded bg-slate-100" />
        </div>
        <div className="relative rounded-xl border border-dashed border-emerald-300 bg-emerald-50/40 p-3 flex items-center justify-center">
          <svg className="w-40 h-10 overflow-visible" viewBox="0 0 150 36" aria-hidden="true">
            <path
              className="lum-sign-path"
              d="M8 24 C18 10,28 8,34 20 C40 30,52 14,62 22 C72 30,82 10,94 18 C106 26,118 12,130 20 L140 16"
              fill="none"
              stroke="#059669"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </svg>
          <span className="absolute -top-2.5 -right-2.5 w-7 h-7 rounded-full bg-emerald-500 text-white text-xs font-bold flex items-center justify-center shadow">
            ✓
          </span>
        </div>
      </div>
      <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3.5 py-1.5 rounded-full border border-emerald-200">
        PKCS#12 Verified • Audit Trail Saved
      </span>
    </div>
  );
}

/* ================================================================== */
/* Nav Category Config                                                  */
/* ================================================================== */
const NAV_CATS: Array<{ key: PdfToolItem["category"]; label: string; color: string }> = [
  { key: "ORGANIZE",           label: "Organize",    color: "#2563eb" },
  { key: "OPTIMIZE",           label: "Optimize",    color: "#7c3aed" },
  { key: "CONVERT TO PDF",     label: "To PDF",      color: "#10b981" },
  { key: "CONVERT FROM PDF",   label: "From PDF",    color: "#f59e0b" },
  { key: "EDIT & FORMS",       label: "Edit",        color: "#ec4899" },
  { key: "SECURITY & SIGN",    label: "Security",    color: "#059669" },
  { key: "EXTRACT & WORKFLOW", label: "Extract",     color: "#0ea5e9" },
];

/* ================================================================== */
/* Main Landing Page                                                    */
/* ================================================================== */
export default function HomePage() {
  const [selectedCategory, setSelectedCategory] = useState<"ALL" | PdfToolItem["category"]>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeOp, setActiveOp] = useState(0);
  const [animKey, setAnimKey] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Batch queue demo state
  const [queuedFiles, setQueuedFiles] = useState<Array<{ name: string; size: string }>>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sign-up state
  const [signupDone, setSignupDone] = useState(false);
  const [signupData, setSignupData] = useState({ name: "", email: "", password: "" });

  // 4 Distinct Premium Popups State
  const [uploadModalOpen, setUploadModalOpen] = useState(false); // Type 1: Spring Scale Modal
  const [securityModalOpen, setSecurityModalOpen] = useState(false); // Type 3: 3D Flip Modal
  const [toast, setToast] = useState<{ title: string; subtitle: string } | null>(null); // Type 4: Kinetic Toast

  // Nav dropdown
  const [ddOpen,    setDdOpen]    = useState(false);
  const [activeCat, setActiveCat] = useState<PdfToolItem["category"]>("ORGANIZE");
  const ddRef = useRef<HTMLDivElement>(null);

  // Mobile nav
  const [mobOpen, setMobOpen] = useState(false);

  const showToast = (title: string, subtitle: string) => {
    setToast({ title, subtitle });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  // Close popups on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setUploadModalOpen(false);
        setSecurityModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Nav dropdown click-outside
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ddRef.current && !ddRef.current.contains(e.target as Node)) setDdOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  // Lock body scroll when mobile nav is open
  useEffect(() => {
    document.body.style.overflow = mobOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobOpen]);

  // Auto-cycle showcase operations
  useEffect(() => {
    const t = setTimeout(() => {
      setActiveOp((p) => (p + 1) % OPERATIONS.length);
      setAnimKey((k) => k + 1);
    }, 4500);
    return () => clearTimeout(t);
  }, [animKey]);

  // Scroll reveal observer
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-vis");
            obs.unobserve(e.target);
          }
        }),
      { threshold: 0.08, rootMargin: "0px 0px -50px 0px" }
    );
    document.querySelectorAll(".lum-reveal, .lum-stagger").forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  const filteredTools = useMemo(() => {
    return ACTIVE_TOOLS.filter((tool) => {
      const catMatch = selectedCategory === "ALL" || tool.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const textMatch =
        !q ||
        titleFromSlug(tool.slug).toLowerCase().includes(q) ||
        tool.category.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [selectedCategory, searchQuery]);

  const handleFilesAdded = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const next = Array.from(files).map((f) => ({
      name: f.name,
      size: `${Math.max(0.1, f.size / (1024 * 1024)).toFixed(2)} MB`,
    }));
    setQueuedFiles((prev) => [...prev, ...next]);
    showToast(
      `${next.length} file${next.length > 1 ? "s" : ""} staged locally`,
      "Ready in your browser workspace — zero upload required."
    );
  };

  const handleSignup = (e: React.FormEvent) => {
    e.preventDefault();
    if (signupData.email && signupData.password) {
      setSignupDone(true);
      showToast("Free workspace created", `Welcome aboard, ${signupData.name || signupData.email}!`);
    }
  };

  const op = OPERATIONS[activeOp];

  return (
    <div className="lum-page">
      {/* ── Navbar ─────────────────────────────────────────────────── */}
      <header className="lum-nav-wrap">
        <nav className="lum-nav" aria-label="Main navigation">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 font-bold text-slate-900 text-base" style={{ flexShrink: 0 }}>
            <span className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-violet-600 text-white flex items-center justify-center text-xs font-extrabold shadow-md shadow-indigo-500/30">D</span>
            <span className="lum-display tracking-tight text-lg">Dox<span className="lum-grad-text">PDF</span></span>
          </Link>

          {/* Desktop centre links */}
          <div className="hidden md:flex items-center gap-6" ref={ddRef}>
            {/* PDF Tools mega dropdown */}
            <div className="relative">
              <button type="button" onClick={() => setDdOpen(v => !v)}
                className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors cursor-pointer">
                PDF Tools
                <ChevronDown size={13} className={`transition-transform duration-200 ${ddOpen ? "rotate-180" : ""}`} />
              </button>

              {ddOpen && (
                <div className="absolute left-0 top-10 z-50 rounded-2xl border border-slate-200/80 shadow-2xl overflow-hidden"
                  style={{ width: 580, background: "rgba(255,255,255,0.98)", backdropFilter: "blur(20px)", animation: "lum-fade-up 0.18s cubic-bezier(0.22,1,0.36,1) both" }}>
                  {/* Category tabs */}
                  <div style={{ display: "flex", gap: 2, padding: "12px 12px 0", borderBottom: "1px solid #f1f5f9" }}>
                    {NAV_CATS.map(cat => {
                      const isActive = cat.key === activeCat;
                      return (
                        <button key={cat.key} type="button"
                          onMouseEnter={() => setActiveCat(cat.key)}
                          onClick={() => setActiveCat(cat.key)}
                          style={{ fontSize: 11, fontWeight: 700, padding: "7px 10px", borderRadius: "9px 9px 0 0", border: "none", cursor: "pointer", transition: "all 140ms", color: isActive ? cat.color : "#64748b", background: isActive ? `${cat.color}0f` : "transparent", borderBottom: isActive ? `2px solid ${cat.color}` : "2px solid transparent", whiteSpace: "nowrap" as const, letterSpacing: "0.01em" }}>
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                  {/* Tools grid */}
                  <div style={{ padding: "14px 16px 10px" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "2px 12px" }}>
                      {ACTIVE_TOOLS.filter(t => t.category === activeCat).map(t => {
                        const catColor = NAV_CATS.find(c => c.key === activeCat)?.color ?? "#4f46e5";
                        return (
                          <Link key={t.slug} href={`/${t.slug}`} onClick={() => setDdOpen(false)}
                            style={{ fontSize: 12.5, fontWeight: 500, color: "#334155", padding: "6px 8px", borderRadius: 8, textDecoration: "none", display: "flex", alignItems: "center", gap: 6, transition: "all 120ms", whiteSpace: "nowrap" as const, overflow: "hidden", textOverflow: "ellipsis" }}
                            onMouseEnter={e => { const el = e.currentTarget as HTMLElement; el.style.background = `${catColor}0d`; el.style.color = catColor; }}
                            onMouseLeave={e => { const el = e.currentTarget as HTMLElement; el.style.background = "transparent"; el.style.color = "#334155"; }}>
                            <span style={{ width: 5, height: 5, borderRadius: "50%", background: catColor, flexShrink: 0, opacity: 0.7 }} />
                            {t.name}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                  {/* Footer */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 16px 12px", borderTop: "1px solid #f1f5f9", background: "#fafbff" }}>
                    <span style={{ fontSize: 11, color: "#94a3b8", fontWeight: 500 }}>{ACTIVE_TOOLS.length} tools · free &amp; unlimited</span>
                    <Link href="/#tools" onClick={() => setDdOpen(false)} className="lum-btn-primary text-xs px-4 py-2">View All Tools</Link>
                  </div>
                </div>
              )}
            </div>

            <a href="#features" className="text-sm font-medium text-slate-500 hover:text-indigo-600 transition-colors">Features</a>
            <button type="button" onClick={() => setSecurityModalOpen(true)} className="text-sm font-medium text-slate-500 hover:text-indigo-600 transition-colors cursor-pointer">Security</button>
            <a href="#faq" className="text-sm font-medium text-slate-500 hover:text-indigo-600 transition-colors">FAQ</a>
          </div>

          {/* Desktop auth */}
          <div className="hidden md:flex items-center gap-2">
            <Link href="/login" className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600 px-3 py-2 rounded-xl transition-colors">
              <LogIn size={14} strokeWidth={2.2} />
              Log in
            </Link>
            <Link href="/signup" className="flex items-center gap-1.5 text-sm font-bold text-white px-4 py-2 rounded-xl transition-all hover:opacity-90"
              style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)", boxShadow: "0 2px 10px rgba(79,70,229,0.3)" }}>
              Sign up — free
            </Link>
          </div>

          {/* Mobile hamburger */}
          <button type="button" className="nav-mob-toggle" onClick={() => setMobOpen(v => !v)} aria-label="Toggle menu">
            {mobOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </nav>
      </header>

      {/* ── Mobile nav overlay ─────────────────────────────────────── */}
      {mobOpen && (
        <div className="mob-nav">
          {/* Header */}
          <div className="mob-nav-head">
            <Link href="/" className="flex items-center gap-2 font-bold text-slate-900" onClick={() => setMobOpen(false)}>
              <span className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-600 to-violet-600 text-white flex items-center justify-center text-xs font-extrabold">D</span>
              <span className="lum-display text-base">Dox<span className="lum-grad-text">PDF</span></span>
            </Link>
            <button type="button" onClick={() => setMobOpen(false)}
              style={{ width: 34, height: 34, borderRadius: 10, background: "#f1f5f9", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <X size={16} />
            </button>
          </div>

          {/* Auth buttons */}
          <div className="mob-nav-auth">
            <Link href="/login" className="mob-nav-auth-login" onClick={() => setMobOpen(false)}>Log in</Link>
            <Link href="/signup" className="mob-nav-auth-signup" onClick={() => setMobOpen(false)}>Sign up free</Link>
          </div>

          {/* Page anchor links */}
          <div className="mob-nav-links">
            <a href="#workspace" className="mob-nav-link" onClick={() => setMobOpen(false)}>Workspace</a>
            <a href="#features" className="mob-nav-link" onClick={() => setMobOpen(false)}>Features</a>
            <button type="button" className="mob-nav-link" style={{ textAlign: "left", background: "none", border: "none", cursor: "pointer", width: "100%" }}
              onClick={() => { setSecurityModalOpen(true); setMobOpen(false); }}>Security</button>
            <a href="#faq" className="mob-nav-link" onClick={() => setMobOpen(false)}>FAQ</a>
          </div>

          {/* All tool categories */}
          <div className="mob-nav-cats">
            {NAV_CATS.map(cat => (
              <div key={cat.key}>
                <p className="mob-nav-cat-head" style={{ color: cat.color }}>{cat.label}</p>
                <div className="mob-nav-cat-grid">
                  {ACTIVE_TOOLS.filter(t => t.category === cat.key).map(t => (
                    <Link key={t.slug} href={`/${t.slug}`} className="mob-nav-tool" onClick={() => setMobOpen(false)}>
                      {t.name}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Footer links */}
          <div className="mob-nav-footer">
            <Link href="/" className="lum-btn-secondary flex-1 py-3 text-sm text-center" onClick={() => setMobOpen(false)}>Home</Link>
            <Link href="/#tools" className="lum-btn-primary flex-1 py-3 text-sm text-center" onClick={() => setMobOpen(false)}>All Tools</Link>
          </div>
        </div>
      )}

      {/* ── Hero Section ───────────────────────────────────────────── */}
      <section className="relative max-w-6xl mx-auto px-5 pt-14 pb-20 text-center">
        {/* Ambient Floating Glass Pills (Desktop) */}
        <div className="hidden lg:flex items-center gap-2.5 px-3.5 py-2 rounded-2xl lum-glass absolute left-4 top-20 lum-float-a">
          <span className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center text-xs font-bold">
            PDF
          </span>
          <div className="text-left">
            <p className="text-xs font-semibold text-slate-800">Annual_Report.pdf</p>
            <p className="text-[11px] font-semibold text-emerald-600">-62% Size</p>
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-2.5 px-3.5 py-2 rounded-2xl lum-glass absolute right-4 top-24 lum-float-b">
          <span className="w-7 h-7 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center text-xs font-bold">
            OCR
          </span>
          <div className="text-left">
            <p className="text-xs font-semibold text-slate-800">Hindi_Marathi_Scan.pdf</p>
            <p className="text-[11px] font-medium text-indigo-600">Searchable Ready</p>
          </div>
        </div>

        {/* Eyebrow Pill */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 border border-indigo-100 shadow-xs text-xs font-semibold text-slate-600 mb-6 lum-hero-enter-1">
          <span className="w-2 h-2 rounded-full bg-indigo-500" />
          DoxPDF Engine 2.0 — Local-First & Hindi/Marathi OCR
        </div>

        {/* Main Display Headline */}
        <h1 className="lum-display text-4xl sm:text-6xl font-extrabold text-slate-900 leading-[1.06] max-w-3xl mx-auto lum-hero-enter-2">
          One Workspace.
          <br />
          <span className="lum-grad-text">Every PDF Format.</span>
        </h1>

        <p className="text-slate-600 text-base sm:text-lg max-w-2xl mx-auto mt-5 leading-relaxed lum-hero-enter-3">
          Merge, split, compress, sign, and convert with {ACTIVE_TOOLS.length} precision PDF tools.
          Everyday edits run inside your browser for instant speed and zero-upload privacy.
        </p>

        {/* Micro Trust Row */}
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mt-6 text-xs font-medium text-slate-500 lum-hero-enter-3">
          <span className="flex items-center gap-1.5">
            <span className="text-emerald-500 font-bold">✓</span> {ACTIVE_TOOLS.length} PDF Tools Supported
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-indigo-500 font-bold">🔒</span> AES-256 & Local-First
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-amber-500 font-bold">⚡</span> Instant Browser Speed
          </span>
        </div>

        {/* Centerpiece Workspace Card */}
        <div id="workspace" className="mt-10 max-w-2xl mx-auto lum-card p-5 sm:p-7 text-left lum-hero-enter-4">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Quick Workspace
            </span>
            <div className="flex items-center gap-2 text-xs font-semibold">
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">PDF</span>
              <span className="text-slate-400">→</span>
              <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100">
                DOCX / Compressed / Signed
              </span>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,image/*"
            className="hidden"
            onChange={(e) => handleFilesAdded(e.target.files)}
          />

          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFilesAdded(e.dataTransfer.files);
            }}
            className={`lum-dropzone py-10 px-6 flex flex-col items-center text-center ${
              isDragging ? "is-over" : ""
            }`}
          >
            <div className="w-12 h-12 rounded-2xl bg-white border border-indigo-100 shadow-sm flex items-center justify-center text-indigo-600 mb-3">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
            </div>
            <p className="font-bold text-slate-900 text-base">Drop PDF files here or click to browse</p>
            <p className="text-xs text-slate-500 mt-1">
              Supports multi-file batches • Processed locally in your browser tab
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 mt-5" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="lum-btn-primary text-xs px-5 py-2.5"
              >
                Select Local Files
              </button>
              <button
                type="button"
                onClick={() => setUploadModalOpen(true)}
                className="lum-btn-secondary text-xs px-4 py-2.5"
              >
                Open Upload Modal
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-400">
            <span>Popular quick actions:</span>
            <div className="flex flex-wrap gap-3 font-semibold text-slate-600">
              <Link href="/merge-pdf" className="hover:text-indigo-600">Merge PDF</Link>
              <Link href="/compress-pdf" className="hover:text-indigo-600">Compress PDF</Link>
              <Link href="/ocr-pdf" className="hover:text-indigo-600">Hindi/Marathi OCR</Link>
              <Link href="/sign-pdf" className="hover:text-indigo-600">Sign PDF</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Active Batch Queue Card ────────────────────────────────── */}
      <section className="max-w-5xl mx-auto px-5 pb-20 lum-reveal">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              Active Workspace
            </p>
            <h2 className="lum-display text-2xl font-bold text-slate-900">
              Batch Document Queue
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs font-medium text-slate-500">
            <span>{queuedFiles.length} Files Staged</span>
            <span>•</span>
            <button
              type="button"
              onClick={() => {
                setQueuedFiles([]);
                showToast("Queue cleared", "Your local workspace queue is now empty.");
              }}
              className="text-rose-500 hover:text-rose-600 font-semibold cursor-pointer"
            >
              Clear Queue
            </button>
          </div>
        </div>

        <div className="lum-card p-5">
          {queuedFiles.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 py-10 text-center">
              <p className="text-sm font-semibold text-slate-700">Your document queue is empty</p>
              <p className="text-xs text-slate-400 mt-1">
                Drop files in the workspace above or open the upload modal to stage documents.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {queuedFiles.map((f, idx) => (
                <div
                  key={`${f.name}-${idx}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200/70"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="px-2 py-1 rounded-md bg-rose-50 text-rose-600 text-[10px] font-bold">
                      PDF
                    </span>
                    <span className="text-sm font-semibold text-slate-800 truncate">{f.name}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs text-slate-400">{f.size}</span>
                    <button
                      type="button"
                      onClick={() => setQueuedFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-xs text-slate-400 hover:text-rose-500 font-bold cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-4 border-t border-slate-100">
            <div className="flex items-center gap-4 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" /> Local Browser Ready
              </span>
              <button
                type="button"
                onClick={() => setSecurityModalOpen(true)}
                className="text-indigo-600 font-semibold hover:underline cursor-pointer"
              >
                Privacy Specs
              </button>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="lum-btn-secondary text-xs px-4 py-2"
              >
                + Add Files
              </button>
              <Link href="/merge-pdf" className="lum-btn-primary text-xs px-5 py-2">
                Process Files →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Universal Matrix — Premium Animated Tool Grid ──────────── */}
      <section id="tools" className="relative max-w-6xl mx-auto px-5 pb-28 lum-reveal" style={{ overflow: "visible" }}>

        {/* Floating ambient blobs */}
        <div style={{ position: "absolute", top: -40, left: "8%",   width: 360, height: 360, borderRadius: "50%", background: "radial-gradient(circle, rgba(79,70,229,0.07), transparent 70%)", filter: "blur(50px)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", top: "30%", right: "4%", width: 280, height: 280, borderRadius: "50%", background: "radial-gradient(circle, rgba(124,58,237,0.06), transparent 70%)", filter: "blur(60px)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", bottom: "15%", left: "35%", width: 220, height: 220, borderRadius: "50%", background: "radial-gradient(circle, rgba(16,185,129,0.05), transparent 70%)", filter: "blur(55px)", pointerEvents: "none" }} />

        <div style={{ position: "relative", zIndex: 1 }}>

          {/* ── Section Header ── */}
          <div className="text-center max-w-3xl mx-auto mb-12">
            {/* Eyebrow */}
            <div className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full mb-5"
              style={{ background: "linear-gradient(135deg,rgba(79,70,229,0.09),rgba(124,58,237,0.06))", border: "1px solid rgba(99,102,241,0.22)", backdropFilter: "blur(8px)" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "linear-gradient(135deg,#4f46e5,#7c3aed)", flexShrink: 0, boxShadow: "0 0 8px rgba(79,70,229,0.6)", animation: "mcDotPulse 2s ease-in-out infinite" }} />
              <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase" as const, color: "#4f46e5" }}>Universal Matrix</span>
            </div>

            {/* Headline */}
            <h2 className="lum-display font-extrabold text-slate-900" style={{ fontSize: "clamp(2rem,5vw,3.4rem)", lineHeight: 1.08, letterSpacing: "-0.02em" }}>
              All{" "}
              <span style={{
                background: "linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#06b6d4 100%)",
                WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
              }}>{ACTIVE_TOOLS.length} PDF Tools</span>
              <br className="hidden sm:block" /> in One Place
            </h2>

            <p style={{ fontSize: 14, color: "#64748b", marginTop: 16, maxWidth: 420, margin: "16px auto 0", lineHeight: 1.65 }}>
              Filter by category, search any workflow, and launch directly — zero friction.
            </p>

            {/* Live stats chips */}
            <div style={{ display: "flex", flexWrap: "wrap" as const, alignItems: "center", justifyContent: "center", gap: 10, marginTop: 20 }}>
              {[
                { icon: "↗", color: "#4f46e5", bg: "rgba(79,70,229,0.08)", text: `${filteredTools.length} tools visible` },
                { icon: "✓", color: "#059669", bg: "rgba(5,150,105,0.08)",  text: "All free · no signup" },
                { icon: "⚡", color: "#d97706", bg: "rgba(217,119,6,0.08)", text: "Instant browser launch" },
              ].map(chip => (
                <span key={chip.text} style={{
                  display: "inline-flex", alignItems: "center", gap: 6,
                  padding: "5px 12px", borderRadius: 999,
                  background: chip.bg, fontSize: 11.5, fontWeight: 600, color: chip.color,
                }}>
                  <span style={{ fontWeight: 800 }}>{chip.icon}</span> {chip.text}
                </span>
              ))}
            </div>
          </div>

          {/* ── Controls ── */}
          <div style={{ display: "flex", flexDirection: "column" as const, gap: 14, marginBottom: 36 }}>

            {/* Category pills */}
            <div style={{ display: "flex", flexWrap: "wrap" as const, alignItems: "center", justifyContent: "center", gap: 8 }}>
              {/* ALL pill */}
              <button type="button" onClick={() => setSelectedCategory("ALL")}
                style={{
                  padding: "9px 22px", borderRadius: 999, fontSize: 12.5, fontWeight: 800,
                  letterSpacing: "0.01em", border: "none", cursor: "pointer",
                  transition: "all 0.22s cubic-bezier(0.22,1,0.36,1)",
                  transform: selectedCategory === "ALL" ? "scale(1.05)" : "scale(1)",
                  background: selectedCategory === "ALL"
                    ? "linear-gradient(135deg,#4f46e5 0%,#7c3aed 100%)"
                    : "white",
                  color: selectedCategory === "ALL" ? "white" : "#64748b",
                  boxShadow: selectedCategory === "ALL"
                    ? "0 6px 22px rgba(79,70,229,0.38), inset 0 1px 0 rgba(255,255,255,0.22)"
                    : "0 2px 6px rgba(0,0,0,0.08), 0 0 0 1.5px rgba(0,0,0,0.07)",
                }}>
                ✦ All Tools
              </button>

              {NAV_CATS.map(cat => {
                const active = selectedCategory === cat.key;
                return (
                  <button key={cat.key} type="button" onClick={() => setSelectedCategory(cat.key)}
                    style={{
                      padding: "8px 18px", borderRadius: 999, fontSize: 12, fontWeight: 700,
                      letterSpacing: "0.01em", cursor: "pointer",
                      transition: "all 0.22s cubic-bezier(0.22,1,0.36,1)",
                      transform: active ? "scale(1.05)" : "scale(1)",
                      border: active ? "none" : `1.5px solid ${cat.color}30`,
                      background: active ? cat.color : `${cat.color}08`,
                      color: active ? "white" : cat.color,
                      boxShadow: active
                        ? `0 6px 22px ${cat.color}42, inset 0 1px 0 rgba(255,255,255,0.18)`
                        : "none",
                    }}>
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* Search bar */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12 }}>
              <div style={{ position: "relative" }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round"
                  style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", zIndex: 2 }}>
                  <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
                </svg>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search tools — OCR, Merge, Sign…"
                  className="mc-search"
                  style={{
                    paddingLeft: 40, paddingRight: 20, paddingTop: 11, paddingBottom: 11,
                    borderRadius: 999, background: "white",
                    border: "1.5px solid #e2e8f0", fontSize: 13, width: 288,
                    color: "#1e293b", boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
                    transition: "border-color 0.18s, box-shadow 0.18s",
                  }}
                />
              </div>
              <span style={{
                display: "inline-flex", alignItems: "center", gap: 4,
                padding: "6px 13px", borderRadius: 999,
                background: "linear-gradient(135deg,rgba(79,70,229,0.08),rgba(124,58,237,0.06))",
                border: "1px solid rgba(79,70,229,0.14)",
                fontSize: 12, fontWeight: 600, color: "#4f46e5", whiteSpace: "nowrap" as const,
              }}>
                <span style={{ fontWeight: 800 }}>{filteredTools.length}</span> tools
              </span>
            </div>
          </div>

          {/* ── Tool Cards ── */}
          {filteredTools.length === 0 ? (
            <div style={{ textAlign: "center" as const, padding: "72px 20px" }}>
              <div style={{ fontSize: 44, marginBottom: 14 }}>🔍</div>
              <p style={{ fontSize: 16, fontWeight: 700, color: "#1e293b", marginBottom: 6 }}>No tools match</p>
              <p style={{ fontSize: 12.5, color: "#94a3b8", marginBottom: 22 }}>Try a different keyword or reset filters</p>
              <button type="button" onClick={() => { setSearchQuery(""); setSelectedCategory("ALL"); }}
                className="lum-btn-secondary text-xs px-5 py-2.5 cursor-pointer">
                Reset all filters
              </button>
            </div>
          ) : (
            <div key={selectedCategory} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredTools.map((tool, idx) => {
                const catMeta  = NAV_CATS.find(c => c.key === tool.category);
                const catColor = catMeta?.color ?? "#4f46e5";
                const catLabel = catMeta?.label ?? "Tool";
                return (
                  <Link
                    key={tool.slug}
                    href={`/${tool.slug}`}
                    className="matrix-card"
                    style={{
                      padding: "20px 18px 16px",
                      borderRadius: 20,
                      background: `linear-gradient(160deg, #ffffff 55%, ${catColor}09 100%)`,
                      border: `1.5px solid #eff1f5`,
                      boxShadow: "0 2px 10px rgba(0,0,0,0.055), 0 1px 3px rgba(0,0,0,0.04)",
                      animation: `matrixCardIn 0.48s cubic-bezier(0.22,1,0.36,1) ${Math.min(idx * 30, 560)}ms both`,
                    }}
                    onMouseEnter={e => {
                      const el = e.currentTarget as HTMLAnchorElement;
                      el.style.boxShadow = `0 24px 56px ${catColor}28, 0 8px 20px rgba(0,0,0,0.08)`;
                      el.style.borderColor = `${catColor}55`;
                      const arrow = el.querySelector(".mc-arrow") as HTMLElement | null;
                      if (arrow) { arrow.style.background = catColor; arrow.style.color = "white"; arrow.style.boxShadow = `0 4px 14px ${catColor}60`; }
                    }}
                    onMouseLeave={e => {
                      const el = e.currentTarget as HTMLAnchorElement;
                      el.style.boxShadow = "0 2px 10px rgba(0,0,0,0.055), 0 1px 3px rgba(0,0,0,0.04)";
                      el.style.borderColor = "#eff1f5";
                      const arrow = el.querySelector(".mc-arrow") as HTMLElement | null;
                      if (arrow) { arrow.style.background = `${catColor}14`; arrow.style.color = catColor; arrow.style.boxShadow = "none"; }
                    }}
                  >
                    {/* Glowing top bar */}
                    <div className="mc-bar" style={{
                      background: `linear-gradient(90deg, ${catColor} 0%, ${catColor}bb 60%, ${catColor}44 100%)`,
                      boxShadow: `0 3px 12px ${catColor}50`,
                    }} />

                    {/* Category badge */}
                    <span className="mc-badge" style={{ background: `${catColor}12`, color: catColor }}>
                      <span className="mc-dot" style={{ background: catColor, boxShadow: `0 0 5px ${catColor}80` }} />
                      {catLabel}
                    </span>

                    {/* Tool name */}
                    <p className="mc-name">{titleFromSlug(tool.slug)}</p>

                    {/* Footer */}
                    <div className="mc-footer">
                      <span className="mc-free">Free · no signup</span>
                      <span className="mc-arrow" style={{ background: `${catColor}14`, color: catColor }}>
                        →
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ── Popular Studios Grid ───────────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-5 pb-24">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8 lum-reveal">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 mb-1">
              Specialized Studios
            </p>
            <h2 className="lum-display text-3xl font-extrabold text-slate-900">
              Popular PDF Studios
            </h2>
          </div>
          <p className="text-xs text-slate-500 max-w-sm">
            Crafted for everyday teams, students, and developers who demand crisp fidelity and zero wait times.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lum-stagger">
          {POPULAR_STUDIOS.map((s) => (
            <Link key={s.title} href={`/${s.slug}`} className="lum-card lum-card-hover p-5 flex flex-col justify-between">
              <div>
                <span
                  className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg mb-4"
                  style={{ background: s.tagBg, color: s.tagColor }}
                >
                  {s.tag}
                </span>
                <h3 className="lum-display text-base font-bold text-slate-900 mb-1.5">{s.title}</h3>
                <p className="text-xs text-slate-500 leading-relaxed">{s.desc}</p>
              </div>
              <span className="mt-4 text-xs font-semibold text-indigo-600 inline-flex items-center gap-1">
                Launch tool →
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ── Animated Operations Showcase (Engineered for Excellence) ─ */}
      <section id="features" className="max-w-6xl mx-auto px-5 pb-24 lum-reveal">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 mb-2">
            Engineered for Excellence
          </p>
          <h2 className="lum-display text-3xl sm:text-4xl font-extrabold text-slate-900">
            Advanced PDF Engine in Action
          </h2>
          <p className="text-sm text-slate-500 mt-2">
            Powered by pypdf, pikepdf, Tesseract OCR, LibreOffice, and pyHanko.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Tabs */}
          <div className="lg:col-span-5 flex flex-col gap-2.5">
            {OPERATIONS.map((item, i) => {
              const active = i === activeOp;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveOp(i);
                    setAnimKey((k) => k + 1);
                  }}
                  className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                    active
                      ? "bg-white border-indigo-300 shadow-md ring-2 ring-indigo-100"
                      : "bg-white/60 border-slate-200/70 hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-sm text-slate-900">{item.label}</span>
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                      style={{
                        background: active ? `${item.accent}18` : "#f1f5f9",
                        color: active ? item.accent : "#64748b",
                      }}
                    >
                      {item.badge}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">{item.desc}</p>
                </button>
              );
            })}
          </div>

          {/* Animated Visual Panel */}
          <div key={animKey} className="lg:col-span-7 lum-card overflow-hidden flex flex-col relative">
            <div className="h-1 w-full bg-slate-100">
              <div
                className="h-full lum-op-progress"
                style={{ background: op.accent }}
              />
            </div>

            <div className="flex-1 flex items-center justify-center p-8 sm:p-10 bg-gradient-to-br from-slate-50/80 to-indigo-50/40 min-h-[300px]">
              <OpVisual id={op.id} />
            </div>

            <div className="px-6 py-4 bg-white border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="lum-display text-lg font-bold text-slate-900">{op.label}</h3>
                <p className="text-xs text-slate-500">{op.desc}</p>
              </div>
              <Link href={`/${op.slug}`} className="lum-btn-primary text-xs px-5 py-2.5">
                Try {op.badge} →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Enterprise Security & Privacy Banner ───────────────────── */}
      <section className="max-w-6xl mx-auto px-5 pb-24 lum-reveal">
        <div className="lum-card p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full mb-4">
              <span className="w-2 h-2 rounded-full bg-emerald-500 lum-pulse-dot" />
              Zero-Knowledge Architecture
            </span>
            <h2 className="lum-display text-3xl font-extrabold text-slate-900 leading-tight">
              Enterprise Security.
              <br />
              Built for Privacy.
            </h2>
            <p className="text-sm text-slate-500 mt-3 leading-relaxed">
              Browser-side tools process locally without touching a server. Cloud-assisted jobs
              are encrypted with TLS 1.3 + AES-256 and cryptographically purged after 10 minutes.
            </p>
            <div className="flex flex-wrap gap-2 mt-5">
              {["Zero Upload Mode", "10-Min Auto-Purge", "Metadata Scrubbing", "PKCS#12 Ready"].map((b) => (
                <span
                  key={b}
                  className="text-[11px] font-semibold px-3 py-1 rounded-full bg-slate-100 text-slate-600"
                >
                  {b}
                </span>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Encryption
                </p>
                <p className="lum-display text-lg font-extrabold text-slate-900 mt-1">
                  AES-256 + TLS 1.3
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  End-to-end transport & rest protection.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Auto-Delete Timer
                </p>
                <p className="lum-display text-lg font-extrabold text-indigo-600 mt-1">
                  10:00 min
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Temporary server files wiped automatically.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-emerald-900">
                  Local Browser Processing Active
                </p>
                <p className="text-[11px] text-emerald-700">
                  Everyday PDF edits run directly in your device memory.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSecurityModalOpen(true)}
                className="px-3 py-1.5 rounded-full bg-white text-emerald-700 border border-emerald-200 text-xs font-bold hover:bg-emerald-600 hover:text-white transition-colors shrink-0 cursor-pointer"
              >
                Inspect
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── Free Account Sign-Up Section ───────────────────────────── */}
      <section className="max-w-5xl mx-auto px-5 pb-24 lum-reveal">
        <div className="lum-card p-8 sm:p-10 grid grid-cols-1 md:grid-cols-2 gap-8 items-center bg-gradient-to-br from-white via-white to-indigo-50/60">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              Free Workspace Account
            </span>
            <h2 className="lum-display text-3xl font-extrabold text-slate-900 mt-2 leading-tight">
              Start for free. Sync your signature vault.
            </h2>
            <p className="text-sm text-slate-500 mt-3 leading-relaxed">
              No account needed for basic tools. Sign up free to store cryptographic signatures,
              track audit logs, and save custom compression presets.
            </p>
            <ul className="mt-5 space-y-2.5 text-xs font-medium text-slate-700">
              <li className="flex items-center gap-2">
                <span className="text-emerald-500 font-bold">✓</span> All {ACTIVE_TOOLS.length} PDF tools unlocked
              </li>
              <li className="flex items-center gap-2">
                <span className="text-emerald-500 font-bold">✓</span> Local browser processing by default
              </li>
              <li className="flex items-center gap-2">
                <span className="text-emerald-500 font-bold">✓</span> Verifiable signature audit trails
              </li>
            </ul>
          </div>

          {signupDone ? (
            <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-500 text-white font-bold text-xl flex items-center justify-center mx-auto mb-3">
                ✓
              </div>
              <h3 className="lum-display text-xl font-bold text-slate-900">You&apos;re all set!</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Setup details sent to <strong>{signupData.email}</strong>. All tools are ready to
                use right now.
              </p>
              <Link href="/merge-pdf" className="lum-btn-primary text-xs px-5 py-2.5 mt-5">
                Open Workspace →
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSignup} className="space-y-3">
              <input
                type="text"
                placeholder="Your name"
                value={signupData.name}
                onChange={(e) => setSignupData((d) => ({ ...d, name: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
              />
              <input
                type="email"
                required
                placeholder="Email address"
                value={signupData.email}
                onChange={(e) => setSignupData((d) => ({ ...d, email: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="Create password (8+ characters)"
                value={signupData.password}
                onChange={(e) => setSignupData((d) => ({ ...d, password: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
              />
              <button type="submit" className="lum-btn-primary w-full py-3 text-sm">
                Create Free Account →
              </button>
              <p className="text-[11px] text-slate-400 text-center">
                No credit card required. Basic PDF tools are always free.
              </p>
            </form>
          )}
        </div>
      </section>

      {/* ── FAQ Accordion ──────────────────────────────────────────── */}
      <section id="faq" className="max-w-3xl mx-auto px-5 pb-24 lum-reveal">
        <div className="text-center mb-8">
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 mb-2">
            Questions
          </p>
          <h2 className="lum-display text-3xl font-extrabold text-slate-900">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="lum-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left font-semibold text-sm text-slate-800 cursor-pointer"
                >
                  <span>{item.q}</span>
                  <span
                    className={`text-indigo-500 font-bold text-lg transition-transform duration-200 ${
                      isOpen ? "rotate-45" : ""
                    }`}
                  >
                    +
                  </span>
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-xs sm:text-sm text-slate-500 leading-relaxed border-t border-slate-100 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Rounded White Footer Card ──────────────────────────────── */}
      <footer className="max-w-6xl mx-auto px-5 pb-12">
        <div className="lum-card p-8 sm:p-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-slate-100">
            <div className="md:col-span-5">
              <Link href="/" className="inline-flex items-center gap-2.5 mb-3">
                <span className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-violet-600 text-white flex items-center justify-center text-xs font-extrabold">
                  D
                </span>
                <span className="lum-display text-lg font-extrabold text-slate-900">
                  Dox<span className="lum-grad-text">PDF</span>
                </span>
              </Link>
              <p className="text-xs text-slate-500 leading-relaxed max-w-xs">
                {ACTIVE_TOOLS.length} local-first PDF tools in one clean workspace. Browser-side
                edits never upload; server files auto-purge in 10 minutes.
              </p>
              <div className="inline-flex items-center gap-2 mt-4 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                All PDF engines operational
              </div>
            </div>

            <div className="md:col-span-2">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                Popular Tools
              </h4>
              <div className="flex flex-col gap-2 text-xs text-slate-600 font-medium">
                {["merge-pdf", "compress-pdf", "pdf-to-word", "split-pdf", "ocr-pdf", "sign-pdf"].map(
                  (slug) => (
                    <Link key={slug} href={`/${slug}`} className="hover:text-indigo-600">
                      {titleFromSlug(slug)}
                    </Link>
                  )
                )}
              </div>
            </div>

            <div className="md:col-span-2">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                Product
              </h4>
              <div className="flex flex-col gap-2 text-xs text-slate-600 font-medium">
                <a href="#tools" className="hover:text-indigo-600">All Tools</a>
                <Link href="/dashboard" className="hover:text-indigo-600">Dashboard</Link>
                <Link href="/dashboard/signatures" className="hover:text-indigo-600">Signatures</Link>
                <Link href="/dashboard/security" className="hover:text-indigo-600">Privacy Controls</Link>
              </div>
            </div>

            <div className="md:col-span-3">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                Legal & Trust
              </h4>
              <div className="flex flex-col gap-2 text-xs text-slate-600 font-medium">
                <Link href="/privacy" className="hover:text-indigo-600">Privacy Policy</Link>
                <Link href="/terms" className="hover:text-indigo-600">Terms of Service</Link>
                <Link href="/security" className="hover:text-indigo-600">Security Architecture</Link>
                <Link href="/data-deletion" className="hover:text-indigo-600">Data Deletion</Link>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
            <p>© 2026 DoxPDF. All rights reserved.</p>
            <p>Crafted for speed & zero-upload privacy.</p>
          </div>
        </div>
      </footer>

      {/* ============================================================
          POPUP TYPE 1: SPRING ELASTIC SCALE MODAL (Quick Upload)
         ============================================================ */}
      {uploadModalOpen && (
        <div
          className="lum-backdrop flex items-center justify-center p-4"
          onClick={() => setUploadModalOpen(false)}
        >
          <div
            className="lum-modal-spring w-full max-w-lg rounded-3xl bg-white border border-white/80 shadow-2xl p-6 sm:p-7"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Quick upload modal"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                  Spring Modal • Local Engine
                </span>
                <h3 className="lum-display text-xl font-bold text-slate-900">
                  Quick Upload & Launch
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              className="lum-dropzone py-9 px-5 text-center"
            >
              <p className="text-sm font-bold text-slate-800">Click to select PDFs from your device</p>
              <p className="text-xs text-slate-500 mt-1">
                Files are staged directly in browser memory for instant processing.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mt-4">
              <Link href="/merge-pdf" className="lum-btn-primary text-xs py-2.5">
                Go to Merge PDF
              </Link>
              <Link href="/compress-pdf" className="lum-btn-secondary text-xs py-2.5">
                Go to Compress
              </Link>
            </div>
          </div>
        </div>
      )}


      {/* ============================================================
          POPUP TYPE 3: 3D PERSPECTIVE FLIP-POP MODAL (Security Specs)
         ============================================================ */}
      {securityModalOpen && (
        <div
          className="lum-backdrop flex items-center justify-center p-4"
          onClick={() => setSecurityModalOpen(false)}
        >
          <div
            className="lum-modal-flip w-full max-w-md rounded-3xl bg-white border border-emerald-100 shadow-2xl p-6 sm:p-7"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Security architecture"
          >
            <div className="flex items-center justify-between mb-4">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                ● Live Security Audit
              </span>
              <button
                type="button"
                onClick={() => setSecurityModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <h3 className="lum-display text-xl font-extrabold text-slate-900">
              Zero-Knowledge Privacy Guarantee
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              Your documents remain strictly yours at every step of the pipeline.
            </p>

            <div className="mt-5 space-y-2.5">
              {[
                ["Browser-Only Core", "Merge, split, and rotate run 100% client-side."],
                ["10-Minute Auto-Purge", "Server jobs are wiped immediately after completion."],
                ["No Tracking or Ads", "Zero third-party file analytics or data retention."],
              ].map(([title, desc]) => (
                <div key={title} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-xs font-bold text-slate-800">{title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{desc}</p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setSecurityModalOpen(false)}
              className="lum-btn-primary w-full py-2.5 text-xs mt-5"
            >
              Got it, Continue Safely
            </button>
          </div>
        </div>
      )}

      {/* ============================================================
          POPUP TYPE 4: FLOATING KINETIC TOAST NOTIFICATION
         ============================================================ */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-[120] max-w-sm lum-toast-pop">
          <div className="flex items-start gap-3 px-4 py-3.5 rounded-2xl bg-white/95 backdrop-blur-xl border border-indigo-100 shadow-xl">
            <span className="w-7 h-7 rounded-full bg-emerald-500 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
              ✓
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900">{toast.title}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">{toast.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-slate-400 hover:text-slate-600 text-xs font-bold ml-2 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}