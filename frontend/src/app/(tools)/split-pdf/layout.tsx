import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Split PDF - Split Pages from PDF Online Free",
  description: "Split a PDF into individual pages or extract a range of pages. No upload limits, 100% free.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
