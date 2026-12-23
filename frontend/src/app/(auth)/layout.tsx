import type { Metadata } from "next";

// Account pages: useful to users, useless (and thin) in search results.
export const metadata: Metadata = {
  title: "Sign in — DoxPDF",
  robots: { index: false, follow: true },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
