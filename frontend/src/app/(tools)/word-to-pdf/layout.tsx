import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "Word to PDF - Convert DOCX to PDF Online Free",
  description: "Convert Word documents to PDF format instantly. Preserve formatting with our free Word to PDF converter.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="word-to-pdf" hasHowItWorks />
    </>
  );
}
