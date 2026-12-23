import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "Compare PDF - Compare Two PDF Files Online",
  description: "Compare two PDF documents side by side and highlight differences. Free online PDF comparison tool.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="compare-pdf" hasHowItWorks />
    </>
  );
}
