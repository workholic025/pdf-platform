import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";
export const metadata: Metadata = {
  title: "HTML to Image — DoxPDF",
  description: "Convert HTML and CSS code to a PNG or JPEG image. Great for social cards, screenshots, and previews. 100% browser-based.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="html-to-image" hasHowItWorks />
    </>
  );
}
