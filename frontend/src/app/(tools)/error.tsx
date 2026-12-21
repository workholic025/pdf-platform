"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw } from "lucide-react";

export default function ToolError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[tool error]", error);
  }, [error]);

  return (
    <div
      style={{
        minHeight: "60vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "1.25rem",
        padding: "2rem",
        textAlign: "center",
      }}
    >
      <AlertCircle size={40} color="#ef4444" strokeWidth={1.8} />
      <div>
        <h2 style={{ fontSize: "1.25rem", fontWeight: 600, color: "#0f172a", marginBottom: "0.4rem" }}>
          Something went wrong
        </h2>
        <p style={{ color: "#64748b", fontSize: "0.9rem", maxWidth: 400 }}>
          {error?.message || "An unexpected error occurred while loading this tool."}
        </p>
      </div>
      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", justifyContent: "center" }}>
        <button
          onClick={reset}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.4rem",
            padding: "0.5rem 1.25rem",
            background: "#4f46e5",
            color: "#fff",
            border: "none",
            borderRadius: "0.5rem",
            fontWeight: 500,
            cursor: "pointer",
            fontSize: "0.9rem",
          }}
        >
          <RefreshCw size={14} />
          Try again
        </button>
        <Link
          href="/"
          style={{
            display: "flex",
            alignItems: "center",
            padding: "0.5rem 1.25rem",
            background: "#f1f5f9",
            color: "#334155",
            borderRadius: "0.5rem",
            fontWeight: 500,
            fontSize: "0.9rem",
            textDecoration: "none",
          }}
        >
          Back to tools
        </Link>
      </div>
    </div>
  );
}
