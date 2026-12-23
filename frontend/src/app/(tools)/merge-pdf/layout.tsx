import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "Merge PDF - Combine Multiple PDFs Online Free",
  description: "Merge multiple PDF files into one document instantly. Free, fast, and secure - no sign-up required.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="merge-pdf" hasHowItWorks />
    </>
  );
}
