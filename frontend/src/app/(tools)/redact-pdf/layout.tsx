import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "Redact PDF - Remove Sensitive Text from PDF Online",
  description: "Permanently redact and remove sensitive information from PDF files. Free online PDF redaction tool.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="redact-pdf" hasHowItWorks />
    </>
  );
}
