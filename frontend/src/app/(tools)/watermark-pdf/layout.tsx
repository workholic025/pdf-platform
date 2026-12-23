import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "Watermark PDF - Add Watermark to PDF Online",
  description: "Add text or image watermarks to PDF files. Protect your documents with a custom watermark for free.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="watermark-pdf" hasHowItWorks />
    </>
  );
}
