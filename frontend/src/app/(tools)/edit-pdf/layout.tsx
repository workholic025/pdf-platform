import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "Edit PDF - Edit PDF Files Online Free",
  description: "Edit text, images, and content in PDF files directly in your browser. Free online PDF editor.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="edit-pdf" hasHowItWorks />
    </>
  );
}
