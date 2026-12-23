import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "PDF Extract - Extract Pages from PDF Online Free",
  description: "Extract specific pages or sections from a PDF file. Free online PDF page extractor.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="pdf-extract" hasHowItWorks />
    </>
  );
}
