import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "PDF to Excel - Convert PDF Tables to Excel Online",
  description: "Convert PDF tables and data to Excel spreadsheets (XLSX). Free online PDF to Excel converter.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="pdf-to-excel" hasHowItWorks />
    </>
  );
}
