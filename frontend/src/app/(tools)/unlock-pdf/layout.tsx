import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "Unlock PDF - Remove PDF Password Online Free",
  description: "Remove password protection from PDF files instantly. Unlock encrypted PDFs with our free online tool.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="unlock-pdf" hasHowItWorks />
    </>
  );
}
