import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PDF Form Filler - Fill and Create PDF Forms Online",
  description: "Fill out PDF forms or create new fillable PDFs visually. Free browser-based PDF form editor.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
