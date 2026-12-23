import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Page not found — DoxPDF", robots: { index: false } };

export default function NotFound() {
  return (
    <main className="lum-page" style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: 32, textAlign: "center" }}>
      <div style={{ fontSize: 72, fontWeight: 900, letterSpacing: "-0.04em", color: "var(--lum-indigo, #4f46e5)" }}>404</div>
      <h1 style={{ fontSize: 24, fontWeight: 800, color: "var(--lum-ink, #111)", margin: 0 }}>This page doesn&apos;t exist</h1>
      <p style={{ maxWidth: 420, color: "var(--lum-ink-secondary, #555)", margin: 0, lineHeight: 1.6 }}>
        The link may be broken or the page may have moved. Head back and pick a tool.
      </p>
      <Link href="/" style={{ marginTop: 8, padding: "10px 22px", borderRadius: 12, background: "linear-gradient(135deg,#4f46e5,#7c3aed)", color: "#fff", fontWeight: 700, textDecoration: "none" }}>
        Browse all tools
      </Link>
    </main>
  );
}
