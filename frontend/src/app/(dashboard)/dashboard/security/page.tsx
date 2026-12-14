"use client";

import { useState, useEffect } from "react";
import { Shield, Key, Smartphone, Monitor, Trash2, Loader2, Check, Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { authApi, SessionOut } from "@/lib/auth-api";

export default function SecurityPage() {
  const { user, refreshUser } = useAuth();
  const [sessions, setSessions] = useState<SessionOut[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);

  // Change password
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [showCur, setShowCur] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState("");
  const [pwErr, setPwErr] = useState("");

  // 2FA
  const [totpSetup, setTotpSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [totpLoading, setTotpLoading] = useState(false);
  const [totpMsg, setTotpMsg] = useState("");
  const [totpErr, setTotpErr] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [disablePw, setDisablePw] = useState("");
  const [showDisable, setShowDisable] = useState(false);

  useEffect(() => {
    authApi.getSessions()
      .then(setSessions)
      .catch(() => {})
      .finally(() => setLoadingSessions(false));
  }, []);

  const handleChangePw = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwSaving(true); setPwErr(""); setPwMsg("");
    try {
      await authApi.changePassword(currentPw, newPw);
      setPwMsg("Password updated successfully.");
      setCurrentPw(""); setNewPw("");
    } catch (e) {
      setPwErr(e instanceof Error ? e.message : "Failed");
    } finally {
      setPwSaving(false);
    }
  };

  const handleSetup2FA = async () => {
    setTotpLoading(true); setTotpErr("");
    try {
      const res = await authApi.setup2FA();
      setTotpSetup(res);
    } catch (e) {
      setTotpErr(e instanceof Error ? e.message : "Setup failed");
    } finally {
      setTotpLoading(false);
    }
  };

  const handleVerify2FA = async () => {
    setTotpLoading(true); setTotpErr(""); setTotpMsg("");
    try {
      await authApi.verify2FA(totpCode);
      setTotpMsg("2FA enabled successfully!");
      setTotpSetup(null); setTotpCode("");
      await refreshUser();
    } catch (e) {
      setTotpErr(e instanceof Error ? e.message : "Invalid code");
    } finally {
      setTotpLoading(false);
    }
  };

  const handleDisable2FA = async () => {
    setTotpLoading(true); setTotpErr("");
    try {
      await authApi.disable2FA(disableCode, disablePw);
      setTotpMsg("2FA disabled.");
      setShowDisable(false); setDisableCode(""); setDisablePw("");
      await refreshUser();
    } catch (e) {
      setTotpErr(e instanceof Error ? e.message : "Failed");
    } finally {
      setTotpLoading(false);
    }
  };

  const handleRevokeSession = async (id: string) => {
    try {
      await authApi.deleteSession(id);
      setSessions(prev => prev.filter(s => s.id !== id));
    } catch { /* ignore */ }
  };

  return (
    <div className="dash-page">
      <div className="dash-page-header">
        <h1>Security</h1>
        <p>Manage your password, two-factor authentication, and active sessions.</p>
      </div>

      {/* Change password */}
      <div className="dash-panel" style={{ maxWidth: 520, marginBottom: 20 }}>
        <div className="dash-panel-head">
          <Key size={18} color="#4f46e5" />
          <h2 className="dash-panel-title">Change password</h2>
        </div>
        {user?.auth_provider === "google" ? (
          <p style={{ fontSize: 13, color: "#64748b" }}>Password login is not available for Google accounts.</p>
        ) : (
          <form onSubmit={handleChangePw} className="dash-form">
            {pwErr && <div className="auth-err">{pwErr}</div>}
            {pwMsg && <div className="dash-success">{pwMsg}</div>}
            <div className="dash-field">
              <label>Current password</label>
              <div className="auth-pw-wrap">
                <input type={showCur ? "text" : "password"} value={currentPw} onChange={e => setCurrentPw(e.target.value)} required />
                <button type="button" className="auth-pw-eye" onClick={() => setShowCur(v => !v)}>
                  {showCur ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
            <div className="dash-field">
              <label>New password</label>
              <div className="auth-pw-wrap">
                <input type={showNew ? "text" : "password"} value={newPw} onChange={e => setNewPw(e.target.value)} required minLength={8} />
                <button type="button" className="auth-pw-eye" onClick={() => setShowNew(v => !v)}>
                  {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
            <button type="submit" className="dash-btn-primary" disabled={pwSaving}>
              {pwSaving ? <><Loader2 size={14} className="auth-spin" /> Saving…</> : "Update password"}
            </button>
          </form>
        )}
      </div>

      {/* 2FA */}
      <div className="dash-panel" style={{ maxWidth: 520, marginBottom: 20 }}>
        <div className="dash-panel-head">
          <Smartphone size={18} color="#4f46e5" />
          <h2 className="dash-panel-title">Two-factor authentication</h2>
          <span className={`dash-2fa-badge ${user?.totp_enabled ? "on" : "off"}`}>
            {user?.totp_enabled ? "Enabled" : "Disabled"}
          </span>
        </div>
        {totpErr && <div className="auth-err" style={{ marginBottom: 12 }}>{totpErr}</div>}
        {totpMsg && <div className="dash-success" style={{ marginBottom: 12 }}><Check size={14} />{totpMsg}</div>}

        {!user?.totp_enabled && !totpSetup && (
          <div>
            <p style={{ fontSize: 13, color: "#64748b", marginBottom: 16 }}>
              Add an extra layer of security. Use any TOTP app (Google Authenticator, Authy, etc.).
            </p>
            <button className="dash-btn-primary" onClick={handleSetup2FA} disabled={totpLoading}>
              {totpLoading ? <><Loader2 size={14} className="auth-spin" /> Setting up…</> : <><Shield size={14} /> Set up 2FA</>}
            </button>
          </div>
        )}

        {!user?.totp_enabled && totpSetup && (
          <div className="dash-totp-setup">
            <p style={{ fontSize: 13, color: "#334155", marginBottom: 8 }}>
              1. Open your authenticator app and add a new account manually.
            </p>
            <div className="dash-totp-secret-box">
              <code>{totpSetup.secret}</code>
              <button className="dash-copy-btn" onClick={() => navigator.clipboard.writeText(totpSetup.secret)}>
                Copy
              </button>
            </div>
            <p style={{ fontSize: 11, color: "#94a3b8", marginBottom: 16 }}>
              Or use this key in your app. Issuer: DoxPDF
            </p>
            <p style={{ fontSize: 13, color: "#334155", marginBottom: 8 }}>
              2. Enter the 6-digit code to confirm:
            </p>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={totpCode}
                onChange={e => setTotpCode(e.target.value)}
                placeholder="000000"
                className="dash-totp-input"
              />
              <button className="dash-btn-primary" onClick={handleVerify2FA} disabled={totpLoading || totpCode.length !== 6}>
                {totpLoading ? <Loader2 size={14} className="auth-spin" /> : "Verify & enable"}
              </button>
            </div>
          </div>
        )}

        {user?.totp_enabled && !showDisable && (
          <div>
            <p style={{ fontSize: 13, color: "#64748b", marginBottom: 16 }}>
              Your account is protected with two-factor authentication.
            </p>
            <button className="dash-btn-danger" onClick={() => setShowDisable(true)}>Disable 2FA</button>
          </div>
        )}

        {user?.totp_enabled && showDisable && (
          <div className="dash-totp-setup">
            <p style={{ fontSize: 13, color: "#334155", marginBottom: 12 }}>
              Enter your current TOTP code and password to disable 2FA:
            </p>
            <div className="dash-field">
              <label>TOTP code</label>
              <input type="text" inputMode="numeric" maxLength={6} value={disableCode} onChange={e => setDisableCode(e.target.value)} placeholder="000000" className="dash-totp-input" />
            </div>
            <div className="dash-field">
              <label>Password</label>
              <input type="password" value={disablePw} onChange={e => setDisablePw(e.target.value)} />
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
              <button className="dash-btn-danger" onClick={handleDisable2FA} disabled={totpLoading}>
                {totpLoading ? "Disabling…" : "Disable 2FA"}
              </button>
              <button className="dash-btn-ghost" onClick={() => setShowDisable(false)}>Cancel</button>
            </div>
          </div>
        )}
      </div>

      {/* Active sessions */}
      <div className="dash-panel" style={{ maxWidth: 640 }}>
        <div className="dash-panel-head">
          <Monitor size={18} color="#4f46e5" />
          <h2 className="dash-panel-title">Active sessions</h2>
        </div>
        {loadingSessions ? (
          <div className="dash-empty">Loading…</div>
        ) : sessions.length === 0 ? (
          <div className="dash-empty"><p>No active sessions found.</p></div>
        ) : (
          <div className="dash-session-list">
            {sessions.map(s => (
              <div key={s.id} className="dash-session-row">
                <Monitor size={16} color="#94a3b8" style={{ flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p className="dash-session-ua">{s.user_agent || "Unknown browser"}</p>
                  <p className="dash-session-meta">
                    {s.ip_address || "—"} · Last used {new Date(s.last_used_at).toLocaleDateString()}
                  </p>
                </div>
                <button className="dash-revoke-btn" onClick={() => handleRevokeSession(s.id)}>
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
