import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";
export const metadata: Metadata = {
  title: "Watermark Image — DoxPDF",
  description: "Add custom text watermarks to images. Control opacity, font size, color, rotation, and position. Free browser tool.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="watermark-image" />
    </>
  );
}
