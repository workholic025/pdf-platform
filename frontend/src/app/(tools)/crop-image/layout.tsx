import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";
export const metadata: Metadata = {
  title: "Crop Image — DoxPDF",
  description: "Crop images with preset aspect ratios or free-form selection. Download the cropped result instantly. 100% browser-based.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="crop-image" />
    </>
  );
}
