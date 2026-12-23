import type { Metadata } from "next";
import { AuthProvider } from "@/contexts/AuthContext";
import "./globals.css";

// NOTE: custom Google fonts were removed. --font-sans / --font-display were never defined,
// so every page already rendered with the system font stack; the 4 webfonts (~12 files) were
// downloaded for nothing. Re-add one font here AND define --font-sans if you want a brand font.

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://doxpdf.com").replace(/\/$/, "");
const DESCRIPTION = "Free online PDF and image tools: merge, split, compress, convert, OCR, sign and more. Most tools run privately in your browser; server files auto-delete after 2 days.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "DoxPDF — Free PDF & Image Tools, Private by Design",
  description: DESCRIPTION,
  applicationName: "DoxPDF",
  alternates: { canonical: "./" },
  openGraph: {
    type: "website",
    siteName: "DoxPDF",
    title: "DoxPDF — Free PDF & Image Tools",
    description: DESCRIPTION,
    url: "./",
  },
  twitter: { card: "summary_large_image", title: "DoxPDF — Free PDF & Image Tools", description: DESCRIPTION },
  robots: { index: true, follow: true },
  // Favicon comes from src/app/icon.svg; OG/Twitter images from opengraph-image.tsx / twitter-image.tsx.
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased selection:bg-indigo-100 selection:text-indigo-900">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}