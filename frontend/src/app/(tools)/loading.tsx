export default function ToolLoading() {
  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 20,
      background: "linear-gradient(135deg,#f8faff 0%,#f0f4ff 100%)",
    }}>
      {/* Animated logo mark */}
      <div style={{ position: "relative", width: 56, height: 56 }}>
        <div style={{
          width: 56, height: 56, borderRadius: 16,
          background: "linear-gradient(135deg,#4f46e5,#7c3aed)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 24, fontWeight: 900, color: "#fff",
          boxShadow: "0 8px 32px rgba(79,70,229,0.35)",
          animation: "tool-load-pulse 1.4s ease-in-out infinite",
        }}>D</div>
        {/* Orbiting ring */}
        <div style={{
          position: "absolute", inset: -6,
          border: "2px solid transparent",
          borderTopColor: "#4f46e5",
          borderRadius: "50%",
          animation: "tool-load-spin 0.9s linear infinite",
        }} />
      </div>

      {/* Loading bar */}
      <div style={{
        width: 200, height: 3, borderRadius: 99,
        background: "rgba(79,70,229,0.12)", overflow: "hidden",
      }}>
        <div style={{
          height: "100%", borderRadius: 99,
          background: "linear-gradient(90deg,#4f46e5,#7c3aed,#4f46e5)",
          backgroundSize: "200% 100%",
          animation: "tool-load-bar 1.2s ease-in-out infinite",
        }} />
      </div>

      <p style={{ fontSize: 13, fontWeight: 600, color: "#64748b", letterSpacing: "0.02em" }}>
        Loading tool…
      </p>

      <style>{`
        @keyframes tool-load-spin {
          to { transform: rotate(360deg); }
        }
        @keyframes tool-load-pulse {
          0%,100% { transform: scale(1); box-shadow: 0 8px 32px rgba(79,70,229,0.35); }
          50% { transform: scale(1.06); box-shadow: 0 12px 40px rgba(79,70,229,0.5); }
        }
        @keyframes tool-load-bar {
          0% { background-position: 200% 0; width: 30%; margin-left: 0; }
          50% { background-position: 0% 0; width: 60%; margin-left: 20%; }
          100% { background-position: -200% 0; width: 30%; margin-left: 100%; }
        }
      `}</style>
    </div>
  );
}
