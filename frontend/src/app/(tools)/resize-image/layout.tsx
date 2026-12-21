import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Resize Image — DoxPDF",
  description: "Resize images to exact pixel dimensions or by percentage. Lock aspect ratio. Browser-based, no upload required.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
