"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error("[app error]", error); }, [error]);
  return (
    <main className="lum-page" style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: 32, textAlign: "center" }}>
      <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0, color: "var(--lum-ink, #111)" }}>Something went wrong</h1>
      <p style={{ maxWidth: 420, color: "var(--lum-ink-secondary, #555)", margin: 0, lineHeight: 1.6 }}>
        An unexpected error occurred. Your files were not uploaded anywhere. Please try again.
      </p>
      <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
        <button onClick={reset} style={{ padding: "10px 22px", borderRadius: 12, border: 0, cursor: "pointer", background: "linear-gradient(135deg,#4f46e5,#7c3aed)", color: "#fff", fontWeight: 700 }}>Try again</button>
        <Link href="/" style={{ padding: "10px 22px", borderRadius: 12, border: "1px solid rgba(79,70,229,.3)", color: "#4f46e5", fontWeight: 700, textDecoration: "none" }}>Home</Link>
      </div>
    </main>
  );
}
