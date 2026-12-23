import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "Excel to PDF - Convert Excel Spreadsheets to PDF Online",
  description: "Convert Excel files (XLSX, XLS) to PDF format. Free online Excel to PDF converter.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="excel-to-pdf" hasHowItWorks />
    </>
  );
}
