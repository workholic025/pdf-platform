"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2, ArrowLeft, Check, Eye, EyeOff } from "lucide-react";
import { authApi } from "@/lib/auth-api";

function ForgotForm() {
  const params = useSearchParams();
  const resetToken = params.get("token");

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");

  // Reset password mode
  const [newPassword, setNewPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErr("");
    try {
      await authApi.forgotPassword(email);
      setSent(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Request failed");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetToken) return;
    setLoading(true);
    setErr("");
    try {
      await authApi.resetPassword(resetToken, newPassword);
      setResetDone(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Reset failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-left" style={{ flex: "1 1 100%" }}>
        <div className="auth-form-wrap" style={{ maxWidth: 440 }}>
          <Link href="/" className="auth-logo">
            <span className="auth-logo-icon">D</span>
            <span>Dox<span style={{ color: "#4f46e5" }}>PDF</span></span>
          </Link>

          {/* Reset password mode (arrived via email link) */}
          {resetToken && !resetDone && (
            <>
              <h1 className="auth-title">Set new password</h1>
              <p className="auth-sub">Enter a new password for your account.</p>
              <form onSubmit={handleReset} className="auth-form" style={{ marginTop: 24 }}>
                {err && <div className="auth-err">{err}</div>}
                <div className="auth-field">
                  <label>New password</label>
                  <div className="auth-pw-wrap">
                    <input
                      type={showPw ? "text" : "password"}
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      placeholder="Min. 8 characters"
                      required
                      minLength={8}
                      autoFocus
                    />
                    <button type="button" className="auth-pw-eye" onClick={() => setShowPw(v => !v)}>
                      {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
                <button type="submit" className="auth-submit" disabled={loading || newPassword.length < 8}>
                  {loading ? <><Loader2 size={16} className="auth-spin" /> Saving…</> : "Set new password"}
                </button>
              </form>
            </>
          )}

          {resetToken && resetDone && (
            <div className="auth-success-state">
              <div className="auth-success-icon"><Check size={28} /></div>
              <h1 className="auth-title">Password updated!</h1>
              <p className="auth-sub">Your password has been reset successfully.</p>
              <Link href="/login" className="auth-submit" style={{ display: "flex", justifyContent: "center", textDecoration: "none", marginTop: 24 }}>
                Sign in now
              </Link>
            </div>
          )}

          {/* Request reset mode */}
          {!resetToken && !sent && (
            <>
              <h1 className="auth-title">Forgot password?</h1>
              <p className="auth-sub">Enter your email and we&apos;ll send a reset link.</p>
              <form onSubmit={handleRequest} className="auth-form" style={{ marginTop: 24 }}>
                {err && <div className="auth-err">{err}</div>}
                <div className="auth-field">
                  <label>Email address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    autoFocus
                  />
                </div>
                <button type="submit" className="auth-submit" disabled={loading}>
                  {loading ? <><Loader2 size={16} className="auth-spin" /> Sending…</> : "Send reset link"}
                </button>
              </form>
            </>
          )}

          {!resetToken && sent && (
            <div className="auth-success-state">
              <div className="auth-success-icon"><Check size={28} /></div>
              <h1 className="auth-title">Check your email</h1>
              <p className="auth-sub">
                If <strong>{email}</strong> is registered, a reset link has been sent. It expires in 1 hour.
              </p>
              <p style={{ fontSize: 12, color: "#94a3b8", marginTop: 8 }}>
                (Dev mode: check the backend server logs for the reset link.)
              </p>
            </div>
          )}

          <Link href="/login" className="auth-back-link">
            <ArrowLeft size={14} /> Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense>
      <ForgotForm />
    </Suspense>
  );
}
