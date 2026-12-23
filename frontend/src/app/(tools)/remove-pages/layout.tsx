import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "Remove PDF Pages - Delete Pages from PDF Online",
  description: "Remove unwanted pages from a PDF file. Free online tool to delete PDF pages.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="remove-pages" hasHowItWorks />
    </>
  );
}
