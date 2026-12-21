import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Upscale Image — DoxPDF",
  description: "Enlarge images up to 4× their original size using high-quality interpolation. Free, browser-based, no upload required.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
