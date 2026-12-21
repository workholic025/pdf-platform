import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Compress Image — DoxPDF",
  description: "Reduce image file size with adjustable quality. Supports JPEG and WebP output. 100% free, processed in your browser.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
