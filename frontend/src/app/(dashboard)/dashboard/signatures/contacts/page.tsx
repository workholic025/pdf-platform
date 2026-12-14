"use client";
import { useState, useEffect } from "react";
import { Contact, Plus, Trash2, Loader2, Search } from "lucide-react";
import { dashApi, Contact as C } from "@/lib/auth-api";

export default function ContactsPage() {
  const [contacts, setContacts] = useState<C[]>([]);
  const [filtered, setFiltered] = useState<C[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ email: "", name: "", company: "", phone: "" });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    dashApi.getContacts().then(c => { setContacts(c); setFiltered(c); }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const q = search.toLowerCase();
    setFiltered(contacts.filter(c => c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q)));
  }, [search, contacts]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const c = await dashApi.createContact({ ...form });
      setContacts(prev => [c, ...prev]);
      setForm({ email: "", name: "", company: "", phone: "" }); setShowCreate(false);
    } catch { /* ignore */ } finally { setCreating(false); }
  };

  const handleDelete = async (id: string) => {
    try { await dashApi.deleteContact(id); setContacts(prev => prev.filter(c => c.id !== id)); } catch { /* ignore */ }
  };

  return (
    <div className="dash-page">
      <div className="dash-page-header"><h1>Contacts</h1><p>Your signature address book.</p></div>
      <div style={{ display: "flex", gap: 10, justifyContent: "space-between", marginBottom: 16, flexWrap: "wrap" }}>
        <div className="dash-search-wrap"><Search size={14} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search contacts…" /></div>
        <button className="dash-btn-primary" onClick={() => setShowCreate(v => !v)}><Plus size={14} /> Add contact</button>
      </div>
      {showCreate && (
        <div className="dash-panel" style={{ marginBottom: 16 }}>
          <form onSubmit={handleCreate} className="dash-form">
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="dash-field"><label>Name</label><input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required /></div>
              <div className="dash-field"><label>Email</label><input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} required /></div>
              <div className="dash-field"><label>Company</label><input value={form.company} onChange={e => setForm(p => ({ ...p, company: e.target.value }))} /></div>
              <div className="dash-field"><label>Phone</label><input value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} /></div>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button type="submit" className="dash-btn-primary" disabled={creating}>{creating ? <Loader2 size={14} className="auth-spin" /> : "Save contact"}</button>
              <button type="button" className="dash-btn-ghost" onClick={() => setShowCreate(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}
      {loading ? <div className="dash-empty">Loading…</div> :
       filtered.length === 0 ? <div className="dash-empty"><Contact size={28} /><p>{search ? "No contacts match your search." : "No contacts yet."}</p></div> : (
        <div className="dash-panel">
          {filtered.map(c => (
            <div key={c.id} className="dash-table-row">
              <div className="dash-member-avatar" style={{ background: "#e0e7ff", color: "#4f46e5" }}>{c.name[0].toUpperCase()}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontWeight: 500, fontSize: 14 }}>{c.name}</p>
                <p style={{ fontSize: 12, color: "#64748b" }}>{c.email}{c.company ? ` · ${c.company}` : ""}</p>
              </div>
              {c.phone && <span style={{ fontSize: 12, color: "#94a3b8" }}>{c.phone}</span>}
              <button className="dash-revoke-btn" onClick={() => handleDelete(c.id)}><Trash2 size={12} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
