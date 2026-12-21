import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PDF to Excel - Convert PDF Tables to Excel Online",
  description: "Convert PDF tables and data to Excel spreadsheets (XLSX). Free online PDF to Excel converter.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
