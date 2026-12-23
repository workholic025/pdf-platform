"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ACTIVE_TOOLS, PdfToolItem } from "@/config/tools";
import { IMAGE_TOOLS, ImageCategory } from "@/config/image-tools";
import { ChevronDown, X, Menu, LogIn, LayoutDashboard, LogOut, User, Shield, Grid3X3, ImageIcon } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import ToolIcon from "@/components/ToolIcon";

const CATS: Array<{ key: PdfToolItem["category"]; label: string; color: string }> = [
  { key: "ORGANIZE",           label: "Organize",    color: "#2563eb" },
  { key: "OPTIMIZE",           label: "Optimize",    color: "#7c3aed" },
  { key: "CONVERT TO PDF",     label: "To PDF",      color: "#10b981" },
  { key: "CONVERT FROM PDF",   label: "From PDF",    color: "#f59e0b" },
  { key: "EDIT & FORMS",       label: "Edit",        color: "#ec4899" },
  { key: "SECURITY & SIGN",    label: "Security",    color: "#059669" },
  { key: "EXTRACT & WORKFLOW", label: "Extract",     color: "#0ea5e9" },
];

const IMG_CATS: Array<{ key: ImageCategory; label: string; color: string }> = [
  { key: "EDIT",     label: "Edit",     color: "#ec4899" },
  { key: "CONVERT",  label: "Convert",  color: "#059669" },
  { key: "OPTIMIZE", label: "Optimize", color: "#7c3aed" },
  { key: "CREATE",   label: "Create",   color: "#f59e0b" },
  { key: "AI",       label: "AI Tools", color: "#10b981" },
];

const APP_GRID = [
  { href: "/dashboard",          label: "Dashboard",  icon: "📊" },
  { href: "/#features",          label: "Features",   icon: "⚡" },
  { href: "/dashboard/billing/plans", label: "Pricing", icon: "💎" },
  { href: "/#faq",               label: "Help",       icon: "❓" },
  { href: "/dashboard/security", label: "Security",   icon: "🔒" },
  { href: "/dashboard/settings/regions", label: "Regions", icon: "🌍" },
];

