"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2, Check, AlertCircle, Mail, RefreshCw, ArrowLeft } from "lucide-react";
import { authApi } from "@/lib/auth-api";
import { useAuth } from "@/contexts/AuthContext";

type Status = "loading" | "success" | "expired" | "invalid" | "no-token" | "resent";

function VerifyEmailContent() {
  const params = useSearchParams();
  const token = params.get("token");
  const { user } = useAuth();

  const [status, setStatus] = useState<Status>(token ? "loading" : "no-token");
  const [msg, setMsg] = useState("");
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token) return;
    authApi.verifyEmail(token)
      .then(() => setStatus("success"))
      .catch(e => {
        const detail = e instanceof Error ? e.message : "Verification failed.";
        if (detail.toLowerCase().includes("expired")) {
          setStatus("expired");
        } else {
          setStatus("invalid");
        }
        setMsg(detail);
      });
  }, [token]);

  const handleResend = async () => {
    setResending(true);
    try {
      await authApi.resendVerification();
      setStatus("resent");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed to resend.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-left" style={{ flex: "1 1 100%" }}>
        <div className="auth-form-wrap" style={{ maxWidth: 440, textAlign: "center" }}>
          <Link href="/" className="auth-logo" style={{ justifyContent: "center" }}>
            <span className="auth-logo-icon">D</span>
            <span>Dox<span style={{ color: "#4f46e5" }}>PDF</span></span>
          </Link>

          {status === "loading" && (
            <div style={{ marginTop: 48 }}>
              <Loader2 size={36} color="#4f46e5" style={{ animation: "spin 1s linear infinite", display: "block", margin: "0 auto 16px" }} />
              <p className="auth-sub">Verifying your email…</p>
            </div>
          )}

          {status === "success" && (
            <div className="auth-success-state" style={{ marginTop: 40 }}>
              <div className="auth-success-icon"><Check size={28} /></div>
              <h1 className="auth-title">Email verified!</h1>
              <p className="auth-sub">Your email address has been confirmed. You can now use all DoxPDF features.</p>
              <Link
                href="/dashboard"
                className="auth-submit"
                style={{ display: "flex", justifyContent: "center", textDecoration: "none", marginTop: 24 }}
              >
                Go to dashboard
              </Link>
            </div>
          )}

          {(status === "expired" || status === "invalid") && (
            <div style={{ marginTop: 40 }}>
              <div style={{
                width: 56, height: 56, borderRadius: 16,
                background: "#fee2e2", display: "flex",
                alignItems: "center", justifyContent: "center",
                margin: "0 auto 20px",
              }}>
                <AlertCircle size={28} color="#dc2626" />
              </div>
              <h1 className="auth-title">
                {status === "expired" ? "Link expired" : "Invalid link"}
              </h1>
              <p className="auth-sub" style={{ color: "#64748b" }}>
                {status === "expired"
                  ? "This verification link has expired. Request a new one."
                  : msg || "This verification link is invalid or has already been used."}
              </p>
              {user && !user.is_verified && (
                <button
                  onClick={handleResend}
                  disabled={resending}
                  className="auth-submit"
                  style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 24, cursor: "pointer", border: "none", width: "100%" }}
                >
                  {resending
                    ? <><Loader2 size={15} style={{ animation: "spin 1s linear infinite" }} /> Sending…</>
                    : <><RefreshCw size={15} /> Resend verification email</>}
                </button>
              )}
              {!user && (
                <Link
                  href="/login"
                  className="auth-submit"
                  style={{ display: "flex", justifyContent: "center", textDecoration: "none", marginTop: 24 }}
                >
                  Sign in to resend
                </Link>
              )}
            </div>
          )}

          {status === "resent" && (
            <div className="auth-success-state" style={{ marginTop: 40 }}>
              <div className="auth-success-icon"><Check size={28} /></div>
              <h1 className="auth-title">Email sent!</h1>
              <p className="auth-sub">A new verification link has been sent to your email address.</p>
            </div>
          )}

          {status === "no-token" && (
            <div style={{ marginTop: 40 }}>
              <div style={{
                width: 56, height: 56, borderRadius: 16,
                background: "#eef2ff", display: "flex",
                alignItems: "center", justifyContent: "center",
                margin: "0 auto 20px",
              }}>
                <Mail size={28} color="#4f46e5" />
              </div>
              <h1 className="auth-title">Check your inbox</h1>
              <p className="auth-sub">
                Click the verification link sent to your email address to confirm your account.
              </p>
              <p style={{ fontSize: 12, color: "#94a3b8", marginTop: 8 }}>
                Didn&apos;t receive it? Check your spam folder.
              </p>
              {user && !user.is_verified && (
                <button
                  onClick={handleResend}
                  disabled={resending}
                  className="auth-submit"
                  style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 24, cursor: "pointer", border: "none", width: "100%" }}
                >
                  {resending
                    ? <><Loader2 size={15} style={{ animation: "spin 1s linear infinite" }} /> Sending…</>
                    : <><RefreshCw size={15} /> Resend verification email</>}
                </button>
              )}
              {!user && (
                <Link
                  href="/dashboard"
                  className="auth-submit"
                  style={{ display: "flex", justifyContent: "center", textDecoration: "none", marginTop: 24 }}
                >
                  Go to dashboard
                </Link>
              )}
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

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmailContent />
    </Suspense>
  );
}
