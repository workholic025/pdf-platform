import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "Translate PDF - Translate PDF Documents Online",
  description: "Translate PDF documents into multiple languages while preserving formatting. Free AI-powered PDF translator.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="translate-pdf" hasHowItWorks />
    </>
  );
}
