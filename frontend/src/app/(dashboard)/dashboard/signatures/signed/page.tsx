"use client";
import { useState, useEffect } from "react";
import { CheckSquare } from "lucide-react";
import { dashApi, SigRequest } from "@/lib/auth-api";

export default function SignedPage() {
  const [requests, setRequests] = useState<SigRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashApi.getSigRequests("signed").then(setRequests).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <div className="dash-page">
      <div className="dash-page-header">
        <h1>Signed Documents</h1>
        <p>Completed signature requests.</p>
      </div>
      {loading ? <div className="dash-empty">Loading…</div> :
       requests.length === 0 ? (
        <div className="dash-empty"><CheckSquare size={28} /><p>No signed documents yet.</p></div>
       ) : (
        <div className="dash-panel">
          <div className="dash-table-head"><span>Document</span><span>Title</span><span>Completed</span></div>
          {requests.map(r => (
            <div key={r.id} className="dash-table-row">
              <span style={{ fontWeight: 500 }}>{r.document_name}</span>
              <span style={{ color: "#64748b" }}>{r.title}</span>
              <span style={{ fontSize: 12, color: "#10b981" }}>
                {r.completed_at ? new Date(r.completed_at).toLocaleDateString() : "—"}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
