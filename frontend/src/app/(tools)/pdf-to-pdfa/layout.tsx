import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "PDF to PDF/A - Convert PDF to Archival Format Online",
  description: "Convert PDF files to PDF/A format for long-term archiving. Free online PDF to PDF/A converter.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="pdf-to-pdfa" hasHowItWorks />
    </>
  );
}
