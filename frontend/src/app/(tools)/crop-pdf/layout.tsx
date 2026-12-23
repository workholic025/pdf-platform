import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "Crop PDF - Crop PDF Pages Online Free",
  description: "Crop PDF pages to remove unwanted margins or areas. Free online PDF cropper tool.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="crop-pdf" hasHowItWorks />
    </>
  );
}
