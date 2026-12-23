import { getToolSeo } from "@/config/tool-seo";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://doxpdf.com").replace(/\/$/, "");

/** JSON for a <script type="application/ld+json">: "<" is escaped so it can never close the tag. */
const ld = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");

/**
 * Server component rendered under every tool: a compact "How it works", a few FAQs, and
 * JSON-LD (SoftwareApplication + FAQPage + BreadcrumbList) so search engines can show rich results.
 * Pure HTML (native <details> for the FAQs) — no client JS.
 * `hasHowItWorks`: the page already has its own hand-written, tool-specific "How it works" block,
 * so only the FAQs + JSON-LD are added (no duplicate steps).
 */
export default function ToolSeo({ slug, hasHowItWorks = false }: { slug: string; hasHowItWorks?: boolean }) {
  const t = getToolSeo(slug);
  if (!t) return null;
  const url = `${SITE_URL}/${t.slug}`;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: t.name,
      url,
      description: t.description,
      applicationCategory: t.kind === "pdf" ? "BusinessApplication" : "MultimediaApplication",
      operatingSystem: "Any (web browser)",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      provider: { "@type": "Organization", name: "DoxPDF", url: SITE_URL },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: t.faqs.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "DoxPDF", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: t.name, item: url },
      ],
    },
  ];

  return (
    <section aria-label={`${t.name} FAQ`} style={{ maxWidth: 860, margin: "0 auto", padding: "8px 20px 64px" }}>
      {jsonLd.map((d, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(d) }} />
      ))}

      {!hasHowItWorks && (
        <>
      <h2 id="how-it-works" style={{ fontSize: 20, fontWeight: 800, color: "var(--lum-ink)", letterSpacing: "-0.02em", margin: "0 0 6px" }}>
            How to use {t.name}
          </h2>
          <p style={{ fontSize: 14, lineHeight: 1.7, color: "var(--lum-ink-secondary)", margin: "0 0 18px" }}>{t.description}</p>

          <ol style={{ listStyle: "none", padding: 0, margin: "0 0 36px", display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
            {t.steps.map((s, i) => (
              <li key={s.title} style={{ background: "var(--lum-surface, #fff)", border: "1px solid var(--lum-border, #e2e8f0)", borderRadius: 16, padding: "16px 18px" }}>
                <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 26, height: 26, borderRadius: 8, background: "linear-gradient(135deg,#4f46e5,#7c3aed)", color: "#fff", fontSize: 13, fontWeight: 800, marginBottom: 10 }}>
                  {i + 1}
                </span>
                <h3 style={{ fontSize: 14, fontWeight: 800, color: "var(--lum-ink)", margin: "0 0 4px" }}>{s.title}</h3>
                <p style={{ fontSize: 13, lineHeight: 1.6, color: "var(--lum-ink-secondary)", margin: 0 }}>{s.text}</p>
              </li>
            ))}
          </ol>
        </>
      )}

      <h2 style={{ fontSize: 20, fontWeight: 800, color: "var(--lum-ink)", letterSpacing: "-0.02em", margin: "0 0 12px" }}>
        {t.name}: frequently asked questions
      </h2>
      <div style={{ display: "grid", gap: 8 }}>
        {t.faqs.map((f) => (
          <details key={f.q} style={{ background: "var(--lum-surface, #fff)", border: "1px solid var(--lum-border, #e2e8f0)", borderRadius: 14, padding: "12px 16px" }}>
            <summary style={{ cursor: "pointer", fontSize: 14, fontWeight: 700, color: "var(--lum-ink)" }}>{f.q}</summary>
            <p style={{ fontSize: 13, lineHeight: 1.7, color: "var(--lum-ink-secondary)", margin: "8px 0 0" }}>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
