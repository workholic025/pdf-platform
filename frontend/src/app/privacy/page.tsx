import Link from "next/link";
import ToolNav from "@/components/ToolNav";
import Footer from "@/components/Footer";

export const metadata = { title: "Privacy Policy — DoxPDF", description: "How DoxPDF handles your data, privacy, and file security." };

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section style={{ marginBottom: 36 }}>
    <h2 style={{ fontSize: 18, fontWeight: 800, color: "var(--lum-ink)", marginBottom: 10, letterSpacing: "-0.02em" }}>{title}</h2>
    <div style={{ fontSize: 14, lineHeight: 1.75, color: "var(--lum-ink-secondary)" }}>{children}</div>
  </section>
);

export default function PrivacyPage() {
  return (
    <div className="lum-page" style={{ minHeight: "100vh" }}>
      <ToolNav />
      <main style={{ maxWidth: 760, margin: "0 auto", padding: "32px 20px 80px" }}>
        {/* Breadcrumb */}
        <div className="tool-breadcrumb">
          <Link href="/">DoxPDF</Link><span>›</span><span>Privacy Policy</span>
        </div>

        {/* Hero */}
        <div style={{
          background: "linear-gradient(135deg,rgba(79,70,229,0.07) 0%,rgba(124,58,237,0.05) 100%)",
          border: "1px solid rgba(79,70,229,0.12)",
          borderRadius: 24,
          padding: "32px 32px 28px",
          marginBottom: 32,
          animation: "lum-fade-up 0.65s 0.1s cubic-bezier(0.22,1,0.36,1) both",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }}>
            <div style={{ width: 48, height: 48, borderRadius: 14, background: "linear-gradient(135deg,#4f46e5,#7c3aed)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
            </div>
            <div>
              <h1 style={{ fontSize: 26, fontWeight: 900, color: "var(--lum-ink)", margin: 0, letterSpacing: "-0.03em" }}>Privacy Policy</h1>
              <p style={{ fontSize: 13, color: "var(--lum-ink-muted)", margin: "4px 0 0" }}>Last updated December 3, 2026 · Effective immediately</p>
            </div>
          </div>
          <p style={{ fontSize: 14, color: "var(--lum-ink-secondary)", lineHeight: 1.7, margin: 0 }}>
            DoxPDF is built on a simple promise: <strong style={{ color: "var(--lum-ink)" }}>your files are yours</strong>. We process documents locally in your browser whenever possible, and when server-side processing is required, your files are auto-deleted within 2 days (48 hours). We collect only what&apos;s necessary to run the service.
          </p>
        </div>

        {/* Content */}
        <div style={{ animation: "lum-fade-up 0.65s 0.2s cubic-bezier(0.22,1,0.36,1) both" }}>
          <Section title="1. Information We Collect">
            <p><strong>Files you upload:</strong> When a tool requires server-side processing (Compress, PDF to Word, OCR, etc.), your file is uploaded over HTTPS to our servers, processed, and auto-deleted within 2 days (48 hours). Files are never stored permanently.</p>
            <p style={{ marginTop: 10 }}><strong>Browser-only tools:</strong> For tools marked &quot;Browser-only · Zero upload&quot; (Merge, Split, Rotate, Watermark, etc.), your file never leaves your device. Processing happens entirely in a Web Worker in your browser.</p>
            <p style={{ marginTop: 10 }}><strong>Usage data:</strong> We collect anonymous analytics (page views, tool usage counts, error rates) to improve the product. This data contains no personally identifiable information and cannot be linked to you or your files.</p>
            <p style={{ marginTop: 10 }}><strong>Account data (optional):</strong> If you create an account, we store your email address, hashed password, and account preferences. Email is used only for authentication and product updates you opt into.</p>
          </Section>

          <Section title="2. How We Use Your Data">
            <ul style={{ paddingLeft: 20, margin: 0 }}>
              {["Process the PDF operations you request", "Auto-delete uploaded files within 2 days (48 hours) of processing", "Improve tool reliability through anonymous error tracking", "Send account-related emails (password reset, billing receipts)"].map(item => (
                <li key={item} style={{ marginBottom: 6 }}>{item}</li>
              ))}
            </ul>
            <p style={{ marginTop: 10 }}>We <strong>never</strong> sell your data, use your files for training AI models, or share your information with third parties for advertising.</p>
          </Section>

          <Section title="3. File Security">
            <p>All file transfers use TLS 1.3 encryption. Uploaded files are stored in isolated, ephemeral storage and are never accessible to other users. Access keys are scoped per-operation and expire with the file.</p>
            <p style={{ marginTop: 10 }}>Files are automatically and permanently deleted within 2 days (48 hours) of processing, with no backups or logs retained beyond that window. Our infrastructure is hosted in the EU/US with SOC 2 compliant providers.</p>
          </Section>

          <Section title="4. Cookies &amp; Tracking">
            <p>We use strictly necessary cookies for session management (if you&apos;re logged in) and anonymous analytics. We do not use third-party advertising cookies or cross-site trackers. You can disable cookies in your browser — all tools work without them.</p>
          </Section>

          <Section title="5. Your Rights">
            <p>Depending on your location, you may have rights to access, correct, or delete your personal data. To exercise any of these rights, email us at <strong>privacy@doxpdf.com</strong>. For file data: since files are auto-deleted within 2 days (48 hours), there is typically no file data remaining to request deletion of.</p>
          </Section>

          <Section title="6. Children">
            <p>DoxPDF is not directed to children under 13. We do not knowingly collect personal information from children. If you believe a child has provided us with personal information, please contact us and we will delete it promptly.</p>
          </Section>

          <Section title="7. Changes to This Policy">
            <p>We will update this policy as the product evolves. Material changes will be communicated via email (for account holders) and noted with a new &quot;Last updated&quot; date at the top of this page.</p>
          </Section>

          <Section title="8. Contact">
            <p>Questions or concerns? Email <strong>privacy@doxpdf.com</strong> or write to us at DoxPDF, 123 Privacy Lane, San Francisco CA 94105.</p>
          </Section>
        </div>

        <div style={{ display: "flex", gap: 12, marginTop: 8, flexWrap: "wrap" }}>
          <Link href="/terms" style={{ fontSize: 13, fontWeight: 600, color: "var(--lum-indigo)", textDecoration: "none" }}>→ Terms of Service</Link>
          <Link href="/security" style={{ fontSize: 13, fontWeight: 600, color: "var(--lum-indigo)", textDecoration: "none" }}>→ Security Overview</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
