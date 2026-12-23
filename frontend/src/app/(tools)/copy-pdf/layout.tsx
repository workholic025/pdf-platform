import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "Copy PDF - Duplicate PDF Files Online Free",
  description: "Create copies of your PDF files instantly. Free online PDF copy and duplication tool.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="copy-pdf" hasHowItWorks />
    </>
  );
}
