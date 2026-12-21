"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Loader2, Trash2, AlertTriangle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { dashApi } from "@/lib/auth-api";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "es", label: "Spanish" },
  { code: "pt", label: "Portuguese" },
  { code: "zh", label: "Chinese" },
  { code: "ja", label: "Japanese" },
  { code: "ar", label: "Arabic" },
];

export default function ProfilePage() {
  const { user, updateUser, logout } = useAuth();
  const router = useRouter();
  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [language, setLanguage] = useState(user?.preferred_language ?? "en");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState("");
  const [showDelete, setShowDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr("");
    setSaved(false);
    try {
      const updated = await dashApi.updateProfile({ full_name: fullName, preferred_language: language });
      updateUser(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await dashApi.deleteAccount();
      logout();
      router.replace("/");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Delete failed");
      setDeleting(false);
    }
  };

  return (
    <div className="dash-page">
      <div className="dash-page-header">
        <h1>Profile</h1>
        <p>Manage your personal information and preferences.</p>
      </div>

      <div className="dash-panel" style={{ maxWidth: 560 }}>
        <h2 className="dash-panel-title">Personal information</h2>

        {/* Avatar */}
        <div className="dash-avatar-section">
          <div className="dash-avatar-lg" style={{ background: "#4f46e5" }}>
            {user?.avatar_url ? (
              <img src={user.avatar_url} alt="avatar" />
            ) : (
              (user?.full_name?.[0] ?? user?.email?.[0] ?? "U").toUpperCase()
            )}
          </div>
          <div>
            <p style={{ fontSize: 13, fontWeight: 600, color: "#334155" }}>{user?.email}</p>
            <p style={{ fontSize: 12, color: "#94a3b8" }}>
              Joined {user?.created_at ? new Date(user.created_at).toLocaleDateString() : "—"}
            </p>
            {user?.auth_provider === "google" && (
              <span className="dash-badge-google">Google account</span>
            )}
          </div>
        </div>

        <form onSubmit={handleSave} className="dash-form">
          {err && <div className="auth-err">{err}</div>}

          <div className="dash-field">
            <label>Full name</label>
            <input
              type="text"
              value={fullName}
              onChange={e => setFullName(e.target.value)}
              placeholder="Your full name"
            />
          </div>

          <div className="dash-field">
            <label>Email address</label>
            <input type="email" value={user?.email ?? ""} disabled className="dash-input-disabled" />
            <p className="dash-field-hint">Email cannot be changed.</p>
          </div>

          <div className="dash-field">
            <label>Language</label>
            <select value={language} onChange={e => setLanguage(e.target.value)}>
              {LANGUAGES.map(l => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </div>

          <button type="submit" className="dash-btn-primary" disabled={saving}>
            {saving ? <><Loader2 size={15} className="auth-spin" /> Saving…</> :
             saved ? "✓ Saved!" : <><Save size={15} /> Save changes</>}
          </button>
        </form>
      </div>

      {/* Danger zone */}
      <div className="dash-panel dash-danger-panel" style={{ maxWidth: 560, marginTop: 20 }}>
        <h2 className="dash-panel-title" style={{ color: "#ef4444" }}>Danger zone</h2>
        <p style={{ fontSize: 13, color: "#64748b", marginBottom: 16 }}>
          Deleting your account is permanent and cannot be undone.
        </p>
        {!showDelete ? (
          <button className="dash-btn-danger" onClick={() => setShowDelete(true)}>
            <Trash2 size={15} /> Delete account
          </button>
        ) : (
          <div className="dash-confirm-block">
            <AlertTriangle size={18} color="#ef4444" />
            <p>Are you sure? This will deactivate your account immediately.</p>
            <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
              <button className="dash-btn-danger" disabled={deleting} onClick={handleDelete}>
                {deleting ? "Deleting…" : "Yes, delete account"}
              </button>
              <button className="dash-btn-ghost" onClick={() => setShowDelete(false)}>Cancel</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
