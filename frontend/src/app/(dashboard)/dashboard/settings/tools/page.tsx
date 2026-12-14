"use client";

import { useState, useEffect } from "react";
import { Save, Loader2, Settings } from "lucide-react";
import { dashApi, Preferences } from "@/lib/auth-api";

const OCR_LANGS = [
  { code: "eng", label: "English" }, { code: "fra", label: "French" },
  { code: "deu", label: "German" }, { code: "spa", label: "Spanish" },
  { code: "ita", label: "Italian" }, { code: "por", label: "Portuguese" },
  { code: "chi_sim", label: "Chinese (Simplified)" }, { code: "chi_tra", label: "Chinese (Traditional)" },
  { code: "jpn", label: "Japanese" }, { code: "kor", label: "Korean" },
  { code: "ara", label: "Arabic" }, { code: "hin", label: "Hindi" },
  { code: "rus", label: "Russian" }, { code: "tur", label: "Turkish" },
];

export default function ToolPrefsPage() {
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    dashApi.getPreferences().then(setPrefs).catch(() => setErr("Failed to load")).finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prefs) return;
    setSaving(true); setErr(""); setSaved(false);
    try {
      const updated = await dashApi.updatePreferences({
        compression_quality: prefs.compression_quality,
        ocr_language: prefs.ocr_language,
        auto_purge_days: prefs.auto_purge_days,
      });
      setPrefs(updated);
      setSaved(true);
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
        <h1>Tool Preferences</h1>
        <p>Default settings applied to your PDF tool operations.</p>
      </div>

      <div className="dash-panel" style={{ maxWidth: 520 }}>
        <div className="dash-panel-head">
          <Settings size={18} color="#4f46e5" />
          <h2 className="dash-panel-title">Defaults</h2>
        </div>

        {err && <div className="auth-err">{err}</div>}

        <form onSubmit={handleSave} className="dash-form">
          <div className="dash-field">
            <label>Default compression quality</label>
            <select value={prefs?.compression_quality ?? "medium"} onChange={e => setPrefs(p => p ? { ...p, compression_quality: e.target.value } : p)}>
              <option value="low">Low (smallest file)</option>
              <option value="medium">Medium (balanced)</option>
              <option value="high">High (best quality)</option>
            </select>
            <p className="dash-field-hint">Used as the default setting in Compress PDF.</p>
          </div>

          <div className="dash-field">
            <label>Default OCR language</label>
            <select value={prefs?.ocr_language ?? "eng"} onChange={e => setPrefs(p => p ? { ...p, ocr_language: e.target.value } : p)}>
              {OCR_LANGS.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
            <p className="dash-field-hint">Used as the default language in OCR PDF.</p>
          </div>

          <div className="dash-field">
            <label>Auto-purge uploaded files after</label>
            <select value={prefs?.auto_purge_days ?? 7} onChange={e => setPrefs(p => p ? { ...p, auto_purge_days: Number(e.target.value) } : p)}>
              <option value={1}>1 day</option>
              <option value={3}>3 days</option>
              <option value={7}>7 days</option>
              <option value={14}>14 days</option>
              <option value={30}>30 days</option>
            </select>
            <p className="dash-field-hint">Server-side files are deleted after this period.</p>
          </div>

          <button type="submit" className="dash-btn-primary" disabled={saving}>
            {saving ? <><Loader2 size={14} className="auth-spin" /> Saving…</> :
             saved ? "✓ Saved!" : <><Save size={14} /> Save preferences</>}
          </button>
        </form>
      </div>
    </div>
  );
}
