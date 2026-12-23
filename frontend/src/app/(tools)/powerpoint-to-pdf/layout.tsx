import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "PowerPoint to PDF - Convert PPTX to PDF Online",
  description: "Convert PowerPoint presentations to PDF files. Free online PowerPoint to PDF converter.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="powerpoint-to-pdf" hasHowItWorks />
    </>
  );
}
