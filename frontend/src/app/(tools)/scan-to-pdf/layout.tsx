import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Scan to PDF - Convert Scans and Photos to PDF Online",
  description: "Convert scanned images and photos into a clean PDF document. Free scan to PDF converter.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
