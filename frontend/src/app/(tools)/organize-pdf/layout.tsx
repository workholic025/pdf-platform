import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "Organize PDF - Reorder and Organize PDF Pages Online",
  description: "Rearrange, delete, and organize pages in a PDF document. Free online PDF organizer.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="organize-pdf" hasHowItWorks />
    </>
  );
}
