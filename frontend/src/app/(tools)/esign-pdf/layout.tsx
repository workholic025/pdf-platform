import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "eSign PDF - Sign PDF Documents Online Free",
  description: "Sign PDF files electronically from any device. Add signatures, initials, and dates to PDFs for free.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
