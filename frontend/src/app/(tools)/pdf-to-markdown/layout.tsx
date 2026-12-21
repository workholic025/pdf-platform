import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PDF to Markdown - Convert PDF to Markdown Online",
  description: "Convert PDF documents to Markdown format for developers and writers. Free PDF to Markdown converter.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
