import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "Office to PDF - Convert Word, Excel, PowerPoint to PDF",
  description: "Convert any Microsoft Office document to PDF. Free online Office to PDF converter.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="office-to-pdf" hasHowItWorks />
    </>
  );
}
