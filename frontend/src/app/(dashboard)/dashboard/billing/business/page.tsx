"use client";

import { useState, useEffect } from "react";
import { Save, Loader2, Building2 } from "lucide-react";
import { dashApi, BillingProfile } from "@/lib/auth-api";

export default function BusinessInfoPage() {
  const [profile, setProfile] = useState<BillingProfile>({ company_name: null, tax_id: null, address: null, billing_email: null });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    dashApi.getBillingProfile().then(setProfile).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setErr(""); setSaved(false);
    try {
      const updated = await dashApi.updateBillingProfile(profile);
      setProfile(updated); setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="dash-page"><div className="dash-empty">Loading…</div></div>;

  return (
    <div className="dash-page">
      <div className="dash-page-header">
        <h1>Business Information</h1>
        <p>Your billing details appear on invoices.</p>
      </div>

      <div className="dash-panel" style={{ maxWidth: 520 }}>
        <div className="dash-panel-head">
          <Building2 size={18} color="#4f46e5" />
          <h2 className="dash-panel-title">Billing details</h2>
        </div>

        {err && <div className="auth-err">{err}</div>}

        <form onSubmit={handleSave} className="dash-form">
          <div className="dash-field">
            <label>Company name</label>
            <input
              value={profile.company_name ?? ""}
              onChange={e => setProfile(p => ({ ...p, company_name: e.target.value || null }))}
              placeholder="Acme Inc."
            />
          </div>

          <div className="dash-field">
            <label>Tax ID / VAT number</label>
            <input
              value={profile.tax_id ?? ""}
              onChange={e => setProfile(p => ({ ...p, tax_id: e.target.value || null }))}
              placeholder="US123456789"
            />
          </div>

          <div className="dash-field">
            <label>Billing address</label>
            <textarea
              value={profile.address ?? ""}
              onChange={e => setProfile(p => ({ ...p, address: e.target.value || null }))}
              placeholder="123 Main St, Suite 400&#10;San Francisco, CA 94105&#10;United States"
              rows={3}
              className="dash-textarea"
            />
          </div>

          <div className="dash-field">
            <label>Billing email</label>
            <input
              type="email"
              value={profile.billing_email ?? ""}
              onChange={e => setProfile(p => ({ ...p, billing_email: e.target.value || null }))}
              placeholder="billing@acme.com"
            />
          </div>

          <button type="submit" className="dash-btn-primary" disabled={saving}>
            {saving ? <><Loader2 size={14} className="auth-spin" /> Saving…</> :
             saved ? "✓ Saved!" : <><Save size={14} /> Save billing info</>}
          </button>
        </form>
      </div>
    </div>
  );
}
