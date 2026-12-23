"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2, Check } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Suspense } from "react";


function SignupForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, loading: authLoading, signup, loginWithGoogle } = useAuth();

  const [name, setName] = useState(params.get("name") ?? "");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const pwOk = password.length >= 8;

  // Prefetch dashboard so post-signup navigation is instant
  useEffect(() => { router.prefetch("/dashboard"); }, [router]);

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
            router.replace("/dashboard");
          } catch (e) {
            setErr(e instanceof Error ? e.message : "Google sign-in failed");
          } finally {
            setLoading(false);
          }
        },
      });
      window.google?.accounts.id.renderButton(
        document.getElementById("google-btn-signup"),
        { theme: "outline", size: "large", text: "signup_with", width: "340" }
      );
    };
    document.head.appendChild(script);
    return () => { script.remove(); };
  }, [loginWithGoogle, router]);

  // Redirect if already logged in
  useEffect(() => {
    if (!authLoading && user) {
      router.replace("/dashboard");
    }
  }, [authLoading, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwOk) return;
    setLoading(true);
    setErr("");
    try {
      await signup(email, password, name || undefined);
      router.replace("/dashboard");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Sign-up failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      {/* Left — form */}
      <div className="auth-left">
        <div className="auth-form-wrap">
          <Link href="/" className="auth-logo">
            <span className="auth-logo-icon">D</span>
            <span>Dox<span style={{ color: "#4f46e5" }}>PDF</span></span>
          </Link>

          <h1 className="auth-title">Create your account</h1>
          <p className="auth-sub">Free forever — no credit card required</p>

          <div id="google-btn-signup" className="auth-google-wrap" />

          <div className="auth-divider"><span>or sign up with email</span></div>

          <form onSubmit={handleSubmit} className="auth-form">
            {err && <div className="auth-err">{err}</div>}

            <div className="auth-field">
              <label>Full name <span style={{ color: "#94a3b8", fontWeight: 400 }}>(optional)</span></label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Ada Lovelace"
                autoComplete="name"
              />
            </div>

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
              <label>Password</label>
              <div className="auth-pw-wrap">
                <input
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  required
                  autoComplete="new-password"
                />
                <button type="button" className="auth-pw-eye" aria-label={showPw ? "Hide password" : "Show password"} aria-pressed={showPw} onClick={() => setShowPw(v => !v)}>
                  {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              {password.length > 0 && (
                <div className={`auth-pw-hint ${pwOk ? "ok" : ""}`}>
                  <Check size={12} />
                  {pwOk ? "Looks good" : "At least 8 characters"}
                </div>
              )}
            </div>

            <button type="submit" className="auth-submit" disabled={loading || !pwOk}>
              {loading ? <><Loader2 size={16} className="auth-spin" /> Creating account…</> : "Create free account"}
            </button>
          </form>

          <p className="auth-switch">
            Already have an account? <Link href="/login">Sign in</Link>
          </p>

          <p className="auth-terms">
            By signing up you agree to our{" "}
            <Link href="/terms">Terms of Service</Link> and{" "}
            <Link href="/privacy">Privacy Policy</Link>.
          </p>
        </div>
      </div>

      {/* Right — showcase */}
      <div className="auth-right">
        <div className="auth-showcase">
          <div className="auth-showcase-logo"><span>D</span></div>
          <h2>Everything you need for PDFs</h2>
          <p>Join thousands of professionals who trust DoxPDF for their daily document workflows.</p>
          <div className="auth-features">
            {[
              { icon: "📄", text: "Merge, split, compress any PDF" },
              { icon: "🔄", text: "Convert to/from Word, Excel, PowerPoint" },
              { icon: "🔍", text: "OCR with 100+ language support" },
              { icon: "📝", text: "Draw, type or upload signatures" },
            ].map(f => (
              <div key={f.text} className="auth-feature-row">
                <span className="auth-feature-icon">{f.icon}</span>
                <span>{f.text}</span>
              </div>
            ))}
          </div>
          <div className="auth-testimonial">
            <p>&ldquo;DoxPDF replaced 3 other tools for our team. The in-browser processing is a game-changer for our compliance requirements.&rdquo;</p>
            <span>— Product team, Series B startup</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense>
      <SignupForm />
    </Suspense>
  );
}
