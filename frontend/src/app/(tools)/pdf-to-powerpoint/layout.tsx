import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "PDF to PowerPoint - Convert PDF to PPTX Online",
  description: "Convert PDF presentations to editable PowerPoint (PPTX) files. Free PDF to PowerPoint converter.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="pdf-to-powerpoint" hasHowItWorks />
    </>
  );
}
