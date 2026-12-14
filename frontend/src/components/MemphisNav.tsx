"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronDown, Menu, X } from "lucide-react";
import { ACTIVE_TOOLS, PdfToolItem } from "@/config/tools";

const CATS: Array<{ key: PdfToolItem["category"]; label: string }> = [
  { key: "ORGANIZE",           label: "Organize" },
  { key: "OPTIMIZE",           label: "Optimize" },
  { key: "CONVERT TO PDF",     label: "To PDF" },
  { key: "CONVERT FROM PDF",   label: "From PDF" },
  { key: "EDIT & FORMS",       label: "Edit & Forms" },
  { key: "SECURITY & SIGN",    label: "Security & Sign" },
  { key: "EXTRACT & WORKFLOW", label: "Extract & Workflow" },
];

export default function MemphisNav() {
  const [scrolled, setScrolled]   = useState(false);
  const [ddOpen,   setDdOpen]     = useState(false);
  const [mobOpen,  setMobOpen]    = useState(false);
  const ddRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* Close dropdown on outside click */
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ddRef.current && !ddRef.current.contains(e.target as Node)) setDdOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  /* Lock body scroll when mobile menu open */
  useEffect(() => {
    document.body.style.overflow = mobOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobOpen]);

  return (
    <>
      <nav className={`site-nav${scrolled ? " scrolled" : ""}`}>
        <div className="nav-inner">
          {/* Logo */}
          <Link href="/" className="nav-logo" onClick={() => setMobOpen(false)}>
            <div className="nav-logo-mark">
              <Image
                src="/logo.png"
                alt="DoxPDF"
                width={22}
                height={22}
                style={{ borderRadius: 4 }}
                onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
              />
            </div>
            <span className="nav-logo-text">DoxPDF</span>
          </Link>

          {/* Desktop links */}
          <div className="nav-links">
            {/* Tools mega-dropdown */}
            <div className="nav-dd-wrap" ref={ddRef}>
              <button
                className="nav-dd-trigger"
                onClick={() => setDdOpen(v => !v)}
                aria-expanded={ddOpen}
              >
                PDF Tools
                <ChevronDown
                  size={14}
                  style={{ transition: "transform .2s", transform: ddOpen ? "rotate(180deg)" : "" }}
                />
              </button>

              {ddOpen && (
                <div className="nav-dd" role="menu">
                  {CATS.map(cat => {
                    const tools = ACTIVE_TOOLS.filter(t => t.category === cat.key).slice(0, 6);
                    return (
                      <div key={cat.key} className="nav-dd-col">
                        <h4>{cat.label}</h4>
                        {tools.map(t => (
                          <Link
                            key={t.slug}
                            href={`/${t.slug}`}
                            role="menuitem"
                            onClick={() => setDdOpen(false)}
                          >
                            {t.name}
                          </Link>
                        ))}
                      </div>
                    );
                  })}
                  <div className="nav-dd-footer">
                    <span>38 tools — all free, unlimited, no account needed</span>
                    <Link href="/#tools" className="btn btn-primary btn-sm" onClick={() => setDdOpen(false)}>
                      View All
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <Link href="/#features" className="nav-link">Features</Link>
            <Link href="/#compare"  className="nav-link">Compare</Link>
          </div>

          {/* Desktop actions */}
          <div className="nav-actions">
            <Link href="/login"    className="btn btn-secondary btn-sm">Log in</Link>
            <Link href="/register" className="btn btn-primary btn-sm">Sign up free</Link>
          </div>

          {/* Mobile toggle */}
          <button
            className="nav-mob-toggle"
            onClick={() => setMobOpen(v => !v)}
            aria-label={mobOpen ? "Close menu" : "Open menu"}
          >
            {mobOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      {mobOpen && (
        <div className="nav-mob-menu">
          <div className="nav-mob-top">
            <Link href="/" className="nav-logo" onClick={() => setMobOpen(false)}>
              <div className="nav-logo-mark">
                <Image
                  src="/logo.png"
                  alt="DoxPDF"
                  width={22}
                  height={22}
                  style={{ borderRadius: 4 }}
                  onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
                />
              </div>
              <span className="nav-logo-text">DoxPDF</span>
            </Link>
            <button className="nav-mob-toggle" onClick={() => setMobOpen(false)} aria-label="Close menu">
              <X size={22} />
            </button>
          </div>

          <div className="nav-mob-scroll">
            {CATS.map(cat => {
              const tools = ACTIVE_TOOLS.filter(t => t.category === cat.key);
              return (
                <div key={cat.key} className="nav-mob-group">
                  <h4>{cat.label}</h4>
                  {tools.map(t => (
                    <Link
                      key={t.slug}
                      href={`/${t.slug}`}
                      onClick={() => setMobOpen(false)}
                    >
                      {t.name}
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>

          <div className="nav-mob-cta">
            <Link href="/login"    className="btn btn-secondary" onClick={() => setMobOpen(false)}>Log in</Link>
            <Link href="/register" className="btn btn-primary"   onClick={() => setMobOpen(false)}>Sign up free</Link>
          </div>
        </div>
      )}
    </>
  );
}
