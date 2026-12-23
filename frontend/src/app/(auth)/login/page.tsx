"use client";

import { useState, useEffect, Suspense } from "react";
import SessionCheck from "@/components/SessionCheck";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, loading: authLoading, login, loginWithGoogle, loginWith2FA } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const [totpMode, setTotpMode] = useState(false);
  const [pendingToken, setPendingToken] = useState("");
  const [totpCode, setTotpCode] = useState("");

  // Validate next param: must be a relative path (starts with /, no //)
  const rawNext = params.get("next") ?? "";
  const nextPath = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/dashboard";

  // Prefetch destination so post-login navigation is instant
  useEffect(() => { router.prefetch(nextPath); }, [nextPath, router]);

  // Redirect if already logged in — only after session verification completes
  useEffect(() => {
    if (!authLoading && user) router.replace(nextPath);
  }, [authLoading, user, nextPath, router]);

  useEffect(() => {
    const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!googleClientId) return;
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => {
      window.google?.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response: { credential: string }) => {
          setLoading(true);
          setErr("");
          try {
            await loginWithGoogle(response.credential);
            router.push(nextPath);
          } catch (e) {
            setErr(e instanceof Error ? e.message : "Google sign-in failed");
          } finally {
            setLoading(false);
          }
        },
      });
      window.google?.accounts.id.renderButton(
        document.getElementById("google-btn"),
        { theme: "outline", size: "large", text: "signin_with", width: "340" }
      );
    };
    document.head.appendChild(script);
    return () => { script.remove(); };
  }, [loginWithGoogle, nextPath, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErr("");
    try {
      const result = await login(email, password);
      if (result.totp_required && result.pending_token) {
        setPendingToken(result.pending_token);
        setTotpMode(true);
      } else {
        router.replace(nextPath);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const handleTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErr("");
    try {
      await loginWith2FA(pendingToken, totpCode);
      router.replace(nextPath);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Invalid code");
    } finally {
      setLoading(false);
    }
  };

  // All hooks are above. Render nothing while session is being verified to
  // avoid a form flash that immediately redirects on page load.
  if (authLoading) return <SessionCheck />;

  return (
    <div className="auth-page">
      {/* Left — form */}
      <div className="auth-left">
        <div className="auth-form-wrap">
          <Link href="/" className="auth-logo">
            <span className="auth-logo-icon">D</span>
            <span>Dox<span style={{ color: "#4f46e5" }}>PDF</span></span>
          </Link>

          {!totpMode ? (
            <>
              <h1 className="auth-title">Welcome back</h1>
              <p className="auth-sub">Sign in to your account to continue</p>

              {/* Google */}
              <div id="google-btn" className="auth-google-wrap" />

              <div className="auth-divider"><span>or continue with email</span></div>

              <form onSubmit={handleSubmit} className="auth-form">
                {err && <div className="auth-err">{err}</div>}

                <div className="auth-field">
                  <label>Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    autoComplete="email"
                  />
                </div>

                <div className="auth-field">
                  <label>
                    Password
                    <Link href="/forgot-password" className="auth-field-link">Forgot?</Link>
                  </label>
                  <div className="auth-pw-wrap">
                    <input
                      type={showPw ? "text" : "password"}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      autoComplete="current-password"
                    />
                    <button type="button" className="auth-pw-eye" aria-label={showPw ? "Hide password" : "Show password"} aria-pressed={showPw} onClick={() => setShowPw(v => !v)}>
                      {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <button type="submit" className="auth-submit" disabled={loading}>
                  {loading ? <><Loader2 size={16} className="auth-spin" /> Signing in…</> : "Sign in"}
                </button>
              </form>

              <p className="auth-switch">
                Don&apos;t have an account?{" "}
                <Link href="/signup">Create one free</Link>
              </p>
            </>
          ) : (
            <>
              <h1 className="auth-title">Two-factor auth</h1>
              <p className="auth-sub">Enter the 6-digit code from your authenticator app</p>

              <form onSubmit={handleTotp} className="auth-form" style={{ marginTop: 24 }}>
                {err && <div className="auth-err">{err}</div>}
                <div className="auth-field">
                  <label>Authentication code</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={totpCode}
                    onChange={e => setTotpCode(e.target.value)}
                    placeholder="000000"
                    required
                    autoFocus
                  />
                </div>
                <button type="submit" className="auth-submit" disabled={loading}>
                  {loading ? <><Loader2 size={16} className="auth-spin" /> Verifying…</> : "Verify code"}
                </button>
                <button type="button" className="auth-ghost" onClick={() => setTotpMode(false)}>
                  ← Back to login
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Right — showcase */}
      <div className="auth-right">
        <div className="auth-showcase">
          <div className="auth-showcase-logo">
            <span>D</span>
          </div>
          <h2>Your document workspace</h2>
          <p>38 PDF tools, OCR in 100+ languages, e-signatures, and local-first processing — all in one place.</p>
          <div className="auth-features">
            {[
              { icon: "🔒", text: "Zero upload — files processed in-browser" },
              { icon: "⚡", text: "Instant conversions with no size limits" },
              { icon: "✍️", text: "Legally binding e-signatures" },
              { icon: "🌍", text: "OCR support for 100+ languages" },
            ].map(f => (
              <div key={f.text} className="auth-feature-row">
                <span className="auth-feature-icon">{f.icon}</span>
                <span>{f.text}</span>
              </div>
            ))}
          </div>
          <div className="auth-stats">
            <div><strong>38</strong><span>PDF tools</span></div>
            <div><strong>100+</strong><span>Languages</span></div>
            <div><strong>0</strong><span>Upload required</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
