import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PDF Workflows - Automate PDF Processing Online",
  description: "Create automated PDF workflows to process multiple files at once. Advanced batch PDF automation.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
