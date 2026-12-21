import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PDF to Word OCR - Convert Scanned PDF to Word",
  description: "Convert scanned PDF files to editable Word documents using OCR. Free scanned PDF to Word tool.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
