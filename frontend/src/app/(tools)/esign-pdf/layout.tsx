import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "eSign PDF - Sign PDF Documents Online Free",
  description: "Sign PDF files electronically from any device. Add signatures, initials, and dates to PDFs for free.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="esign-pdf" hasHowItWorks />
    </>
  );
}
