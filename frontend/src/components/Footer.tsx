import Link from "next/link";

const TOOLS = [
  { href: "/merge-pdf",    label: "Merge PDF" },
  { href: "/compress-pdf", label: "Compress PDF" },
  { href: "/pdf-to-word",  label: "PDF to Word" },
  { href: "/word-to-pdf",  label: "Word to PDF" },
  { href: "/split-pdf",    label: "Split PDF" },
  { href: "/protect-pdf",  label: "Protect PDF" },
];

const CONVERT = [
  { href: "/pdf-to-excel",       label: "PDF to Excel" },
  { href: "/pdf-to-jpg",         label: "PDF to JPG" },
  { href: "/jpg-to-pdf",         label: "JPG to PDF" },
  { href: "/excel-to-pdf",       label: "Excel to PDF" },
  { href: "/powerpoint-to-pdf",  label: "PPT to PDF" },
  { href: "/web-to-pdf",         label: "Web to PDF" },
];

const COMPANY = [
  { href: "/",         label: "Home" },
  { href: "/privacy",  label: "Privacy Policy" },
  { href: "/terms",    label: "Terms of Service" },
  { href: "/security", label: "Security" },
];

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-grid">
          {/* Brand */}
          <div className="site-footer-brand">
            <Link href="/" className="site-footer-logo">
              Dox<span>PDF</span>
            </Link>
            <p className="site-footer-tagline">
              38 professional PDF tools, all free. No login required, no hidden
              limits — just fast, private document processing right in your browser.
            </p>
            <div className="site-footer-status">
              <span className="site-footer-status-dot" />
              All systems operational
            </div>
          </div>

          {/* Popular tools */}
          <div className="site-footer-col">
            <h4>Popular tools</h4>
            <ul>
              {TOOLS.map(t => (
                <li key={t.href}><Link href={t.href}>{t.label}</Link></li>
              ))}
            </ul>
          </div>

          {/* Convert */}
          <div className="site-footer-col">
            <h4>Convert</h4>
            <ul>
              {CONVERT.map(t => (
                <li key={t.href}><Link href={t.href}>{t.label}</Link></li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div className="site-footer-col">
            <h4>Company</h4>
            <ul>
              {COMPANY.map(t => (
                <li key={t.href}><Link href={t.href}>{t.label}</Link></li>
              ))}
            </ul>
          </div>
        </div>

        <div className="site-footer-bottom">
          <span className="site-footer-copy">
            © {year} DoxPDF · 38 PDF tools · Files auto-deleted within 2 days (48 hours)
          </span>
          <div className="site-footer-links">
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/security">Security</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