export default function ToolNav() {
  const { user, loading: authLoading, logout } = useAuth();
  const router = useRouter();
  const [ddOpen,      setDdOpen]      = useState(false);
  const [imgDdOpen,   setImgDdOpen]   = useState(false);
  const [mobOpen,     setMobOpen]     = useState(false);
  const [activeCat,   setActiveCat]   = useState<PdfToolItem["category"]>("ORGANIZE");
  const [activeImgCat, setActiveImgCat] = useState<ImageCategory>("EDIT");
  const [avatarOpen,  setAvatarOpen]  = useState(false);
  const [gridOpen,    setGridOpen]    = useState(false);
  const ddRef     = useRef<HTMLDivElement>(null);
  const imgDdRef  = useRef<HTMLDivElement>(null);
  const avatarRef = useRef<HTMLDivElement>(null);
  const gridRef   = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ddRef.current && !ddRef.current.contains(e.target as Node)) setDdOpen(false);
      if (imgDdRef.current && !imgDdRef.current.contains(e.target as Node)) setImgDdOpen(false);
      if (avatarRef.current && !avatarRef.current.contains(e.target as Node)) setAvatarOpen(false);
      if (gridRef.current && !gridRef.current.contains(e.target as Node)) setGridOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobOpen]);

  const activeCatData = CATS.find(c => c.key === activeCat) ?? CATS[0];
  const activeTools   = ACTIVE_TOOLS.filter(t => t.category === activeCat);

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  const avatarLetter = user?.full_name?.[0]?.toUpperCase() ?? user?.email?.[0]?.toUpperCase() ?? "U";

  return (
    <>
      <header className="lum-nav-wrap" style={{ marginBottom: 8 }}>
        <nav className="lum-nav" aria-label="Main navigation">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 font-bold text-slate-900 text-base" style={{ flexShrink: 0 }}>
            <span className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-violet-600 text-white flex items-center justify-center text-xs font-extrabold shadow-md shadow-indigo-500/30">
              D
            </span>
            <span className="lum-display tracking-tight text-lg">
              Dox<span className="lum-grad-text">PDF</span>
            </span>
          </Link>

          {/* Desktop centre links */}
          <div className="hidden md:flex items-center gap-6">
            {/* PDF Tools dropdown */}
            <div className="relative" ref={ddRef}>
              <button
                type="button"
                onClick={() => setDdOpen(v => !v)}
                className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors cursor-pointer"
              >
                PDF Tools
                <ChevronDown size={13} className={`transition-transform duration-200 ${ddOpen ? "rotate-180" : ""}`} />
              </button>

              {ddOpen && (
                <div
                  className="absolute left-0 top-10 z-50 rounded-2xl border border-slate-200/80 shadow-2xl overflow-hidden"
                  style={{ width: 580, background: "rgba(255,255,255,0.98)", backdropFilter: "blur(20px)", animation: "lum-fade-up 0.18s cubic-bezier(0.22,1,0.36,1) both" }}
                >
                  {/* Category tabs */}
                  <div style={{ display: "flex", gap: 2, padding: "12px 12px 0", borderBottom: "1px solid #f1f5f9", paddingBottom: 0 }}>
                    {CATS.map(cat => {
                      const isActive = cat.key === activeCat;
                      return (
                        <button key={cat.key} type="button" onMouseEnter={() => setActiveCat(cat.key)} onClick={() => setActiveCat(cat.key)}
                          style={{ fontSize: 11, fontWeight: 700, padding: "7px 10px", borderRadius: "9px 9px 0 0", border: "none", cursor: "pointer", transition: "all 140ms",
                            color: isActive ? cat.color : "#64748b", background: isActive ? `${cat.color}0f` : "transparent",
                            borderBottom: isActive ? `2px solid ${cat.color}` : "2px solid transparent", whiteSpace: "nowrap" }}>
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                  {/* Tools grid */}
                  <div style={{ padding: "14px 16px 10px" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "2px 12px" }}>
                      {activeTools.map(t => (
                        <Link key={t.slug} href={`/${t.slug}`} onClick={() => setDdOpen(false)}
                          style={{ fontSize: 12.5, fontWeight: 500, color: "#334155", padding: "6px 8px", borderRadius: 8, textDecoration: "none", display: "flex", alignItems: "center", gap: 6, transition: "all 120ms", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = `${activeCatData.color}0d`; (e.currentTarget as HTMLElement).style.color = activeCatData.color; }}
                          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "#334155"; }}>
                          <ToolIcon slug={t.slug} size={20} />
                          {t.name}
                        </Link>
                      ))}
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

            {/* Image Tools dropdown */}
            <div className="relative" ref={imgDdRef}>
              <button
                type="button"
                onClick={() => { setImgDdOpen(v => !v); setDdOpen(false); }}
                className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-green-600 transition-colors cursor-pointer"
              >
                <ImageIcon size={13} />
                Image Tools
                <ChevronDown size={13} className={`transition-transform duration-200 ${imgDdOpen ? "rotate-180" : ""}`} />
              </button>

              {imgDdOpen && (
                <div
                  className="absolute left-0 top-10 z-50 rounded-2xl border border-slate-200/80 shadow-2xl overflow-hidden"
                  style={{ width: 520, background: "rgba(255,255,255,0.98)", backdropFilter: "blur(20px)", animation: "lum-fade-up 0.18s cubic-bezier(0.22,1,0.36,1) both" }}
                >
                  {/* Category tabs */}
                  <div style={{ display: "flex", gap: 2, padding: "12px 12px 0", borderBottom: "1px solid #f1f5f9" }}>
                    {IMG_CATS.map(cat => {
                      const isActive = cat.key === activeImgCat;
                      return (
                        <button key={cat.key} type="button" onMouseEnter={() => setActiveImgCat(cat.key)} onClick={() => setActiveImgCat(cat.key)}
                          style={{ fontSize: 11, fontWeight: 700, padding: "7px 10px", borderRadius: "9px 9px 0 0", border: "none", cursor: "pointer", transition: "all 140ms",
                            color: isActive ? cat.color : "#64748b", background: isActive ? `${cat.color}0f` : "transparent",
                            borderBottom: isActive ? `2px solid ${cat.color}` : "2px solid transparent", whiteSpace: "nowrap" }}>
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                  {/* Tools grid */}
                  <div style={{ padding: "14px 16px 10px" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "2px 12px" }}>
                      {IMAGE_TOOLS.filter(t => t.category === activeImgCat).map(t => {
                        const catColor = IMG_CATS.find(c => c.key === activeImgCat)?.color ?? "#10b981";
                        return (
                          <Link key={t.slug} href={`/${t.slug}`} onClick={() => setImgDdOpen(false)}
                            style={{ fontSize: 12.5, fontWeight: 500, color: "#334155", padding: "6px 8px", borderRadius: 8, textDecoration: "none", display: "flex", alignItems: "center", gap: 6, transition: "all 120ms", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = `${catColor}0d`; (e.currentTarget as HTMLElement).style.color = catColor; }}
                            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "#334155"; }}>
                            <ToolIcon slug={t.slug} size={20} />
                            {t.name}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                  {/* Footer */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 16px 12px", borderTop: "1px solid #f1f5f9", background: "#f0fdf4" }}>
                    <span style={{ fontSize: 11, color: "#94a3b8", fontWeight: 500 }}>{IMAGE_TOOLS.length} tools · free &amp; unlimited</span>
                    <Link href="/#image-tools" onClick={() => setImgDdOpen(false)} className="lum-btn-primary text-xs px-4 py-2" style={{ background: "linear-gradient(135deg,#059669,#10b981)" }}>View All</Link>
                  </div>
                </div>
              )}
            </div>

            <Link href="/#features" className="text-sm font-medium text-slate-500 hover:text-indigo-600 transition-colors">Features</Link>
            <Link href="/#faq" className="text-sm font-medium text-slate-500 hover:text-indigo-600 transition-colors">FAQ</Link>
          </div>

          {/* Desktop auth section */}
          <div className="hidden md:flex items-center gap-2">
            {authLoading ? (
              <div style={{ width: 72, height: 32, borderRadius: 999, background: "rgba(0,0,0,0.05)" }} />
            ) : user ? (
              <>
                {/* 9-dot app grid */}
                <div className="relative" ref={gridRef}>
                  <button type="button" onClick={() => setGridOpen(v => !v)}
                    className="flex items-center justify-center w-9 h-9 rounded-xl text-slate-500 hover:bg-slate-100 transition-colors">
                    <Grid3X3 size={16} />
                  </button>
                  {gridOpen && (
                    <div className="absolute right-0 top-11 z-50 rounded-2xl border border-slate-200 shadow-xl bg-white p-3" style={{ width: 220 }}>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 4 }}>
                        {APP_GRID.map(a => (
                          <Link key={a.href} href={a.href} onClick={() => setGridOpen(false)}
                            style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "10px 6px", borderRadius: 10, textDecoration: "none", transition: "background 140ms" }}
                            onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = "#f1f5f9"}
                            onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = "transparent"}>
                            <span style={{ fontSize: 20 }}>{a.icon}</span>
                            <span style={{ fontSize: 10, fontWeight: 600, color: "#334155", textAlign: "center" }}>{a.label}</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Avatar dropdown */}
                <div className="relative" ref={avatarRef}>
                  <button type="button" onClick={() => setAvatarOpen(v => !v)}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-slate-100 transition-colors">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center text-xs font-bold">
                      {user.avatar_url ? <img src={user.avatar_url} alt={avatarLetter} className="w-7 h-7 rounded-full object-cover" /> : avatarLetter}
                    </div>
                    <ChevronDown size={12} className="text-slate-400" />
                  </button>

                  {avatarOpen && (
                    <div className="absolute right-0 top-11 z-50 rounded-2xl border border-slate-200 shadow-xl bg-white overflow-hidden" style={{ width: 240 }}>
                      {/* User info */}
                      <div style={{ padding: "14px 16px 12px", borderBottom: "1px solid #f1f5f9" }}>
                        <p style={{ fontWeight: 600, fontSize: 14, color: "#0f172a" }}>{user.full_name ?? user.email.split("@")[0]}</p>
                        <p style={{ fontSize: 12, color: "#94a3b8" }}>{user.email}</p>
                        <span style={{ display: "inline-block", marginTop: 6, fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 100, background: "rgba(79,70,229,0.08)", color: "#4f46e5", textTransform: "capitalize" }}>
                          {user.plan_tier} plan
                        </span>
                      </div>
                      {/* Links */}
                      {[
                        { href: "/dashboard",          icon: <LayoutDashboard size={14} />, label: "Dashboard" },
                        { href: "/dashboard/profile",  icon: <User size={14} />,            label: "Profile" },
                        { href: "/dashboard/security", icon: <Shield size={14} />,          label: "Security" },
                        { href: "/dashboard/billing/plans", icon: <span style={{ fontSize: 14 }}>💎</span>, label: "Upgrade" },
                      ].map(item => (
                        <Link key={item.href} href={item.href} onClick={() => setAvatarOpen(false)}
                          style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", fontSize: 13, fontWeight: 500, color: "#334155", textDecoration: "none", transition: "background 100ms" }}
                          onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = "#f8fafc"}
                          onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = "transparent"}>
                          <span style={{ color: "#94a3b8" }}>{item.icon}</span>
                          {item.label}
                        </Link>
                      ))}
                      <button onClick={handleLogout}
                        style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", fontSize: 13, fontWeight: 500, color: "#ef4444", background: "none", border: "none", cursor: "pointer", width: "100%", borderTop: "1px solid #f1f5f9", transition: "background 100ms" }}
                        onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = "#fef2f2"}
                        onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = "transparent"}>
                        <LogOut size={14} /> Sign out
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link href="/login" className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600 px-3 py-2 rounded-xl transition-colors">
                  <LogIn size={14} strokeWidth={2.2} /> Log in
                </Link>
                <Link href="/signup" className="flex items-center gap-1.5 text-sm font-bold text-white px-4 py-2 rounded-xl transition-all hover:opacity-90 hover:shadow-lg"
                  style={{ background: "linear-gradient(135deg,#4f46e5,#7c3aed)", boxShadow: "0 2px 10px rgba(79,70,229,0.3)" }}>
                  Sign up — free
                </Link>
              </>
            )}
          </div>

          {/* Mobile toggle */}
          <button type="button" className="nav-mob-toggle" onClick={() => setMobOpen(v => !v)} aria-label="Toggle menu">
            {mobOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </nav>
      </header>

      {/* Mobile menu */}
      {mobOpen && (
        <div className="mob-nav">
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

          {!authLoading && user ? (
            <div className="mob-nav-auth">
              <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 16px 12px" }}>
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center text-sm font-bold">
                  {avatarLetter}
                </div>
                <div>
                  <p style={{ fontWeight: 600, fontSize: 13, color: "#0f172a" }}>{user.full_name ?? user.email.split("@")[0]}</p>
                  <p style={{ fontSize: 11, color: "#94a3b8" }}>{user.plan_tier} plan</p>
                </div>
              </div>
              <Link href="/dashboard" className="mob-nav-auth-signup" onClick={() => setMobOpen(false)}>Dashboard</Link>
              <button onClick={() => { handleLogout(); setMobOpen(false); }}
                style={{ flex: 1, padding: "10px 20px", borderRadius: 12, border: "1px solid #fee2e2", background: "#fff5f5", color: "#ef4444", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>
                Sign out
              </button>
            </div>
          ) : (
            <div className="mob-nav-auth">
              <Link href="/login" className="mob-nav-auth-login" onClick={() => setMobOpen(false)}>Log in</Link>
              <Link href="/signup" className="mob-nav-auth-signup" onClick={() => setMobOpen(false)}>Sign up free</Link>
            </div>
          )}

          <div className="mob-nav-cats">
            <p style={{ fontSize: 10, fontWeight: 800, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.1em", padding: "0 4px 8px" }}>PDF Tools</p>
            {CATS.map(cat => {
              const tools = ACTIVE_TOOLS.filter(t => t.category === cat.key);
              return (
                <div key={cat.key}>
                  <p className="mob-nav-cat-head" style={{ color: cat.color }}>{cat.label}</p>
                  <div className="mob-nav-cat-grid">
                    {tools.map(t => (
                      <Link key={t.slug} href={`/${t.slug}`} className="mob-nav-tool" onClick={() => setMobOpen(false)}>
                        <ToolIcon slug={t.slug} size={20} />
                        {t.name}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
            <p style={{ fontSize: 10, fontWeight: 800, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.1em", padding: "12px 4px 8px", borderTop: "1px solid #f1f5f9", marginTop: 8 }}>Image Tools</p>
            {IMG_CATS.map(cat => {
              const tools = IMAGE_TOOLS.filter(t => t.category === cat.key);
              return (
                <div key={cat.key}>
                  <p className="mob-nav-cat-head" style={{ color: cat.color }}>{cat.label}</p>
                  <div className="mob-nav-cat-grid">
                    {tools.map(t => (
                      <Link key={t.slug} href={`/${t.slug}`} className="mob-nav-tool" onClick={() => setMobOpen(false)}>
                        <ToolIcon slug={t.slug} size={20} />
                        {t.name}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mob-nav-footer">
            <Link href="/" className="lum-btn-secondary flex-1 py-3 text-sm text-center" onClick={() => setMobOpen(false)}>Home</Link>
            <Link href="/#tools" className="lum-btn-primary flex-1 py-3 text-sm text-center" onClick={() => setMobOpen(false)}>All Tools</Link>
          </div>
        </div>
      )}
    </>
  );
}
