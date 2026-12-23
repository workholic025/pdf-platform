"use client";

import { AlertCircle, RefreshCw } from "lucide-react";

/** Inline "couldn't load this" message with a retry button — instead of silently showing an empty state. */
export default function ErrorNotice({
  message = "We couldn't load this right now.",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "14px 16px", margin: "0 0 16px", borderRadius: 12, background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", fontSize: 13 }}
    >
      <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
      <span style={{ flex: 1, minWidth: 180 }}>{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 8, border: "1px solid #fca5a5", background: "#fff", color: "#b91c1c", fontWeight: 600, fontSize: 12, cursor: "pointer" }}
        >
          <RefreshCw size={13} aria-hidden="true" /> Try again
        </button>
      )}
    </div>
  );
}
