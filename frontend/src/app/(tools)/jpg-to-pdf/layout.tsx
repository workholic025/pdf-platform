import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "JPG to PDF - Convert Images to PDF Online Free",
  description: "Convert JPG, PNG, and other images to a single PDF file. Free and easy image to PDF converter.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
