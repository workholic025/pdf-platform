import Link from "next/link";
import ToolNav from "@/components/ToolNav";
import Footer from "@/components/Footer";

export const metadata = { title: "Security — DoxPDF", description: "How DoxPDF protects your files with encryption, auto-deletion, and zero-retention architecture." };

const Pillar = ({ icon, title, desc, accent }: { icon: React.ReactNode; title: string; desc: string; accent: string }) => (
  <div style={{
    background: "var(--lum-surface)",
    border: "1px solid var(--lum-border)",
    borderRadius: 20,
    padding: "22px 20px",
    boxShadow: "var(--lum-shadow-sm)",
    display: "flex",
    gap: 14,
    alignItems: "flex-start",
  }}>
    <div style={{ width: 42, height: 42, borderRadius: 12, background: accent, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      {icon}
    </div>
    <div>
      <h3 style={{ fontSize: 14, fontWeight: 800, color: "var(--lum-ink)", margin: "0 0 5px" }}>{title}</h3>
      <p style={{ fontSize: 13, color: "var(--lum-ink-secondary)", lineHeight: 1.65, margin: 0 }}>{desc}</p>
    </div>
  </div>
);

const shield = (c: string) => <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>;
const lock = (c: string) => <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>;
const trash = (c: string) => <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>;
const eye = (c: string) => <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>;
const cpu = (c: string) => <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/></svg>;
const cloud = (c: string) => <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 16 12 12 8 16"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/></svg>;

export default function SecurityPage() {
  return (
    <div className="lum-page" style={{ minHeight: "100vh" }}>
      <ToolNav />
      <main style={{ maxWidth: 820, margin: "0 auto", padding: "32px 20px 80px" }}>
        <div className="tool-breadcrumb">
          <Link href="/">DoxPDF</Link><span>›</span><span>Security</span>
        </div>

        {/* Hero */}
        <div style={{
          background: "linear-gradient(135deg,rgba(79,70,229,0.08) 0%,rgba(14,165,233,0.05) 100%)",
          border: "1px solid rgba(79,70,229,0.14)",
          borderRadius: 24,
          padding: "36px 32px 32px",
          marginBottom: 32,
          textAlign: "center",
          animation: "lum-fade-up 0.65s 0.1s cubic-bezier(0.22,1,0.36,1) both",
        }}>
          <div style={{ width: 60, height: 60, borderRadius: 18, background: "linear-gradient(135deg,#4f46e5,#0ea5e9)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
            {shield("#fff")}
          </div>
          <h1 style={{ fontSize: 30, fontWeight: 900, color: "var(--lum-ink)", margin: "0 0 10px", letterSpacing: "-0.03em" }}>Security by Design</h1>
          <p style={{ fontSize: 15, color: "var(--lum-ink-secondary)", lineHeight: 1.7, margin: "0 auto", maxWidth: 520 }}>
            DoxPDF was built with privacy and security as first-class requirements — not afterthoughts. Here&apos;s exactly how your files are protected.
          </p>

          {/* Trust badges */}
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 22 }}>
            {[
              { label: "TLS 1.3", sub: "In transit" },
              { label: "AES-256", sub: "At rest" },
              { label: "2-day", sub: "Auto-delete" },
              { label: "Zero logs", sub: "File content" },
              { label: "ISO 27001", sub: "Infrastructure" },
            ].map(b => (
              <div key={b.label} style={{ background: "white", border: "1px solid rgba(79,70,229,0.14)", borderRadius: 12, padding: "8px 16px", textAlign: "center" }}>
                <div style={{ fontSize: 15, fontWeight: 800, color: "var(--lum-indigo)" }}>{b.label}</div>
                <div style={{ fontSize: 10, fontWeight: 600, color: "var(--lum-ink-muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>{b.sub}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Six pillars */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 12, marginBottom: 36, animation: "lum-fade-up 0.65s 0.2s cubic-bezier(0.22,1,0.36,1) both" }}>
          <Pillar
            accent="linear-gradient(135deg,#4f46e5,#7c3aed)"
            icon={cpu("#fff")}
            title="Browser-First Processing"
            desc="22 of our 38 tools run entirely in your browser using Web Workers and WebAssembly. Your files never touch our servers — there's no upload, no transit risk, nothing stored remotely."
          />
          <Pillar
            accent="linear-gradient(135deg,#0ea5e9,#2563eb)"
            icon={lock("#fff")}
            title="End-to-End Encryption"
            desc="All file uploads use TLS 1.3 with HSTS enforcement. Files at rest use AES-256 encryption. No plaintext file content is ever accessible to DoxPDF engineers."
          />
          <Pillar
            accent="linear-gradient(135deg,#10b981,#059669)"
            icon={trash("#fff")}
            title="2-Day Auto-Delete"
            desc="Server-processed files are automatically and permanently deleted within 2 days (48 hours) of processing — no backups, no logs, no second copies. This is enforced at the infrastructure level."
          />
          <Pillar
            accent="linear-gradient(135deg,#f59e0b,#f97316)"
            icon={eye("#fff")}
            title="Zero Data Mining"
            desc="We never read, scan, index, or use your file contents for any purpose other than the operation you requested. Files are not used to train AI models. Period."
          />
          <Pillar
            accent="linear-gradient(135deg,#ec4899,#f43f5e)"
            icon={shield("#fff")}
            title="Isolated Per-User Storage"
            desc="Each uploaded file gets a cryptographically random key. No two users can access the same file. Keys are scoped to the operation and expire with the file."
          />
          <Pillar
            accent="linear-gradient(135deg,#8b5cf6,#4f46e5)"
            icon={cloud("#fff")}
            title="SOC 2 Infrastructure"
            desc="Our servers run on SOC 2 Type II certified cloud infrastructure with 99.9% uptime SLA, automated vulnerability scanning, and regular penetration testing."
          />
        </div>

        {/* Architecture breakdown */}
        <div style={{
          background: "var(--lum-surface)",
          border: "1px solid var(--lum-border)",
          borderRadius: 20,
          padding: "24px 24px",
          marginBottom: 28,
          animation: "lum-fade-up 0.65s 0.3s cubic-bezier(0.22,1,0.36,1) both",
        }}>
          <h2 style={{ fontSize: 18, fontWeight: 800, color: "var(--lum-ink)", margin: "0 0 16px", letterSpacing: "-0.02em" }}>Tool Processing Architecture</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {[
              { tag: "Browser-only", color: "#10b981", bg: "rgba(16,185,129,0.1)", tools: "Merge, Split, Rotate, Watermark, Reorder, Remove Pages, JPG to PDF, Crop, Copy, Add Page Numbers, Fill Forms, Edit PDF" },
              { tag: "Server + auto-delete", color: "#f59e0b", bg: "rgba(245,158,11,0.1)", tools: "Compress, PDF to Word, Word to PDF, OCR, Redact, Translate, PDF to Excel, Excel to PDF, PDF to JPG, PowerPoint to PDF, Protect, Unlock" },
              { tag: "AI-enhanced server", color: "#8b5cf6", bg: "rgba(139,92,246,0.1)", tools: "Smart Extract, Compare PDF, Web to PDF, E-Sign (signature storage only)" },
            ].map(r => (
              <div key={r.tag} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "12px 14px", borderRadius: 12, border: `1px solid ${r.bg}`, background: r.bg }}>
                <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 6, background: r.color, color: "white", whiteSpace: "nowrap", marginTop: 1 }}>{r.tag}</span>
                <span style={{ fontSize: 13, color: "var(--lum-ink-secondary)", lineHeight: 1.6 }}>{r.tools}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Responsible disclosure */}
        <div style={{
          background: "linear-gradient(135deg,rgba(79,70,229,0.06),rgba(14,165,233,0.04))",
          border: "1px solid rgba(79,70,229,0.12)",
          borderRadius: 18,
          padding: "20px 22px",
          animation: "lum-fade-up 0.65s 0.4s cubic-bezier(0.22,1,0.36,1) both",
        }}>
          <h3 style={{ fontSize: 15, fontWeight: 800, color: "var(--lum-ink)", margin: "0 0 8px" }}>Responsible Disclosure</h3>
          <p style={{ fontSize: 13, color: "var(--lum-ink-secondary)", lineHeight: 1.7, margin: 0 }}>
            Found a security vulnerability? Please report it responsibly to <strong>security@doxpdf.com</strong>. We aim to respond within 24 hours, fix critical issues within 72 hours, and credit researchers in our security hall of fame. Please do not publicly disclose issues before we have had a chance to address them.
          </p>
        </div>

        <div style={{ display: "flex", gap: 12, marginTop: 24, flexWrap: "wrap" }}>
          <Link href="/privacy" style={{ fontSize: 13, fontWeight: 600, color: "var(--lum-indigo)", textDecoration: "none" }}>→ Privacy Policy</Link>
          <Link href="/terms" style={{ fontSize: 13, fontWeight: 600, color: "var(--lum-indigo)", textDecoration: "none" }}>→ Terms of Service</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
