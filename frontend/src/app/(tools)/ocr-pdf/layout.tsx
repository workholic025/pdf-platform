import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "OCR PDF - Extract Text from Scanned PDF Online",
  description: "Use OCR to extract text from scanned PDFs and images. Accurate, fast, and free online OCR tool.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="ocr-pdf" hasHowItWorks />
    </>
  );
}
