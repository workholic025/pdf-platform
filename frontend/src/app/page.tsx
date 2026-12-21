"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ACTIVE_TOOLS, PdfToolItem } from "@/config/tools";
import { IMAGE_TOOLS, ImageCategory } from "@/config/image-tools";
import { ChevronDown, LogIn, LogOut, LayoutDashboard, Menu, X, ImageIcon } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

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
    accent: "#6366f1",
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
    slug: "esign-pdf",
    badge: "Security",
    accent: "#4f46e5",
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
    tagBg: "#eef2ff",
    tagColor: "#4f46e5",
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
    tagBg: "#eef2ff",
    tagColor: "#4338ca",
    title: "Sign & Certify",
    desc: "Draw signatures or apply PKCS#12 certificates with verifiable audit trails.",
    slug: "esign-pdf",
  },
  {
    tag: "PROTECT",
    tagBg: "#eef2ff",
    tagColor: "#6366f1",
    title: "Encrypt & Unlock",
    desc: "Lock sensitive documents with AES-256 passwords or remove restrictions fast.",
    slug: "protect-pdf",
  },
  {
    tag: "IMAGES",
    tagBg: "#eef2ff",
    tagColor: "#4f46e5",
    title: "PDF ↔ Image Engine",
    desc: "Render crisp high-DPI JPG/PNG pages or compile images into a single PDF.",
    slug: "pdf-to-jpg",
  },
  {
    tag: "FORMS",
    tagBg: "#eef2ff",
    tagColor: "#6d28d9",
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
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-300" />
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
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-600 border border-indigo-200">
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
      { ext: "XLSX", color: "text-indigo-600 bg-indigo-50 border-indigo-200" },
      { ext: "JPG", color: "text-violet-600 bg-violet-50 border-violet-200" },
      { ext: "HTML", color: "text-slate-600 bg-slate-50 border-slate-200" },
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
        <div className="relative rounded-xl border border-dashed border-indigo-300 bg-indigo-50/40 p-3 flex items-center justify-center">
          <svg className="w-40 h-10 overflow-visible" viewBox="0 0 150 36" aria-hidden="true">
            <path
              className="lum-sign-path"
              d="M8 24 C18 10,28 8,34 20 C40 30,52 14,62 22 C72 30,82 10,94 18 C106 26,118 12,130 20 L140 16"
              fill="none"
              stroke="#4f46e5"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </svg>
          <span className="absolute -top-2.5 -right-2.5 w-7 h-7 rounded-full bg-indigo-500 text-white text-xs font-bold flex items-center justify-center shadow">
            ✓
          </span>
        </div>
      </div>
      <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-3.5 py-1.5 rounded-full border border-indigo-200">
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
  { key: "CONVERT TO PDF",     label: "To PDF",      color: "#4f46e5" },
  { key: "CONVERT FROM PDF",   label: "From PDF",    color: "#6366f1" },
  { key: "EDIT & FORMS",       label: "Edit",        color: "#4338ca" },
  { key: "SECURITY & SIGN",    label: "Security",    color: "#3730a3" },
  { key: "EXTRACT & WORKFLOW", label: "Extract",     color: "#818cf8" },
];

/* ================================================================== */
/* Image Tools Section Component                                        */
/* ================================================================== */
const IMG_CAT_META: Array<{ key: ImageCategory | "ALL"; label: string; color: string }> = [
  { key: "ALL",      label: "All Image Tools", color: "#6366f1" },
  { key: "EDIT",     label: "Edit",            color: "#4f46e5" },
  { key: "CONVERT",  label: "Convert",         color: "#4338ca" },
  { key: "OPTIMIZE", label: "Optimize",        color: "#7c3aed" },
  { key: "CREATE",   label: "Create",          color: "#6366f1" },
  { key: "AI",       label: "AI-Powered",      color: "#3730a3" },
];

