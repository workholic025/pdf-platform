import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Blur Face — DoxPDF",
  description: "Draw blur zones over faces or sensitive areas in images. Adjustable blur strength. 100% browser-based, fully private.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
