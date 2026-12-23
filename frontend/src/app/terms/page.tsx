import Link from "next/link";
import ToolNav from "@/components/ToolNav";
import Footer from "@/components/Footer";

export const metadata = { title: "Terms of Service — DoxPDF", description: "Terms and conditions for using DoxPDF." };

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section style={{ marginBottom: 36 }}>
    <h2 style={{ fontSize: 18, fontWeight: 800, color: "var(--lum-ink)", marginBottom: 10, letterSpacing: "-0.02em" }}>{title}</h2>
    <div style={{ fontSize: 14, lineHeight: 1.75, color: "var(--lum-ink-secondary)" }}>{children}</div>
  </section>
);

export default function TermsPage() {
  return (
    <div className="lum-page" style={{ minHeight: "100vh" }}>
      <ToolNav />
      <main style={{ maxWidth: 760, margin: "0 auto", padding: "32px 20px 80px" }}>
        <div className="tool-breadcrumb">
          <Link href="/">DoxPDF</Link><span>›</span><span>Terms of Service</span>
        </div>

        <div style={{
          background: "linear-gradient(135deg,rgba(16,185,129,0.07) 0%,rgba(5,150,105,0.04) 100%)",
          border: "1px solid rgba(16,185,129,0.15)",
          borderRadius: 24,
          padding: "32px 32px 28px",
          marginBottom: 32,
          animation: "lum-fade-up 0.65s 0.1s cubic-bezier(0.22,1,0.36,1) both",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }}>
            <div style={{ width: 48, height: 48, borderRadius: 14, background: "linear-gradient(135deg,#10b981,#059669)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
            </div>
            <div>
              <h1 style={{ fontSize: 26, fontWeight: 900, color: "var(--lum-ink)", margin: 0, letterSpacing: "-0.03em" }}>Terms of Service</h1>
              <p style={{ fontSize: 13, color: "var(--lum-ink-muted)", margin: "4px 0 0" }}>Last updated December 3, 2026 · Effective immediately</p>
            </div>
          </div>
          <p style={{ fontSize: 14, color: "var(--lum-ink-secondary)", lineHeight: 1.7, margin: 0 }}>
            By using DoxPDF, you agree to these terms. Please read them carefully. If you don&apos;t agree, please do not use the service.
          </p>
        </div>

        <div style={{ animation: "lum-fade-up 0.65s 0.2s cubic-bezier(0.22,1,0.36,1) both" }}>
          <Section title="1. Acceptance of Terms">
            <p>By accessing or using DoxPDF (&quot;Service&quot;), you agree to be bound by these Terms of Service. These terms apply to all users, including free users, registered users, and API users. We reserve the right to update these terms at any time with notice.</p>
          </Section>

          <Section title="2. Description of Service">
            <p>DoxPDF provides 38 PDF processing tools including merging, splitting, compressing, converting, OCR, signing, and more. Many tools operate entirely in your browser with no data sent to our servers. Server-side tools process files securely with automatic deletion within 2 days (48 hours).</p>
          </Section>

          <Section title="3. Acceptable Use">
            <p>You agree to use DoxPDF only for lawful purposes. You must not:</p>
            <ul style={{ paddingLeft: 20, margin: "10px 0 0" }}>
              {[
                "Upload files that contain malware, viruses, or malicious code",
                "Use the service to process copyrighted material you don't have rights to",
                "Attempt to reverse-engineer, scrape, or abuse our APIs",
                "Use automated tools to process files at a rate that degrades service for others",
                "Upload files containing illegal content",
                "Circumvent any usage limits or security measures",
              ].map(item => <li key={item} style={{ marginBottom: 6 }}>{item}</li>)}
            </ul>
          </Section>

          <Section title="4. Free vs. Pro Plans">
            <p>Free users can process files up to 10 MB per operation with reasonable daily limits. Pro plan subscribers get higher file size limits, batch processing, priority queue access, and cloud storage integrations. Plan features and pricing are listed on our pricing page and may change with 30 days notice to existing subscribers.</p>
          </Section>

          <Section title="5. Intellectual Property">
            <p>DoxPDF and its original content, features, and functionality are owned by DoxPDF Inc. and protected by international copyright, trademark, and other intellectual property laws. You retain full ownership of all files you upload and process — we claim no rights to your content.</p>
          </Section>

          <Section title="6. Disclaimers &amp; Limitations">
            <p>DoxPDF is provided &quot;as is&quot; without warranties of any kind. We do not guarantee that the service will be error-free, uninterrupted, or that conversion results will always be perfect. PDF conversion accuracy depends on the complexity of the source document.</p>
            <p style={{ marginTop: 10 }}>To the maximum extent permitted by law, DoxPDF shall not be liable for any indirect, incidental, special, or consequential damages arising from your use of the service.</p>
          </Section>

          <Section title="7. Termination">
            <p>We may suspend or terminate your account if you violate these terms. Free accounts with no activity for 12 months may be automatically deleted. You may delete your account at any time from your dashboard settings.</p>
          </Section>

          <Section title="8. Governing Law">
            <p>These terms are governed by the laws of the State of California, without regard to conflict of law provisions. Any disputes must be resolved in the courts of San Francisco County, California.</p>
          </Section>

          <Section title="9. Contact">
            <p>Legal questions: <strong>legal@doxpdf.com</strong>. For support, use the help center.</p>
          </Section>
        </div>

        <div style={{ display: "flex", gap: 12, marginTop: 8, flexWrap: "wrap" }}>
          <Link href="/privacy" style={{ fontSize: 13, fontWeight: 600, color: "var(--lum-indigo)", textDecoration: "none" }}>→ Privacy Policy</Link>
          <Link href="/security" style={{ fontSize: 13, fontWeight: 600, color: "var(--lum-indigo)", textDecoration: "none" }}>→ Security Overview</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
