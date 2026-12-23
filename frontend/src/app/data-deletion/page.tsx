import Link from "next/link";
import ToolNav from "@/components/ToolNav";
import Footer from "@/components/Footer";

export const metadata = {
  title: "Data Deletion — DoxPDF",
  description: "How DoxPDF deletes your files and account data, and how to request deletion.",
};

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section style={{ marginBottom: 32 }}>
    <h2 style={{ fontSize: 18, fontWeight: 800, color: "var(--lum-ink)", marginBottom: 10, letterSpacing: "-0.02em" }}>{title}</h2>
    <div style={{ fontSize: 14, lineHeight: 1.75, color: "var(--lum-ink-secondary)" }}>{children}</div>
  </section>
);

export default function DataDeletionPage() {
  return (
    <div className="lum-page" style={{ minHeight: "100vh" }}>
      <ToolNav />
      <main style={{ maxWidth: 760, margin: "0 auto", padding: "32px 20px 80px" }}>
        <div className="tool-breadcrumb">
          <Link href="/">DoxPDF</Link><span>›</span><span>Data Deletion</span>
        </div>
        <h1 style={{ fontSize: 28, fontWeight: 900, color: "var(--lum-ink)", letterSpacing: "-0.03em", margin: "8px 0 24px" }}>Data Deletion</h1>

        <Section title="Your files">
          <p>Browser-only tools never upload your file, so there is nothing to delete. Files processed on our servers are <strong>automatically and permanently deleted within 2 days (48 hours)</strong> of processing. After that, download links return an &quot;expired&quot; message and the file cannot be recovered.</p>
        </Section>

        <Section title="Your account">
          <p>You can ask us to delete your account and all associated data (profile, usage history and activity log) at any time. Email <strong>privacy@doxpdf.com</strong> from the address on your account and we will confirm and complete the deletion.</p>
        </Section>

        <Section title="What we keep">
          <p>Once your account is deleted we keep nothing that identifies you, apart from records we are legally required to retain (for example billing records, if you ever paid).</p>
        </Section>

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <Link href="/privacy" style={{ fontSize: 13, fontWeight: 600, color: "var(--lum-indigo)", textDecoration: "none" }}>→ Privacy Policy</Link>
          <Link href="/security" style={{ fontSize: 13, fontWeight: 600, color: "var(--lum-indigo)", textDecoration: "none" }}>→ Security Overview</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
