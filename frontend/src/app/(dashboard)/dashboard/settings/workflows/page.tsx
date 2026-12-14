"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, Loader2, Workflow, ChevronRight } from "lucide-react";
import { dashApi, Workflow as WF } from "@/lib/auth-api";

export default function WorkflowsPage() {
  const [workflows, setWorkflows] = useState<WF[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    dashApi.getWorkflows().then(setWorkflows).catch(() => setErr("Failed to load")).finally(() => setLoading(false));
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true); setErr("");
    try {
      const wf = await dashApi.createWorkflow(name, []);
      setWorkflows(prev => [wf, ...prev]);
      setName(""); setShowCreate(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this workflow?")) return;
    try {
      await dashApi.deleteWorkflow(id);
      setWorkflows(prev => prev.filter(w => w.id !== id));
    } catch { /* ignore */ }
  };

  return (
    <div className="dash-page">
      <div className="dash-page-header">
        <h1>Workflows</h1>
        <p>Create automated multi-step PDF pipelines.</p>
      </div>

      {err && <div className="auth-err" style={{ marginBottom: 16 }}>{err}</div>}

      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
        <button className="dash-btn-primary" onClick={() => setShowCreate(v => !v)}>
          <Plus size={14} /> New workflow
        </button>
      </div>

      {showCreate && (
        <div className="dash-panel" style={{ marginBottom: 16 }}>
          <h2 className="dash-panel-title">New workflow</h2>
          <form onSubmit={handleCreate} className="dash-form">
            <div className="dash-field">
              <label>Workflow name</label>
              <input value={name} onChange={e => setName(e.target.value)} required placeholder="e.g. Compress then Convert" />
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button type="submit" className="dash-btn-primary" disabled={creating}>
                {creating ? <><Loader2 size={14} className="auth-spin" /> Creating…</> : "Create"}
              </button>
              <button type="button" className="dash-btn-ghost" onClick={() => setShowCreate(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="dash-empty">Loading…</div>
      ) : workflows.length === 0 ? (
        <div className="dash-empty">
          <Workflow size={28} />
          <p>No workflows yet. Create one to automate your PDF operations.</p>
        </div>
      ) : (
        <div className="dash-panel">
          {workflows.map((wf, i) => (
            <div key={wf.id} className={`dash-wf-row ${i > 0 ? "dash-wf-border" : ""}`}>
              <Workflow size={16} color="#4f46e5" style={{ flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <p className="dash-wf-name">{wf.name}</p>
                <p className="dash-wf-meta">{(wf.steps as unknown[]).length} step{(wf.steps as unknown[]).length !== 1 ? "s" : ""} · created {new Date(wf.created_at).toLocaleDateString()}</p>
              </div>
              <ChevronRight size={14} color="#94a3b8" />
              <button className="dash-revoke-btn" onClick={() => handleDelete(wf.id)}>
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
