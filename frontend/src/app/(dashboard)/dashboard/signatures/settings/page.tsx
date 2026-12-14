"use client";
import { useState, useEffect } from "react";
import { Save, Loader2, Bell } from "lucide-react";
import { dashApi, Preferences } from "@/lib/auth-api";

export default function SigSettingsPage() {
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    dashApi.getPreferences().then(setPrefs).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    if (!prefs) return;
    setSaving(true); setSaved(false);
    try {
      const updated = await dashApi.updatePreferences({
        email_notifications: prefs.email_notifications,
        signature_reminder_days: prefs.signature_reminder_days,
      });
      setPrefs(updated); setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch { /* ignore */ } finally { setSaving(false); }
  };

  if (loading) return <div className="dash-page"><div className="dash-empty">Loading…</div></div>;

  return (
    <div className="dash-page">
      <div className="dash-page-header"><h1>Signature Settings</h1><p>Notification and reminder preferences for signatures.</p></div>
      <div className="dash-panel" style={{ maxWidth: 480 }}>
        <div className="dash-panel-head"><Bell size={18} color="#4f46e5" /><h2 className="dash-panel-title">Notifications</h2></div>
        <div className="dash-form">
          <label className="dash-toggle-row">
            <div>
              <p style={{ fontWeight: 500, fontSize: 14 }}>Email notifications</p>
              <p style={{ fontSize: 12, color: "#94a3b8" }}>Receive email updates for signature requests.</p>
            </div>
            <div className={`dash-toggle ${prefs?.email_notifications ? "on" : ""}`} onClick={() => setPrefs(p => p ? { ...p, email_notifications: !p.email_notifications } : p)} />
          </label>
          <div className="dash-field" style={{ marginTop: 20 }}>
            <label>Auto-reminder after (days)</label>
            <select value={prefs?.signature_reminder_days ?? 3} onChange={e => setPrefs(p => p ? { ...p, signature_reminder_days: Number(e.target.value) } : p)}>
              <option value={1}>1 day</option>
              <option value={2}>2 days</option>
              <option value={3}>3 days</option>
              <option value={5}>5 days</option>
              <option value={7}>7 days</option>
              <option value={0}>Never</option>
            </select>
          </div>
          <button className="dash-btn-primary" style={{ marginTop: 20 }} onClick={handleSave} disabled={saving}>
            {saving ? <><Loader2 size={14} className="auth-spin" /> Saving…</> : saved ? "✓ Saved!" : <><Save size={14} /> Save settings</>}
          </button>
        </div>
      </div>
    </div>
  );
}
