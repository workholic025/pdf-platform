import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Remove Background — DoxPDF",
  description: "Remove image backgrounds automatically using edge-detection. Download a transparent PNG. Free and browser-based.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
