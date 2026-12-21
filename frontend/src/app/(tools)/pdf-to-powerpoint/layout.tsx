import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PDF to PowerPoint - Convert PDF to PPTX Online",
  description: "Convert PDF presentations to editable PowerPoint (PPTX) files. Free PDF to PowerPoint converter.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
