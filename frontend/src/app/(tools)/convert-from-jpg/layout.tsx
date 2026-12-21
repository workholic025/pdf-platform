import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Convert from JPG — DoxPDF",
  description: "Convert JPEG images to PNG or WebP format. Free browser tool — no upload, no signup, instant conversion.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
