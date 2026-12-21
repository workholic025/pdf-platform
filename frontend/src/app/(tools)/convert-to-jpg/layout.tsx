import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Convert to JPG — DoxPDF",
  description: "Convert PNG, WebP, GIF, BMP, and other image formats to JPEG with adjustable quality. Free and browser-based.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
