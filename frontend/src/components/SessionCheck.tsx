import { Loader2 } from "lucide-react";

/** Full-screen "please wait" state, used while the sign-in session is being verified. */
export default function SessionCheck({ message = "Checking your session…" }: { message?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, background: "#f8fafc" }}
    >
      <Loader2 size={28} color="#4f46e5" aria-hidden="true" style={{ animation: "spin 1s linear infinite" }} />
      <span style={{ fontSize: 13, color: "#64748b" }}>{message}</span>
    </div>
  );
}
