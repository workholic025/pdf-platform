import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Compress PDF - Reduce PDF File Size Online",
  description: "Compress PDF files and reduce their size while maintaining quality. Free online PDF compressor.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
