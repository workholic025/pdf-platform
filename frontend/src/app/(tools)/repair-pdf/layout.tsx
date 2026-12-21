import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Repair PDF - Fix Corrupted PDF Files Online",
  description: "Repair and recover corrupted or damaged PDF files. Fix broken PDFs with our free online repair tool.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
