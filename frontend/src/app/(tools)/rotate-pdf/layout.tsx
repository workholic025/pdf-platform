import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Rotate PDF - Rotate PDF Pages Online Free",
  description: "Rotate PDF pages to portrait or landscape orientation. Fix upside-down pages with our free PDF rotator.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
