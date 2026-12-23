import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "Web to PDF - Convert Webpage to PDF Online",
  description: "Convert any webpage or URL to a PDF file. Save websites as PDFs with our free web to PDF converter.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="web-to-pdf" hasHowItWorks />
    </>
  );
}
