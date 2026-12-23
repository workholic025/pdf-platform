import type { Metadata } from "next";
import ToolSeo from "@/components/ToolSeo";

export const metadata: Metadata = {
  title: "PDF Workflows - Automate PDF Processing Online",
  description: "Create automated PDF workflows to process multiple files at once. Advanced batch PDF automation.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeo slug="workflows" hasHowItWorks />
    </>
  );
}
