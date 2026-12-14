"use client";

import { useState } from "react";
import { Save, Loader2, MapPin, Check } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { dashApi } from "@/lib/auth-api";

const REGIONS = [
  { code: "auto",    label: "Auto (nearest)",       desc: "Automatically route to the closest available region." },
  { code: "us-east", label: "US East (N. Virginia)", desc: "Best for users in the eastern United States." },
  { code: "us-west", label: "US West (Oregon)",      desc: "Best for users in the western United States." },
  { code: "eu-west", label: "EU West (Ireland)",     desc: "Best for users in Europe. GDPR compliant." },
  { code: "ap-south",label: "AP South (Mumbai)",     desc: "Best for users in South Asia." },
  { code: "local",   label: "Local only",            desc: "Process everything in-browser. No server used." },
];

export default function RegionsPage() {
  const { user, updateUser } = useAuth();
  const [selected, setSelected] = useState(user?.processing_region ?? "auto");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState("");

  const handleSave = async () => {
    setSaving(true); setErr(""); setSaved(false);
    try {
      const updated = await dashApi.updateProfile({ processing_region: selected });
      updateUser(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="dash-page">
      <div className="dash-page-header">
        <h1>Processing Region</h1>
        <p>Choose where server-side PDF operations are processed.</p>
      </div>

      <div className="dash-panel" style={{ maxWidth: 580 }}>
        <div className="dash-panel-head">
          <MapPin size={18} color="#4f46e5" />
          <h2 className="dash-panel-title">Select region</h2>
        </div>

        {err && <div className="auth-err" style={{ marginBottom: 12 }}>{err}</div>}

        <div className="dash-region-list">
          {REGIONS.map(r => (
            <label key={r.code} className={`dash-region-card ${selected === r.code ? "selected" : ""}`}>
              <input type="radio" name="region" value={r.code} checked={selected === r.code} onChange={() => setSelected(r.code)} />
              <div style={{ flex: 1 }}>
                <p className="dash-region-name">{r.label}</p>
                <p className="dash-region-desc">{r.desc}</p>
              </div>
              {selected === r.code && <Check size={16} color="#4f46e5" />}
            </label>
          ))}
        </div>

        <div style={{ marginTop: 20 }}>
          <button className="dash-btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? <><Loader2 size={14} className="auth-spin" /> Saving…</> :
             saved ? "✓ Saved!" : <><Save size={14} /> Save region</>}
          </button>
        </div>

        <p style={{ fontSize: 12, color: "#94a3b8", marginTop: 12 }}>
          Note: Browser-only tools (Merge, Compress, etc.) always run locally regardless of this setting.
        </p>
      </div>
    </div>
  );
}
