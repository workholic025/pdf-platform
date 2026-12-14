"use client";
import { useState, useEffect } from "react";
import { LayoutTemplate, Plus, Trash2, Loader2 } from "lucide-react";
import { dashApi, Template } from "@/lib/auth-api";

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    dashApi.getTemplates().then(setTemplates).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const t = await dashApi.createTemplate({ name, description: desc || undefined });
      setTemplates(prev => [t, ...prev]);
      setName(""); setDesc(""); setShowCreate(false);
    } catch { /* ignore */ } finally { setCreating(false); }
  };

  const handleDelete = async (id: string) => {
    try {
      await dashApi.deleteTemplate(id);
      setTemplates(prev => prev.filter(t => t.id !== id));
    } catch { /* ignore */ }
  };

  return (
    <div className="dash-page">
      <div className="dash-page-header"><h1>Signature Templates</h1><p>Reusable templates for signature workflows.</p></div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
        <button className="dash-btn-primary" onClick={() => setShowCreate(v => !v)}><Plus size={14} /> New template</button>
      </div>
      {showCreate && (
        <div className="dash-panel" style={{ marginBottom: 16 }}>
          <form onSubmit={handleCreate} className="dash-form">
            <div className="dash-field"><label>Name</label><input value={name} onChange={e => setName(e.target.value)} required /></div>
            <div className="dash-field"><label>Description</label><input value={desc} onChange={e => setDesc(e.target.value)} /></div>
            <div style={{ display: "flex", gap: 10 }}>
              <button type="submit" className="dash-btn-primary" disabled={creating}>{creating ? <Loader2 size={14} className="auth-spin" /> : "Create"}</button>
              <button type="button" className="dash-btn-ghost" onClick={() => setShowCreate(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}
      {loading ? <div className="dash-empty">Loading…</div> :
       templates.length === 0 ? <div className="dash-empty"><LayoutTemplate size={28} /><p>No templates yet.</p></div> : (
        <div className="dash-panel">
          {templates.map(t => (
            <div key={t.id} className="dash-table-row">
              <LayoutTemplate size={15} color="#4f46e5" style={{ flexShrink: 0 }} />
              <div style={{ flex: 1 }}><p style={{ fontWeight: 500 }}>{t.name}</p>{t.description && <p style={{ fontSize: 12, color: "#94a3b8" }}>{t.description}</p>}</div>
              <span style={{ fontSize: 12, color: "#94a3b8" }}>{new Date(t.created_at).toLocaleDateString()}</span>
              <button className="dash-revoke-btn" onClick={() => handleDelete(t.id)}><Trash2 size={12} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
