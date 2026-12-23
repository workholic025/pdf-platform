import type { Metadata } from "next";
import DashboardShell from "@/components/DashboardShell";

// Private, per-user area: default title + keep it out of search results.
export const metadata: Metadata = {
  title: "Dashboard — DoxPDF",
  robots: { index: false, follow: false },
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <DashboardShell>{children}</DashboardShell>;
}
