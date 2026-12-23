"use client";

// Replaces the root layout when it crashes, so it must render its own <html>/<body>.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, textAlign: "center", padding: 32 }}>
        <h1 style={{ fontSize: 24, margin: 0 }}>DoxPDF hit an unexpected error</h1>
        <p style={{ color: "#555", maxWidth: 420, margin: 0 }}>Please reload the page. If it keeps happening, try again in a minute.</p>
        <button onClick={reset} style={{ padding: "10px 22px", borderRadius: 12, border: 0, background: "#4f46e5", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Reload</button>
      </body>
    </html>
  );
}
