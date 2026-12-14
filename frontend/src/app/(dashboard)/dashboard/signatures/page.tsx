"use client";

import { useState, useEffect, useRef } from "react";
import { PenTool, Plus, Trash2, Check, Type, Upload } from "lucide-react";
import { dashApi, SignatureItem } from "@/lib/auth-api";

type SigMode = "draw" | "type" | "upload";

export default function SignaturesPage() {
  const [sigs, setSigs] = useState<SignatureItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<SigMode>("type");
  const [showCreate, setShowCreate] = useState(false);
  const [typedText, setTypedText] = useState("");
  const [sigName, setSigName] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadPreview, setUploadPreview] = useState<string | null>(null);

  useEffect(() => {
    dashApi.getSignatures().then(setSigs).catch(() => {}).finally(() => setLoading(false));
  }, []);

  // Canvas drawing
  const startDraw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    drawing.current = true;
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) { ctx.beginPath(); ctx.moveTo(e.nativeEvent.offsetX, e.nativeEvent.offsetY); }
  };
  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) { ctx.lineWidth = 2.5; ctx.strokeStyle = "#1e293b"; ctx.lineTo(e.nativeEvent.offsetX, e.nativeEvent.offsetY); ctx.stroke(); }
  };
  const stopDraw = () => { drawing.current = false; };
  const clearCanvas = () => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx && canvasRef.current) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setUploadPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    let data = "";
    if (mode === "type") data = typedText;
    else if (mode === "draw") data = canvasRef.current?.toDataURL("image/png") ?? "";
    else if (mode === "upload") data = uploadPreview ?? "";
    if (!data) return;

    setSaving(true); setErr("");
    try {
      const sig = await dashApi.createSignature({ sig_type: mode, data, name: sigName || undefined });
      setSigs(prev => [sig, ...prev]);
      setShowCreate(false); setTypedText(""); setSigName(""); setUploadPreview(null); clearCanvas();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await dashApi.deleteSignature(id);
      setSigs(prev => prev.filter(s => s.id !== id));
    } catch { /* ignore */ }
  };

  return (
    <div className="dash-page">
      <div className="dash-page-header">
        <h1>My Signatures</h1>
        <p>Create and manage your saved signatures for document signing.</p>
      </div>

      {err && <div className="auth-err" style={{ marginBottom: 16 }}>{err}</div>}

      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
        <button className="dash-btn-primary" onClick={() => setShowCreate(v => !v)}>
          <Plus size={14} /> New signature
        </button>
      </div>

      {showCreate && (
        <div className="dash-panel" style={{ marginBottom: 20 }}>
          <h2 className="dash-panel-title">Create signature</h2>

          {/* Mode tabs */}
          <div className="dash-sig-tabs">
            {([["type", "Type", <Type key="t" size={14} />], ["draw", "Draw", <PenTool key="d" size={14} />], ["upload", "Upload", <Upload key="u" size={14} />]] as [SigMode, string, React.ReactNode][]).map(([m, label, icon]) => (
              <button key={m} className={`dash-sig-tab ${mode === m ? "active" : ""}`} onClick={() => setMode(m)}>
                {icon} {label}
              </button>
            ))}
          </div>

          {mode === "type" && (
            <div className="dash-sig-type-preview">
              <input
                className="dash-sig-type-input"
                value={typedText}
                onChange={e => setTypedText(e.target.value)}
                placeholder="Type your signature…"
              />
              <div className="dash-sig-type-display">{typedText || "Signature Preview"}</div>
            </div>
          )}

          {mode === "draw" && (
            <div className="dash-sig-canvas-wrap">
              <canvas
                ref={canvasRef}
                width={480}
                height={150}
                className="dash-sig-canvas"
                onMouseDown={startDraw}
                onMouseMove={draw}
                onMouseUp={stopDraw}
                onMouseLeave={stopDraw}
              />
              <button className="dash-btn-ghost" style={{ marginTop: 8 }} onClick={clearCanvas}>Clear</button>
            </div>
          )}

          {mode === "upload" && (
            <div className="dash-sig-upload-wrap">
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
              <button className="dash-btn-ghost" onClick={() => fileInputRef.current?.click()}>
                <Upload size={14} /> Choose image
              </button>
              {uploadPreview && <img src={uploadPreview} alt="signature preview" className="dash-sig-upload-preview" />}
            </div>
          )}

          <div className="dash-field" style={{ marginTop: 12 }}>
            <label>Label <span style={{ color: "#94a3b8", fontWeight: 400 }}>(optional)</span></label>
            <input value={sigName} onChange={e => setSigName(e.target.value)} placeholder="e.g. Formal, Casual" />
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
            <button className="dash-btn-primary" onClick={handleSave} disabled={saving}>
              {saving ? "Saving…" : <><Check size={14} /> Save signature</>}
            </button>
            <button className="dash-btn-ghost" onClick={() => setShowCreate(false)}>Cancel</button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="dash-empty">Loading…</div>
      ) : sigs.length === 0 ? (
        <div className="dash-empty">
          <PenTool size={28} />
          <p>No signatures yet. Create one to use in document signing.</p>
        </div>
      ) : (
        <div className="dash-sig-grid">
          {sigs.map(s => (
            <div key={s.id} className={`dash-sig-card ${s.is_default ? "default" : ""}`}>
              {s.is_default && <span className="dash-sig-default-badge">Default</span>}
              <div className="dash-sig-preview">
                {s.sig_type === "type" ? (
                  <span className="dash-sig-type-text">{s.data}</span>
                ) : (
                  <img src={s.data} alt={s.name ?? "signature"} />
                )}
              </div>
              <div className="dash-sig-footer">
                <span className="dash-sig-label">{s.name ?? s.sig_type}</span>
                <button className="dash-revoke-btn" onClick={() => handleDelete(s.id)}>
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
