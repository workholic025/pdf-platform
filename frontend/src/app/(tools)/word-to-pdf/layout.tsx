import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Word to PDF - Convert DOCX to PDF Online Free",
  description: "Convert Word documents to PDF format instantly. Preserve formatting with our free Word to PDF converter.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
