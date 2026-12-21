"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Loader2, Zap, TrendingUp, FileText, AlertCircle, Package } from "lucide-react";
import { authApi, UsageStats } from "@/lib/auth-api";

function UsageBar({ value, max, color = "#4f46e5" }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div style={{ height: 7, background: "#f1f5f9", borderRadius: 4, overflow: "hidden" }}>
      <div style={{
        height: "100%", width: `${pct}%`, background: color,
        borderRadius: 4, transition: "width 0.7s ease",
      }} />
    </div>
  );
}

function StatCard({ label, value, icon, accent }: { label: string; value: string | number; icon: React.ReactNode; accent: string }) {
  return (
    <div className="dash-panel" style={{ padding: "18px 20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
        <div style={{
          width: 36, height: 36, borderRadius: 10,
          background: `${accent}18`, display: "flex",
          alignItems: "center", justifyContent: "center",
        }}>
          {icon}
        </div>
      </div>
      <div style={{ fontSize: 24, fontWeight: 700, color: "#1e293b", marginBottom: 3 }}>{value}</div>
      <div style={{ fontSize: 12, color: "#94a3b8" }}>{label}</div>
    </div>
  );
}

export default function UsagePage() {
  const [usage, setUsage] = useState<UsageStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    authApi.getUsage()
      .then(setUsage)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  const isUnlimited = usage?.daily_tasks_limit === "unlimited";
  const dailyLimit = usage && !isUnlimited ? parseInt(usage.daily_tasks_limit) : 0;
  const usedTotal = usage?.total_tasks ?? 0;
  const dailyPct = dailyLimit > 0 ? Math.min(100, (usedTotal / dailyLimit) * 100) : 0;
  const showUpgrade = !isUnlimited && dailyPct >= 80;

  const topTools = Object.entries(usage?.tasks_by_tool ?? {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
  const maxCount = topTools[0]?.[1] ?? 1;

  const barColor = dailyPct >= 80 ? "#ef4444" : dailyPct >= 60 ? "#f59e0b" : "#4f46e5";

  if (loading) return (
    <div className="dash-page">
      <div className="dash-page-header"><h1>Usage</h1></div>
      <div className="dash-empty" style={{ padding: 60, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
        <Loader2 size={28} color="#4f46e5" style={{ animation: "spin 1s linear infinite" }} />
        <span style={{ fontSize: 13, color: "#94a3b8" }}>Loading usage data…</span>
      </div>
    </div>
  );

  if (error || !usage) return (
    <div className="dash-page">
      <div className="dash-page-header"><h1>Usage</h1></div>
      <div className="dash-empty" style={{ padding: 48, display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
        <AlertCircle size={28} color="#ef4444" />
        <p style={{ color: "#64748b", fontSize: 13 }}>Failed to load usage data. Try refreshing the page.</p>
      </div>
    </div>
  );

  return (
    <div className="dash-page">
      <div className="dash-page-header">
        <h1>Usage</h1>
        <p>Your task quota, plan limits, and per-tool breakdown.</p>
      </div>

      {/* Upgrade CTA — shown at ≥ 80% of daily limit */}
      {showUpgrade && (
        <div style={{
          padding: "16px 20px", borderRadius: 12,
          background: "linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)",
          color: "#fff", marginBottom: 20,
          display: "flex", alignItems: "center", justifyContent: "space-between",
          gap: 16, flexWrap: "wrap",
        }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>
              You&apos;ve used {Math.round(dailyPct)}% of your daily limit
            </div>
            <div style={{ fontSize: 13, opacity: 0.85 }}>
              Upgrade to Pro for unlimited tasks, 500 MB files, and priority processing.
            </div>
          </div>
          <Link href="/dashboard/billing/plans" style={{
            padding: "10px 20px", borderRadius: 8,
            background: "rgba(255,255,255,0.18)", color: "#fff",
            textDecoration: "none", fontWeight: 600, fontSize: 13,
            whiteSpace: "nowrap", border: "1px solid rgba(255,255,255,0.3)",
            display: "inline-flex", alignItems: "center", gap: 7,
          }}>
            <Zap size={13} />
            Upgrade now
          </Link>
        </div>
      )}

      {/* Stats row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 14, marginBottom: 22 }}>
        <StatCard label="Total tasks" value={usage.total_tasks} icon={<FileText size={17} color="#4f46e5" />} accent="#4f46e5" />
        <StatCard label="Tools used" value={Object.keys(usage.tasks_by_tool).length} icon={<TrendingUp size={17} color="#7c3aed" />} accent="#7c3aed" />
        <StatCard label="Plan tier" value={usage.plan_tier.charAt(0).toUpperCase() + usage.plan_tier.slice(1)} icon={<Package size={17} color="#f59e0b" />} accent="#f59e0b" />
        <StatCard label="Max file size" value={`${usage.max_file_mb} MB`} icon={<Zap size={17} color="#10b981" />} accent="#10b981" />
      </div>

      {/* Daily limit meter */}
      <div className="dash-panel" style={{ marginBottom: 20 }}>
        <div className="dash-panel-head">
          <Zap size={16} color="#4f46e5" />
          <h2 className="dash-panel-title">Daily task limit</h2>
          <span style={{ marginLeft: "auto", fontSize: 12, color: "#94a3b8" }}>
            {isUnlimited ? "Unlimited" : `${usedTotal} / ${dailyLimit} used`}
          </span>
        </div>

        {isUnlimited ? (
          <p style={{ fontSize: 13, color: "#64748b" }}>
            Your plan has unlimited daily tasks.
          </p>
        ) : (
          <div>
            <UsageBar value={usedTotal} max={dailyLimit} color={barColor} />
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
              <span style={{ fontSize: 12, color: "#94a3b8" }}>{usedTotal} used</span>
              <span style={{ fontSize: 12, color: "#94a3b8" }}>
                {Math.max(0, dailyLimit - usedTotal)} remaining
              </span>
            </div>
            {dailyPct >= 80 && (
              <p style={{ fontSize: 12, color: barColor, marginTop: 10 }}>
                Almost at your limit.{" "}
                <Link href="/dashboard/billing/plans" style={{ color: "#4f46e5", fontWeight: 600 }}>
                  Upgrade to Pro
                </Link>{" "}
                for unlimited tasks.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Per-tool breakdown */}
      <div className="dash-panel">
        <div className="dash-panel-head">
          <TrendingUp size={16} color="#4f46e5" />
          <h2 className="dash-panel-title">Usage by tool</h2>
          <span style={{ marginLeft: "auto", fontSize: 12, color: "#94a3b8" }}>
            {topTools.length} tool{topTools.length !== 1 ? "s" : ""}
          </span>
        </div>

        {topTools.length === 0 ? (
          <div className="dash-empty" style={{ padding: 32 }}>
            <FileText size={28} color="#cbd5e1" />
            <p style={{ color: "#94a3b8", fontSize: 13, marginTop: 10 }}>
              No tool usage yet. Try a conversion to see your breakdown.
            </p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {topTools.map(([tool, count]) => (
              <div key={tool}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <span style={{ fontSize: 13, color: "#334155", fontWeight: 500 }}>
                    {tool.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase())}
                  </span>
                  <span style={{ fontSize: 12, color: "#94a3b8", fontVariantNumeric: "tabular-nums" }}>
                    {count}×
                  </span>
                </div>
                <UsageBar value={count} max={maxCount} color="#4f46e5" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
