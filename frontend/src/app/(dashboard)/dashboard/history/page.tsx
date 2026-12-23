"use client";

import { useState, useEffect, useCallback } from "react";
import {
  FileText, Download, ChevronLeft, ChevronRight,
  Clock, CheckCircle2, XCircle, Loader2, AlertCircle,
} from "lucide-react";
import { authApi, TaskRecord } from "@/lib/auth-api";
import { getFreshToken } from "@/lib/api-client";
import ErrorNotice from "@/components/ErrorNotice";

const API_HOST = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/api\/v1\/?$/, "");
const PAGE_SIZE = 20;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("en", {
    month: "short", day: "numeric", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function StatusBadge({ status }: { status: TaskRecord["status"] | "expired" }) {
  const styles: Record<string, React.CSSProperties> = {
    completed: { background: "#dcfce7", color: "#16a34a" },
    failed:    { background: "#fee2e2", color: "#dc2626" },
    expired:   { background: "#f1f5f9", color: "#94a3b8" },
    processing:{ background: "#fef3c7", color: "#d97706" },
    pending:   { background: "#fef3c7", color: "#d97706" },
  };
  const icons: Record<string, React.ReactNode> = {
    completed:  <CheckCircle2 size={11} />,
    failed:     <XCircle size={11} />,
    expired:    <Clock size={11} />,
    processing: <Loader2 size={11} style={{ animation: "spin 1s linear infinite" }} />,
    pending:    <Loader2 size={11} style={{ animation: "spin 1s linear infinite" }} />,
  };
  const labels: Record<string, string> = {
    completed: "Completed", failed: "Failed",
    expired: "Expired", processing: "Processing", pending: "Pending",
  };
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 4,
      padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600,
      ...(styles[status] ?? styles.pending),
    }}>
      {icons[status]} {labels[status] ?? status}
    </span>
  );
}

