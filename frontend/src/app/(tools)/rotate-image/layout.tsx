import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";
export const metadata: Metadata = {
  title: "Rotate Image — DoxPDF",
  description: "Rotate images 90°, 180°, 270°, or flip horizontally and vertically. Free browser tool, no upload required.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="rotate-image" />
    </>
  );
}
