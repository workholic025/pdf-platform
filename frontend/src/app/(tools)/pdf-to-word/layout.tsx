import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "PDF to Word - Convert PDF to DOCX Online",
  description: "Convert PDF files to editable Word documents (DOCX) in seconds. Free online PDF to Word converter.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="pdf-to-word" hasHowItWorks />
    </>
  );
}
