import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "Reorder PDF Pages - Change Page Order Online Free",
  description: "Drag and drop to reorder pages in your PDF. Free online PDF page reordering tool.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="reorder-pages" hasHowItWorks />
    </>
  );
}
