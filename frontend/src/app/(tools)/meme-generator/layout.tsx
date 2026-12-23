import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";
export const metadata: Metadata = {
  title: "Meme Generator — DoxPDF",
  description: "Create memes with custom top and bottom text in classic Impact font. Download as JPEG. Free, no signup needed.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="meme-generator" />
    </>
  );
}
