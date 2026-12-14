"use client";
import { useState, useEffect } from "react";
import { Send, Plus, Trash2, Loader2, Clock, CheckCircle2, XCircle } from "lucide-react";
import { dashApi, SigRequest } from "@/lib/auth-api";

const STATUS_ICON = {
  pending: <Clock size={14} color="#f59e0b" />,
  completed: <CheckCircle2 size={14} color="#10b981" />,
  cancelled: <XCircle size={14} color="#94a3b8" />,
};

export default function SentPage() {
  const [requests, setRequests] = useState<SigRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashApi.getSigRequests("sent").then(setRequests).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleCancel = async (id: string) => {
    if (!confirm("Cancel this signature request?")) return;
    try {
      await dashApi.cancelSigRequest(id);
      setRequests(prev => prev.map(r => r.id === id ? { ...r, status: "cancelled" } : r));
    } catch { /* ignore */ }
  };

  return (
    <div className="dash-page">
      <div className="dash-page-header">
        <h1>Sent Requests</h1>
        <p>Signature requests you have sent to others.</p>
      </div>
      {loading ? <div className="dash-empty">Loading…</div> :
       requests.length === 0 ? (
        <div className="dash-empty"><Send size={28} /><p>No sent requests.</p></div>
       ) : (
        <div className="dash-panel">
          <div className="dash-table-head"><span>Document</span><span>Recipients</span><span>Status</span><span>Sent</span><span /></div>
          {requests.map(r => (
            <div key={r.id} className="dash-table-row">
              <span style={{ fontWeight: 500 }}>{r.document_name}</span>
              <span style={{ color: "#64748b", fontSize: 13 }}>{(r.recipients_json as Array<{ email?: string }>).map(x => x.email ?? "?").join(", ")}</span>
              <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                {STATUS_ICON[r.status as keyof typeof STATUS_ICON] ?? null}
                <span style={{ fontSize: 12, textTransform: "capitalize" }}>{r.status}</span>
              </span>
              <span style={{ fontSize: 12, color: "#94a3b8" }}>{new Date(r.created_at).toLocaleDateString()}</span>
              {r.status === "pending" ? (
                <button className="dash-revoke-btn" onClick={() => handleCancel(r.id)}><Trash2 size={12} /></button>
              ) : <span />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