export default function HistoryPage() {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [expiredIds, setExpiredIds] = useState<Set<string>>(new Set());

  const load = useCallback(async (pg: number) => {
    setLoading(true);
    setLoadError(false);
    try {
      const rows = await authApi.getTasks(PAGE_SIZE + 1, pg * PAGE_SIZE);
      setHasMore(rows.length > PAGE_SIZE);
      setTasks(rows.slice(0, PAGE_SIZE));
    } catch { setLoadError(true); }
    setLoading(false);
  }, []);

  useEffect(() => { load(0); }, [load]);

  const handleDownload = async (task: TaskRecord) => {
    if (!task.download_url) return;
    setDownloading(task.task_id);
    try {
      const token = await getFreshToken();
      const res = await fetch(`${API_HOST}${task.download_url}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: "include",
      });
      if (res.status === 410 || res.status === 404) {
        setExpiredIds(prev => new Set([...prev, task.task_id]));
        return;
      }
      if (!res.ok) throw new Error("Download failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const ext = task.tool_type.includes("excel") ? "xlsx"
        : task.tool_type.includes("word") ? "docx"
        : task.tool_type.includes("powerpoint") ? "pptx"
        : task.tool_type.includes("jpg") ? "zip"
        : "pdf";
      a.download = `${task.tool_type}-result.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setExpiredIds(prev => new Set([...prev, task.task_id]));
    } finally {
      setDownloading(null);
    }
  };

  const goPage = (pg: number) => { setPage(pg); load(pg); };

  return (
    <div className="dash-page">
      <div className="dash-page-header">
        <h1>Task History</h1>
        <p>Your recent conversions — re-download any completed file still within its expiry window.</p>
      </div>

      <div className="dash-panel" style={{ padding: 0, overflow: "hidden" }}>
        {loading ? (
          <div className="dash-empty" style={{ padding: 56, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
            <Loader2 size={28} color="#4f46e5" style={{ animation: "spin 1s linear infinite" }} />
            <span style={{ fontSize: 13, color: "#94a3b8" }}>Loading history…</span>
          </div>
        ) : loadError ? (
          <div style={{ padding: 24 }}>
            <ErrorNotice message="We couldn't load your task history. Please check your connection and try again." onRetry={() => load(page)} />
          </div>
        ) : tasks.length === 0 ? (
          <div className="dash-empty" style={{ padding: 56, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
            <FileText size={36} color="#cbd5e1" />
            <p style={{ color: "#94a3b8", fontSize: 13 }}>No conversions yet. Try any tool to get started.</p>
          </div>
        ) : (
          <>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                    {["Tool", "Date", "Size", "Status", ""].map(h => (
                      <th key={h} style={{
                        padding: "11px 16px", textAlign: "left",
                        fontSize: 11, fontWeight: 600, color: "#94a3b8",
                        textTransform: "uppercase", letterSpacing: "0.05em",
                        whiteSpace: "nowrap",
                      }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tasks.map(t => {
                    const isExpired = expiredIds.has(t.task_id)
                      || (t.status === "completed" && new Date(t.expires_at) < new Date());
                    const fileSize = t.file_size_bytes ?? undefined;
                    const displayStatus: TaskRecord["status"] | "expired" = isExpired ? "expired" : t.status;
                    return (
                      <tr key={t.task_id}
                        style={{ borderBottom: "1px solid #f8fafc", transition: "background 0.1s" }}
                        onMouseEnter={e => { (e.currentTarget as HTMLTableRowElement).style.background = "#fafbff"; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLTableRowElement).style.background = ""; }}>
                        <td style={{ padding: "13px 16px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <div style={{
                              width: 32, height: 32, borderRadius: 8,
                              background: "#eef2ff", display: "flex",
                              alignItems: "center", justifyContent: "center", flexShrink: 0,
                            }}>
                              <FileText size={15} color="#4f46e5" />
                            </div>
                            <span style={{ fontSize: 13, fontWeight: 500, color: "#1e293b" }}>
                              {t.tool_type.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase())}
                            </span>
                          </div>
                        </td>
                        <td style={{ padding: "13px 16px", fontSize: 12, color: "#64748b", whiteSpace: "nowrap" }}>
                          {formatDate(t.created_at)}
                        </td>
                        <td style={{ padding: "13px 16px", fontSize: 12, color: "#64748b" }}>
                          {fileSize != null ? formatBytes(fileSize) : "—"}
                        </td>
                        <td style={{ padding: "13px 16px" }}>
                          <StatusBadge status={displayStatus} />
                        </td>
                        <td style={{ padding: "13px 16px", textAlign: "right" }}>
                          {t.status === "completed" && !isExpired && t.download_url && (
                            <button
                              onClick={() => handleDownload(t)}
                              disabled={downloading === t.task_id}
                              style={{
                                display: "inline-flex", alignItems: "center", gap: 6,
                                padding: "6px 14px", borderRadius: 8,
                                background: "#4f46e5", color: "#fff",
                                border: "none", cursor: "pointer",
                                fontSize: 12, fontWeight: 500,
                                opacity: downloading === t.task_id ? 0.65 : 1,
                                transition: "opacity 0.15s",
                              }}>
                              {downloading === t.task_id
                                ? <Loader2 size={12} style={{ animation: "spin 1s linear infinite" }} />
                                : <Download size={12} />}
                              Download
                            </button>
                          )}
                          {isExpired && t.status === "completed" && (
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, color: "#94a3b8" }}>
                              <AlertCircle size={12} /> Expired
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "flex-end",
              gap: 8, padding: "12px 16px", borderTop: "1px solid #f1f5f9",
            }}>
              <button
                onClick={() => goPage(page - 1)}
                disabled={page === 0}
                style={{
                  padding: "5px 10px", borderRadius: 7,
                  border: "1px solid #e2e8f0", background: "white",
                  cursor: page === 0 ? "not-allowed" : "pointer",
                  opacity: page === 0 ? 0.4 : 1,
                  display: "flex", alignItems: "center",
                }}>
                <ChevronLeft size={15} />
              </button>
              <span style={{ fontSize: 12, color: "#64748b", padding: "0 4px" }}>Page {page + 1}</span>
              <button
                onClick={() => goPage(page + 1)}
                disabled={!hasMore}
                style={{
                  padding: "5px 10px", borderRadius: 7,
                  border: "1px solid #e2e8f0", background: "white",
                  cursor: !hasMore ? "not-allowed" : "pointer",
                  opacity: !hasMore ? 0.4 : 1,
                  display: "flex", alignItems: "center",
                }}>
                <ChevronRight size={15} />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
