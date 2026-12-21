"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Check, Eye, EyeOff, AlertCircle, ArrowLeft } from "lucide-react";
import { authApi } from "@/lib/auth-api";

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");

  // No token → send to forgot-password
  useEffect(() => {
    if (!token) router.replace("/forgot-password");
  }, [token, router]);

  if (!token) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setErr("Passwords do not match.");
      return;
    }
    setLoading(true);
    setErr("");
    try {
      await authApi.resetPassword(token, newPassword);
      setDone(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Reset failed. The link may have expired.");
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

          {done ? (
            <div className="auth-success-state">
              <div className="auth-success-icon"><Check size={28} /></div>
              <h1 className="auth-title">Password updated!</h1>
              <p className="auth-sub">
                Your password has been reset. You can now sign in with your new password.
              </p>
              <Link
                href="/login"
                className="auth-submit"
                style={{ display: "flex", justifyContent: "center", textDecoration: "none", marginTop: 24 }}
              >
                Sign in
              </Link>
            </div>
          ) : (
            <>
              <h1 className="auth-title">Set new password</h1>
              <p className="auth-sub">Enter a new password for your DoxPDF account.</p>

              <form onSubmit={handleSubmit} className="auth-form" style={{ marginTop: 24 }}>
                {err && (
                  <div className="auth-err">
                    <AlertCircle size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: 6 }} />
                    {err}
                  </div>
                )}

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
                      autoComplete="new-password"
                    />
                    <button type="button" className="auth-pw-eye" onClick={() => setShowPw(v => !v)}>
                      {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div className="auth-field">
                  <label>Confirm new password</label>
                  <div className="auth-pw-wrap">
                    <input
                      type={showPw ? "text" : "password"}
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                      required
                      autoComplete="new-password"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="auth-submit"
                  disabled={loading || newPassword.length < 8}
                >
                  {loading
                    ? <><Loader2 size={16} className="auth-spin" /> Saving…</>
                    : "Set new password"}
                </button>
              </form>
            </>
          )}

          <Link href="/login" className="auth-back-link">
            <ArrowLeft size={14} /> Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
