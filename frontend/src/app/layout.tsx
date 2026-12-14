import type { Metadata } from "next";
import { Syne, Sora, Bricolage_Grotesque, DM_Sans } from "next/font/google";
import { AuthProvider } from "@/contexts/AuthContext";
import "./globals.css";

// Existing fonts: still used by the dark app pages (merge, dashboard, etc.)
const syne = Syne({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-syne", display: "swap" });
const sora = Sora({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sora", display: "swap" });

// Memphis landing page fonts
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-bricolage", display: "swap" });
const dmSans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-dmsans", display: "swap" });

export const metadata: Metadata = {
  title: "DoxPDF. — Local-First Document Engine",
  description: "38 PDF tools, multi-language OCR, cryptographic signatures, and private local processing.",
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png" },
    ],
    shortcut: "/favicon.png",
    apple: "/favicon.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${syne.variable} ${sora.variable} ${bricolage.variable} ${dmSans.variable}`}>
      <body className="bg-[#0A0C0E] text-[#EDE7DC] font-sans antialiased selection:bg-[#EDE7DC] selection:text-[#0A0C0E]">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}