function ImageToolsSection() {
  const [activeCat, setActiveCat] = useState<ImageCategory | "ALL">("ALL");
  const filtered = activeCat === "ALL" ? IMAGE_TOOLS : IMAGE_TOOLS.filter(t => t.category === activeCat);

  return (
    <section id="image-tools" className="relative max-w-6xl mx-auto px-5 pb-28">
      {/* Ambient blob */}
      <div style={{ position: "absolute", top: -40, right: "10%", width: 320, height: 320, borderRadius: "50%", background: "radial-gradient(circle, rgba(99,102,241,0.07), transparent 70%)", filter: "blur(50px)", pointerEvents: "none" }} />

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8 lum-sec-head">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 mb-1">Image Tools</p>
          <h2 className="lum-display text-3xl font-extrabold text-slate-900">
            13 Free Image Tools
          </h2>
        </div>
        <p className="text-xs text-slate-500 max-w-sm">
          Compress, edit, convert, and enhance images entirely in your browser — no uploads, no accounts.
        </p>
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-2 mb-7">
        {IMG_CAT_META.map(cat => (
          <button
            key={cat.key}
            onClick={() => setActiveCat(cat.key as ImageCategory | "ALL")}
            className="text-xs font-semibold px-4 py-1.5 rounded-full border transition-all"
            style={
              activeCat === cat.key
                ? { background: cat.color, color: "white", borderColor: cat.color, boxShadow: `0 4px 14px ${cat.color}44` }
                : { background: "white", color: "#64748b", borderColor: "#e2e8f0" }
            }
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Tool grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {filtered.map((tool, idx) => {
          const catMeta  = IMG_CAT_META.find(c => c.key === tool.category);
          const catColor = catMeta?.color ?? "#6366f1";
          const catLabel = catMeta?.label ?? "Image";
          return (
            <Link
              key={tool.slug}
              href={`/${tool.slug}`}
              className="matrix-card"
              style={{
                padding: "20px 18px 16px",
                borderRadius: 20,
                background: `linear-gradient(160deg, #ffffff 55%, ${catColor}09 100%)`,
                border: "1.5px solid #eff1f5",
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
              <div className="mc-bar" style={{ background: `linear-gradient(90deg, ${catColor} 0%, ${catColor}bb 60%, ${catColor}44 100%)`, boxShadow: `0 3px 12px ${catColor}50` }} />
              <span className="mc-badge" style={{ background: `${catColor}12`, color: catColor }}>
                <span className="mc-dot" style={{ background: catColor, boxShadow: `0 0 5px ${catColor}80` }} />
                {catLabel}
              </span>
              <p className="mc-name">{tool.name}</p>
              <div className="mc-footer">
                <span className="mc-free">Free · no signup</span>
                <span className="mc-arrow" style={{ background: `${catColor}14`, color: catColor }}>→</span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* ================================================================== */
/* Main Landing Page                                                    */
/* ================================================================== */
function useCountUp(target: number, duration = 1200) {
  const [value, setValue] = useState(0);
  const ref = useRef<HTMLElement>(null);
  const fired = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || fired.current) return;
      fired.current = true;
      obs.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const p = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        setValue(Math.round(eased * target));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    obs.observe(el);
    return () => obs.disconnect();
  }, [target, duration]);
  return { value, ref };
}

export default function HomePage() {
  const [selectedCategory, setSelectedCategory] = useState<"ALL" | PdfToolItem["category"]>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeOp, setActiveOp] = useState(0);
  const [animKey, setAnimKey] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Auth
  const { user, loading: authLoading, logout } = useAuth();
  const router = useRouter();
  const [avatarOpen, setAvatarOpen] = useState(false);
  const avatarRef = useRef<HTMLDivElement>(null);

  // Sign-up state
  const [signupDone, setSignupDone] = useState(false);
  const [signupData, setSignupData] = useState({ name: "", email: "", password: "" });

  // 4 Distinct Premium Popups State
  const [uploadModalOpen, setUploadModalOpen] = useState(false); // Type 1: Spring Scale Modal
  const [securityModalOpen, setSecurityModalOpen] = useState(false); // Type 3: 3D Flip Modal
  const [toast, setToast] = useState<{ title: string; subtitle: string } | null>(null); // Type 4: Kinetic Toast

  // Nav dropdowns
  const [ddOpen,       setDdOpen]       = useState(false);
  const [activeCat,    setActiveCat]    = useState<PdfToolItem["category"]>("ORGANIZE");
  const [imgDdOpen,    setImgDdOpen]    = useState(false);
  const [activeImgCat, setActiveImgCat] = useState<ImageCategory>("EDIT");
  const ddRef    = useRef<HTMLDivElement>(null);
  const imgDdRef = useRef<HTMLDivElement>(null);

  // Mobile nav
  const [mobOpen, setMobOpen] = useState(false);

  // Animated counters for bento stat cards
  const cntPdf = useCountUp(ACTIVE_TOOLS.length, 1100);
  const cntImg = useCountUp(IMAGE_TOOLS.length, 900);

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
      if (ddRef.current    && !ddRef.current.contains(e.target as Node))    setDdOpen(false);
      if (imgDdRef.current && !imgDdRef.current.contains(e.target as Node)) setImgDdOpen(false);
      if (avatarRef.current && !avatarRef.current.contains(e.target as Node)) setAvatarOpen(false);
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
    const SEL = ".lum-reveal, .lum-stagger, .lum-reveal-left, .lum-reveal-right, .lum-reveal-scale, .lum-sec-head";
    const showAll = () =>
      document.querySelectorAll(SEL).forEach((el) => el.classList.add("is-vis"));

    // If browser doesn't support IO, show everything immediately
    if (!("IntersectionObserver" in window)) { showAll(); return; }

    const obs = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-vis");
            obs.unobserve(e.target);
          }
        }),
      { threshold: 0, rootMargin: "0px 0px 0px 0px" }
    );

    document.querySelectorAll(SEL).forEach((el) => obs.observe(el));

    // Safety net: after 600ms reveal anything IO missed (e.g. already-visible elements)
    const fallback = setTimeout(showAll, 600);
    return () => { obs.disconnect(); clearTimeout(fallback); };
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
    showToast(
      `${files.length} file${files.length > 1 ? "s" : ""} selected`,
      "Choose a tool below to process your file."
    );
  };

  const handleSignup = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (signupData.email) params.set("email", signupData.email);
    if (signupData.name) params.set("name", signupData.name);
    router.push(`/signup${params.toString() ? `?${params}` : ""}`);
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
          <div className="hidden md:flex items-center gap-6">
            {/* PDF Tools mega dropdown */}
            <div className="relative" ref={ddRef}>
              <button type="button" onClick={() => { setDdOpen(v => !v); setImgDdOpen(false); }}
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

            {/* Image Tools mega dropdown */}
            <div className="relative" ref={imgDdRef}>
              <button type="button" onClick={() => { setImgDdOpen(v => !v); setDdOpen(false); }}
                className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors cursor-pointer">
                <ImageIcon size={13} />
                Image Tools
                <ChevronDown size={13} className={`transition-transform duration-200 ${imgDdOpen ? "rotate-180" : ""}`} />
              </button>

              {imgDdOpen && (
                <div className="absolute left-0 top-10 z-50 rounded-2xl border border-slate-200/80 shadow-2xl overflow-hidden"
                  style={{ width: 520, background: "rgba(255,255,255,0.98)", backdropFilter: "blur(20px)", animation: "lum-fade-up 0.18s cubic-bezier(0.22,1,0.36,1) both" }}>
                  {/* Category tabs */}
                  <div style={{ display: "flex", gap: 2, padding: "12px 12px 0", borderBottom: "1px solid #f1f5f9" }}>
                    {IMG_CAT_META.filter(c => c.key !== "ALL").map(cat => {
                      const isActive = cat.key === activeImgCat;
                      return (
                        <button key={cat.key} type="button"
                          onMouseEnter={() => setActiveImgCat(cat.key as ImageCategory)}
                          onClick={() => setActiveImgCat(cat.key as ImageCategory)}
                          style={{ fontSize: 11, fontWeight: 700, padding: "7px 10px", borderRadius: "9px 9px 0 0", border: "none", cursor: "pointer", transition: "all 140ms", color: isActive ? cat.color : "#64748b", background: isActive ? `${cat.color}0f` : "transparent", borderBottom: isActive ? `2px solid ${cat.color}` : "2px solid transparent", whiteSpace: "nowrap" as const }}>
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                  {/* Tools grid */}
                  <div style={{ padding: "14px 16px 10px" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "2px 12px" }}>
                      {IMAGE_TOOLS.filter(t => t.category === activeImgCat).map(t => {
                        const catColor = IMG_CAT_META.find(c => c.key === activeImgCat)?.color ?? "#6366f1";
                        return (
                          <Link key={t.slug} href={`/${t.slug}`} onClick={() => setImgDdOpen(false)}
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
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 16px 12px", borderTop: "1px solid #f1f5f9", background: "#f0fdf4" }}>
                    <span style={{ fontSize: 11, color: "#94a3b8", fontWeight: 500 }}>{IMAGE_TOOLS.length} tools · free &amp; unlimited</span>
                    <Link href="/#image-tools" onClick={() => setImgDdOpen(false)} className="lum-btn-primary text-xs px-4 py-2" style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)" }}>View All</Link>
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
            {authLoading ? (
              <div style={{ width: 72, height: 32, borderRadius: 999, background: "rgba(0,0,0,0.05)" }} />
            ) : user ? (
              <div className="relative" ref={avatarRef}>
                <button type="button" onClick={() => setAvatarOpen(v => !v)}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-slate-100 transition-colors">
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center text-xs font-bold">
                    {user.full_name?.[0]?.toUpperCase() ?? user.email[0].toUpperCase()}
                  </div>
                  <ChevronDown size={12} className="text-slate-400" />
                </button>
                {avatarOpen && (
                  <div className="absolute right-0 top-11 z-50 rounded-2xl border border-slate-200 shadow-xl bg-white overflow-hidden" style={{ width: 240 }}>
                    <div style={{ padding: "14px 16px 12px", borderBottom: "1px solid #f1f5f9" }}>
                      <p style={{ fontWeight: 600, fontSize: 14, color: "#0f172a", margin: 0 }}>{user.full_name ?? user.email.split("@")[0]}</p>
                      <p style={{ fontSize: 12, color: "#94a3b8", margin: "2px 0 0" }}>{user.email}</p>
                      <span style={{ display: "inline-block", marginTop: 6, fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 100, background: "rgba(79,70,229,0.08)", color: "#4f46e5", textTransform: "capitalize" }}>
                        {user.plan_tier} plan
                      </span>
                    </div>
                    <Link href="/dashboard" onClick={() => setAvatarOpen(false)}
                      style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", fontSize: 13, fontWeight: 500, color: "#334155", textDecoration: "none" }}
                      onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = "#f8fafc"}
                      onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = "transparent"}>
                      <LayoutDashboard size={14} style={{ color: "#94a3b8" }} /> Dashboard
                    </Link>
                    <button onClick={() => { logout(); setAvatarOpen(false); }}
                      style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", fontSize: 13, fontWeight: 500, color: "#ef4444", background: "none", border: "none", cursor: "pointer", width: "100%", borderTop: "1px solid #f1f5f9" }}
                      onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = "#fef2f2"}
                      onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = "transparent"}>
                      <LogOut size={14} /> Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link href="/login" className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600 px-3 py-2 rounded-xl transition-colors">
                  <LogIn size={14} strokeWidth={2.2} />
                  Log in
                </Link>
                <Link href="/signup" className="flex items-center gap-1.5 text-sm font-bold text-white px-4 py-2 rounded-xl transition-all hover:opacity-90"
                  style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)", boxShadow: "0 2px 10px rgba(79,70,229,0.3)" }}>
                  Sign up — free
                </Link>
              </>
            )}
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
            {user ? (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 0 12px", width: "100%" }}>
                  <div style={{ width: 36, height: 36, borderRadius: "50%", background: "linear-gradient(135deg,#4f46e5,#7c3aed)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, flexShrink: 0 }}>
                    {user.full_name?.[0]?.toUpperCase() ?? user.email[0].toUpperCase()}
                  </div>
                  <div>
                    <p style={{ fontWeight: 600, fontSize: 13, color: "#0f172a", margin: 0 }}>{user.full_name ?? user.email.split("@")[0]}</p>
                    <p style={{ fontSize: 11, color: "#94a3b8", margin: 0 }}>{user.plan_tier} plan</p>
                  </div>
                </div>
                <Link href="/dashboard" className="mob-nav-auth-signup" onClick={() => setMobOpen(false)}>Dashboard</Link>
                <button onClick={() => { logout(); setMobOpen(false); }}
                  style={{ flex: 1, padding: "10px 20px", borderRadius: 12, border: "1px solid #fee2e2", background: "#fff5f5", color: "#ef4444", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="mob-nav-auth-login" onClick={() => setMobOpen(false)}>Log in</Link>
                <Link href="/signup" className="mob-nav-auth-signup" onClick={() => setMobOpen(false)}>Sign up free</Link>
              </>
            )}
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
            <p style={{ fontSize: 10, fontWeight: 800, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.1em", padding: "0 4px 8px" }}>PDF Tools</p>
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
            <p style={{ fontSize: 10, fontWeight: 800, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.1em", padding: "12px 4px 8px", borderTop: "1px solid #f1f5f9", marginTop: 8 }}>Image Tools</p>
            {IMG_CAT_META.filter(c => c.key !== "ALL").map(cat => {
              const tools = IMAGE_TOOLS.filter(t => t.category === cat.key);
              return (
                <div key={cat.key}>
                  <p className="mob-nav-cat-head" style={{ color: cat.color }}>{cat.label}</p>
                  <div className="mob-nav-cat-grid">
                    {tools.map(t => (
                      <Link key={t.slug} href={`/${t.slug}`} className="mob-nav-tool" onClick={() => setMobOpen(false)}>
                        {t.name}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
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
        {/* Premium aurora gradient mesh */}
        <div className="lum-hero-aurora" aria-hidden="true" />
        {/* Subtle dot grid */}
        <div className="lum-hero-dots" aria-hidden="true" />

        {/* Ambient Floating Glass Pills (Desktop) */}
        <div className="hidden lg:flex items-center gap-2.5 px-3.5 py-2 rounded-2xl lum-glass absolute left-4 top-20 lum-float-a lum-hero-pill">
          <span className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center text-xs font-bold">
            PDF
          </span>
          <div className="text-left">
            <p className="text-xs font-semibold text-slate-800">Annual_Report.pdf</p>
            <p className="text-[11px] font-semibold text-indigo-600">-62% Size</p>
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-2.5 px-3.5 py-2 rounded-2xl lum-glass absolute right-4 top-24 lum-float-b lum-hero-pill">
          <span className="w-7 h-7 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center text-xs font-bold">
            OCR
          </span>
          <div className="text-left">
            <p className="text-xs font-semibold text-slate-800">Hindi_Marathi_Scan.pdf</p>
            <p className="text-[11px] font-medium text-indigo-600">Searchable Ready</p>
          </div>
        </div>

        {/* Eyebrow Pill — premium animated gradient border */}
        <div className="lum-eyebrow mb-6 lum-hero-enter-1" style={{ position: "relative", display: "inline-flex" }}>
          <span className="lum-eyebrow-dot" />
          DoxPDF Engine 2.0 — Local-First &amp; Hindi/Marathi OCR
        </div>

        {/* Main Display Headline */}
        <h1 className="lum-display text-4xl sm:text-6xl font-extrabold text-slate-900 leading-[1.06] max-w-3xl mx-auto lum-hero-enter-2">
          One Workspace.
          <br />
          <span className="lum-grad-text lum-anim-grad">Every PDF Format.</span>
        </h1>

        <p className="text-slate-600 text-base sm:text-lg max-w-2xl mx-auto mt-5 leading-relaxed lum-hero-enter-3">
          Merge, split, compress, sign, and convert with {ACTIVE_TOOLS.length} precision PDF tools.
          Everyday edits run inside your browser for instant speed and zero-upload privacy.
        </p>

        {/* Micro Trust Row */}
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mt-6 text-xs font-medium text-slate-500 lum-hero-enter-3">
          <span className="flex items-center gap-1.5">
            <span className="text-indigo-500 font-bold">✓</span> {ACTIVE_TOOLS.length} PDF Tools Supported
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-indigo-500 font-bold">🔒</span> AES-256 & Local-First
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-indigo-400 font-bold">⚡</span> Instant Browser Speed
          </span>
        </div>

        {/* hidden file input kept for upload modal */}
        <input ref={fileInputRef} type="file" multiple accept=".pdf,image/*" className="hidden" onChange={(e) => handleFilesAdded(e.target.files)} />
      </section>

      {/* ── Marquee Tool Band ──────────────────────────────────────── */}
      <div className="py-4 overflow-hidden border-y border-slate-100/80" style={{ background: "linear-gradient(180deg,#fbfcff,#f8f9ff)" }}>
        <div className="lum-marquee-wrap">
          <div className="lum-marquee-track">
            {[...ACTIVE_TOOLS.map(t => t.name), ...IMAGE_TOOLS.map(t => t.name),
              ...ACTIVE_TOOLS.map(t => t.name), ...IMAGE_TOOLS.map(t => t.name)].map((name, idx) => (
              <span key={idx} className="lum-marquee-item">{name}</span>
            ))}
          </div>
        </div>
      </div>

      {/* ── Platform Bento Stats ───────────────────────────────────── */}
      <section id="workspace" className="max-w-6xl mx-auto px-5 pb-16">
        {/* Section header */}
        <div className="text-center mb-10 lum-sec-head">
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 mb-2">Platform Overview</p>
          <h2 className="lum-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Built for precision &amp; privacy
          </h2>
          <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto">
            Every tool runs at zero-latency — most process entirely in your browser with no data leaving your device.
          </p>
        </div>

        {/* Bento grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lum-stagger">

          {/* ── Stat: PDF Tools */}
          <div className="lum-card p-6 relative overflow-hidden group" style={{ background: "linear-gradient(145deg,#ffffff,#f5f3ff)" }}>
            <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: "linear-gradient(90deg,#4f46e5,#7c3aed)" }} />
            <p style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: "#7c3aed", marginBottom: 8 }}>PDF Suite</p>
            <p ref={cntPdf.ref as React.RefObject<HTMLParagraphElement>} style={{ fontSize: 56, fontWeight: 900, lineHeight: 1, background: "linear-gradient(135deg,#4f46e5,#7c3aed)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", fontFamily: "var(--font-display, inherit)" }}>{cntPdf.value}+</p>
            <p style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", marginTop: 4 }}>PDF Tools</p>
            <p style={{ fontSize: 12, color: "#64748b", marginTop: 4, lineHeight: 1.5 }}>Merge, compress, convert, OCR, sign, protect &amp; more — all free.</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 14 }}>
              {["Merge", "Compress", "OCR", "Sign", "Convert"].map(t => (
                <span key={t} style={{ fontSize: 10, fontWeight: 700, padding: "3px 10px", borderRadius: 999, background: "rgba(79,70,229,0.08)", color: "#4f46e5" }}>{t}</span>
              ))}
            </div>
            <Link href="/#tools" style={{ display: "inline-flex", alignItems: "center", gap: 5, marginTop: 16, fontSize: 12, fontWeight: 700, color: "#4f46e5", textDecoration: "none" }}>
              Explore all tools <span>→</span>
            </Link>
          </div>

          {/* ── Stat: Image Tools */}
          <div className="lum-card p-6 relative overflow-hidden" style={{ background: "linear-gradient(145deg,#ffffff,#f5f3ff)" }}>
            <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: "linear-gradient(90deg,#4f46e5,#7c3aed)" }} />
            <p style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: "#4f46e5", marginBottom: 8 }}>Image Suite</p>
            <p ref={cntImg.ref as React.RefObject<HTMLParagraphElement>} style={{ fontSize: 56, fontWeight: 900, lineHeight: 1, background: "linear-gradient(135deg,#4f46e5,#7c3aed)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", fontFamily: "var(--font-display, inherit)" }}>{cntImg.value}</p>
            <p style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", marginTop: 4 }}>Image Tools</p>
            <p style={{ fontSize: 12, color: "#64748b", marginTop: 4, lineHeight: 1.5 }}>Compress, crop, blur, remove BG, convert &amp; create memes.</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 14 }}>
              {["Compress", "Crop", "Blur Face", "Remove BG", "HTML→IMG"].map(t => (
                <span key={t} style={{ fontSize: 10, fontWeight: 700, padding: "3px 10px", borderRadius: 999, background: "rgba(79,70,229,0.08)", color: "#4f46e5" }}>{t}</span>
              ))}
            </div>
            <Link href="/#image-tools" style={{ display: "inline-flex", alignItems: "center", gap: 5, marginTop: 16, fontSize: 12, fontWeight: 700, color: "#4f46e5", textDecoration: "none" }}>
              Explore all tools <span>→</span>
            </Link>
          </div>

          {/* ── Privacy card */}
          <div className="lum-card p-6 relative overflow-hidden" style={{ background: "linear-gradient(145deg,#ffffff,#f5f3ff)" }}>
            <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: "linear-gradient(90deg,#4f46e5,#6366f1)" }} />
            <p style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: "#4f46e5", marginBottom: 8 }}>Privacy First</p>
            <p style={{ fontSize: 56, fontWeight: 900, lineHeight: 1, background: "linear-gradient(135deg,#4f46e5,#6366f1)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", fontFamily: "var(--font-display, inherit)" }}>0</p>
            <p style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", marginTop: 4 }}>Files Uploaded</p>
            <p style={{ fontSize: 12, color: "#64748b", marginTop: 4, lineHeight: 1.5 }}>Most tools run 100% in your browser — your files never leave your device.</p>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 16, padding: "10px 14px", borderRadius: 12, background: "rgba(79,70,229,0.07)", border: "1px solid rgba(79,70,229,0.15)" }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#6366f1", boxShadow: "0 0 8px rgba(99,102,241,0.6)", flexShrink: 0 }} />
              <span style={{ fontSize: 12, fontWeight: 600, color: "#3730a3" }}>Local engine active — zero server contact</span>
            </div>
          </div>

          {/* ── Speed + Free card (wide) */}
          <div className="sm:col-span-2 lum-card p-6 relative overflow-hidden" style={{ background: "linear-gradient(135deg,#0f172a,#1e1b4b)" }}>
            <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 20% 50%, rgba(99,102,241,0.25), transparent 60%), radial-gradient(ellipse at 80% 20%, rgba(124,58,237,0.2), transparent 60%)", pointerEvents: "none" }} />
            <div style={{ position: "relative", zIndex: 1 }}>
              <p style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: "rgba(165,180,252,0.9)", marginBottom: 12 }}>Always Free</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-end" }}>
                <div>
                  <p style={{ fontSize: 48, fontWeight: 900, lineHeight: 1, color: "white", fontFamily: "var(--font-display, inherit)" }}>100%</p>
                  <p style={{ fontSize: 14, fontWeight: 600, color: "rgba(255,255,255,0.7)", marginTop: 2 }}>Free · No subscription</p>
                </div>
                <div style={{ flex: 1, minWidth: 160 }}>
                  <p style={{ fontSize: 13, color: "rgba(255,255,255,0.6)", lineHeight: 1.6 }}>
                    No hidden paywalls, no watermarks, no sign-up required. Use all 51 tools completely free, forever.
                  </p>
                </div>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 20 }}>
                {[
                  { label: "No watermarks", icon: "✓" },
                  { label: "No file limits", icon: "✓" },
                  { label: "No account needed", icon: "✓" },
                  { label: "No ads", icon: "✓" },
                ].map(item => (
                  <span key={item.label} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, padding: "5px 12px", borderRadius: 999, background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.85)", border: "1px solid rgba(255,255,255,0.1)" }}>
                    <span style={{ color: "#818cf8", fontSize: 11 }}>{item.icon}</span> {item.label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* ── Processing speed card */}
          <div className="lum-card p-6 relative overflow-hidden" style={{ background: "linear-gradient(145deg,#ffffff,#f5f3ff)" }}>
            <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: "linear-gradient(90deg,#4f46e5,#6366f1)" }} />
            <p style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: "#4f46e5", marginBottom: 8 }}>Performance</p>
            <p style={{ fontSize: 56, fontWeight: 900, lineHeight: 1, background: "linear-gradient(135deg,#4f46e5,#6366f1)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", fontFamily: "var(--font-display, inherit)" }}>&lt;3s</p>
            <p style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", marginTop: 4 }}>Avg. Processing</p>
            <p style={{ fontSize: 12, color: "#64748b", marginTop: 4, lineHeight: 1.5 }}>Client-side tools process instantly. Server tools complete in under 3 seconds for typical documents.</p>
            <button type="button" onClick={() => setUploadModalOpen(true)}
              style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 16, fontSize: 12, fontWeight: 700, padding: "8px 16px", borderRadius: 10, background: "linear-gradient(135deg,#4f46e5,#6366f1)", color: "white", border: "none", cursor: "pointer", boxShadow: "0 4px 14px rgba(217,119,6,0.3)" }}>
              Try it now →
            </button>
          </div>

        </div>
      </section>

      {/* Section separator */}
      <div className="max-w-6xl mx-auto px-5 py-2"><div className="lum-sep" /></div>

      {/* ── How It Works ──────────────────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-5 pb-24">
        {/* Header */}
        <div className="text-center mb-12 lum-sec-head">
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 mb-2">Simple by design</p>
          <h2 className="lum-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Three steps, zero friction
          </h2>
        </div>

        {/* Steps */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative lum-stagger">
          {/* connector line (desktop only) */}
          <div className="hidden md:block absolute top-10 left-[calc(16.6%+12px)] right-[calc(16.6%+12px)] h-px" style={{ background: "linear-gradient(90deg, transparent 0%, #e2e8f0 20%, #e2e8f0 80%, transparent 100%)" }} />

          {[
            {
              step: "01",
              color: "#4f46e5",
              grad: "linear-gradient(135deg,#4f46e5,#7c3aed)",
              title: "Pick a tool",
              desc: "Choose from 51 specialised PDF and image tools — no account, no setup, just click.",
              items: ["Merge PDF", "Compress Image", "OCR PDF", "Remove BG"],
              cta: { label: "Browse all tools", href: "/#tools" },
            },
            {
              step: "02",
              color: "#4338ca",
              grad: "linear-gradient(135deg,#4338ca,#4f46e5)",
              title: "Drop your file",
              desc: "Drag a file onto the tool page, or click to browse from your device — instant staging.",
              items: ["Browser-local processing", "Multi-file batch support", "Drag & drop anywhere", "Up to 500 MB"],
              cta: { label: "See privacy details", href: "#" },
            },
            {
              step: "03",
              color: "#4f46e5",
              grad: "linear-gradient(135deg,#4338ca,#4f46e5)",
              title: "Download instantly",
              desc: "Get your result in seconds. Files auto-delete from our servers in 10 minutes — guaranteed.",
              items: ["No watermarks", "Original quality", "Auto-purge in 10 min", "No account needed"],
              cta: { label: "Start for free", href: "/signup" },
            },
          ].map((s, i) => (
            <div key={i} className="lum-card p-7 relative" style={{ background: "linear-gradient(160deg,#ffffff,#f8faff)" }}>
              {/* Step number bubble */}
              <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 44, height: 44, borderRadius: "50%", background: s.grad, color: "white", fontSize: 14, fontWeight: 900, marginBottom: 20, boxShadow: `0 6px 20px ${s.color}40`, position: "relative", zIndex: 1 }}>
                {s.step}
              </div>

              {/* Accent bar */}
              <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: s.grad, borderRadius: "12px 12px 0 0" }} />

              <h3 style={{ fontSize: 20, fontWeight: 800, color: "#0f172a", marginBottom: 8, letterSpacing: "-0.01em" }}>{s.title}</h3>
              <p style={{ fontSize: 13, color: "#64748b", lineHeight: 1.65, marginBottom: 18 }}>{s.desc}</p>

              <ul style={{ listStyle: "none", padding: 0, margin: "0 0 20px", display: "flex", flexDirection: "column", gap: 8 }}>
                {s.items.map(item => (
                  <li key={item} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 600, color: "#334155" }}>
                    <span style={{ width: 18, height: 18, borderRadius: "50%", background: `${s.color}12`, color: s.color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 800, flexShrink: 0 }}>✓</span>
                    {item}
                  </li>
                ))}
              </ul>

              <Link href={s.cta.href} style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 700, color: s.color, textDecoration: "none" }}
                onMouseEnter={e => (e.currentTarget as HTMLElement).style.textDecoration = "underline"}
                onMouseLeave={e => (e.currentTarget as HTMLElement).style.textDecoration = "none"}>
                {s.cta.label} →
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* ── Universal Matrix — Premium Animated Tool Grid ──────────── */}
      <section id="tools" className="relative max-w-6xl mx-auto px-5 pb-28" style={{ overflow: "visible" }}>

        {/* Floating ambient blobs */}
        <div style={{ position: "absolute", top: -40, left: "8%",   width: 360, height: 360, borderRadius: "50%", background: "radial-gradient(circle, rgba(79,70,229,0.07), transparent 70%)", filter: "blur(50px)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", top: "30%", right: "4%", width: 280, height: 280, borderRadius: "50%", background: "radial-gradient(circle, rgba(124,58,237,0.06), transparent 70%)", filter: "blur(60px)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", bottom: "15%", left: "35%", width: 220, height: 220, borderRadius: "50%", background: "radial-gradient(circle, rgba(99,102,241,0.05), transparent 70%)", filter: "blur(55px)", pointerEvents: "none" }} />

        <div style={{ position: "relative", zIndex: 1 }}>

          {/* ── Section Header ── */}
          <div className="text-center max-w-3xl mx-auto mb-12 lum-sec-head">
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
                background: "linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#a855f7 100%)",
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
                { icon: "✓", color: "#4f46e5", bg: "rgba(79,70,229,0.08)",  text: "All free · no signup" },
                { icon: "⚡", color: "#6366f1", bg: "rgba(99,102,241,0.08)", text: "Instant browser launch" },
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

      {/* ── Image Tools Section ────────────────────────────────────── */}
      <ImageToolsSection />

      {/* ── Popular Studios Grid ───────────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-5 pb-24">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8 lum-sec-head">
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
            <Link key={s.title} href={`/${s.slug}`} className="lum-card lum-card-hover lum-shine-card lum-studio-card p-5 flex flex-col justify-between">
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
      <section id="features" className="max-w-6xl mx-auto px-5 pb-24">
        <div className="text-center max-w-2xl mx-auto mb-10 lum-sec-head">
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
      <section className="max-w-6xl mx-auto px-5 pb-24">
        <div className="lum-card p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center lum-reveal-scale">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-full mb-4">
              <span className="w-2 h-2 rounded-full bg-indigo-500 lum-pulse-dot" />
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

            <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-indigo-900">
                  Local Browser Processing Active
                </p>
                <p className="text-[11px] text-indigo-700">
                  Everyday PDF edits run directly in your device memory.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSecurityModalOpen(true)}
                className="px-3 py-1.5 rounded-full bg-white text-indigo-700 border border-indigo-200 text-xs font-bold hover:bg-indigo-600 hover:text-white transition-colors shrink-0 cursor-pointer"
              >
                Inspect
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── Free Account Sign-Up Section ───────────────────────────── */}
      <section className="max-w-5xl mx-auto px-5 pb-24">
        <div className="lum-card p-8 sm:p-10 grid grid-cols-1 md:grid-cols-2 gap-8 items-center bg-gradient-to-br from-white via-white to-indigo-50/60 lum-reveal-scale">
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
                <span className="text-indigo-500 font-bold">✓</span> All {ACTIVE_TOOLS.length} PDF tools unlocked
              </li>
              <li className="flex items-center gap-2">
                <span className="text-indigo-500 font-bold">✓</span> Local browser processing by default
              </li>
              <li className="flex items-center gap-2">
                <span className="text-indigo-500 font-bold">✓</span> Verifiable signature audit trails
              </li>
            </ul>
          </div>

          {user ? (
            <div className="p-6 rounded-2xl bg-indigo-50 border border-indigo-100 text-center">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white font-bold text-lg flex items-center justify-center mx-auto mb-3">
                {user.full_name?.[0]?.toUpperCase() ?? user.email[0].toUpperCase()}
              </div>
              <h3 className="lum-display text-lg font-bold text-slate-900">Welcome back{user.full_name ? `, ${user.full_name.split(" ")[0]}` : ""}!</h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                Your workspace is ready. All {ACTIVE_TOOLS.length} tools are available.
              </p>
              <div className="flex flex-col gap-2 mt-5">
                <Link href="/dashboard" className="lum-btn-primary text-xs px-5 py-2.5">
                  Go to Dashboard →
                </Link>
                <Link href="/merge-pdf" className="text-xs font-medium text-indigo-600 hover:underline py-1">
                  Open PDF Tools
                </Link>
              </div>
            </div>
          ) : signupDone ? (
            <div className="p-6 rounded-2xl bg-indigo-50 border border-indigo-200 text-center">
              <div className="w-12 h-12 rounded-full bg-indigo-500 text-white font-bold text-xl flex items-center justify-center mx-auto mb-3">
                ✓
              </div>
              <h3 className="lum-display text-xl font-bold text-slate-900">Almost there!</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Redirecting you to create your account…
              </p>
            </div>
          ) : (
            <form onSubmit={handleSignup} className="space-y-3">
              <input
                type="text"
                placeholder="Your name (optional)"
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
      <section id="faq" className="max-w-3xl mx-auto px-5 pb-24">
        <div className="text-center mb-8 lum-sec-head">
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 mb-2">
            Questions
          </p>
          <h2 className="lum-display text-3xl font-extrabold text-slate-900">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-3 lum-stagger">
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
            <div className="md:col-span-4">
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
              <div className="inline-flex items-center gap-2 mt-4 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-[11px] font-semibold text-indigo-700">
                <span className="w-2 h-2 rounded-full bg-indigo-500" />
                All PDF engines operational
              </div>
            </div>

            <div className="md:col-span-2">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                Popular PDF Tools
              </h4>
              <div className="flex flex-col gap-2 text-xs text-slate-600 font-medium">
                {["merge-pdf", "compress-pdf", "pdf-to-word", "split-pdf", "ocr-pdf", "esign-pdf"].map(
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
                Image Tools
              </h4>
              <div className="flex flex-col gap-2 text-xs text-slate-600 font-medium">
                {["compress-image", "remove-background", "photo-editor", "resize-image", "blur-face", "html-to-image"].map(
                  (slug) => (
                    <Link key={slug} href={`/${slug}`} className="hover:text-indigo-600">
                      {IMAGE_TOOLS.find(t => t.slug === slug)?.name ?? titleFromSlug(slug)}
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
                <a href="#tools" className="hover:text-indigo-600">All PDF Tools</a>
                <a href="#image-tools" className="hover:text-indigo-600">All Image Tools</a>
                <Link href="/dashboard" className="hover:text-indigo-600">Dashboard</Link>
                <Link href="/dashboard/signatures" className="hover:text-indigo-600">Signatures</Link>
              </div>
            </div>

            <div className="md:col-span-2">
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
            className="lum-modal-flip w-full max-w-md rounded-3xl bg-white border border-indigo-100 shadow-2xl p-6 sm:p-7"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Security architecture"
          >
            <div className="flex items-center justify-between mb-4">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-full">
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
            <span className="w-7 h-7 rounded-full bg-indigo-500 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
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