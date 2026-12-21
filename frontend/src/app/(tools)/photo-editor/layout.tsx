import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Photo Editor — DoxPDF",
  description: "Adjust brightness, contrast, saturation, blur, and more with live preview. Export high-quality JPEG or PNG.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
