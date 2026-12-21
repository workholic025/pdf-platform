import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Add Page Numbers to PDF - Free Online Tool",
  description: "Add page numbers to PDF files in any position and style. Free online page number tool for PDFs.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
