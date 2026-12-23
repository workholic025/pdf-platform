import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "Protect PDF - Password Protect PDF Files Online",
  description: "Add password protection to your PDF files. Secure sensitive PDF documents with encryption for free.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="protect-pdf" hasHowItWorks />
    </>
  );
}
