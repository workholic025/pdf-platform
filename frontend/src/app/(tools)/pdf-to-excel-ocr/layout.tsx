import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "PDF to Excel OCR - Extract Tables from Scanned PDF",
  description: "Use OCR to extract tables from scanned PDFs into Excel. Accurate scanned PDF to Excel converter.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="pdf-to-excel-ocr" hasHowItWorks />
    </>
  );
}
