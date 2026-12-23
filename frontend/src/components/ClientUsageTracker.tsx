"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ACTIVE_TOOLS } from "@/config/tools";
import { IMAGE_TOOLS } from "@/config/image-tools";
import { useAuth } from "@/contexts/AuthContext";
import { dashApi } from "@/lib/auth-api";

/**
 * Browser-only tools never call the backend, so their runs would never reach
 * the dashboard. When a logged-in user downloads a file a client-side tool
 * just generated (a `blob:` link), report that run — slug only, no file data.
 * Mounted once in the (tools) layout; no per-page changes needed.
 */
const CLIENT_SLUGS = new Set<string>([
  ...ACTIVE_TOOLS.filter(t => t.engine === "client").map(t => t.slug),
  ...IMAGE_TOOLS.filter(t => t.engine === "client").map(t => t.slug),
]);

export default function ClientUsageTracker() {
  const pathname = usePathname();
  const { user } = useAuth();
  const slug = pathname.split("/")[1] ?? "";
  const userId = user?.id;

  useEffect(() => {
    if (!userId || !CLIENT_SLUGS.has(slug)) return;

    const seen = new Set<string>(); // each generated blob counts once
    let lastAt = 0;                 // multi-file downloads count as one run

    const report = (href: string) => {
      if (!href.startsWith("blob:") || seen.has(href)) return;
      seen.add(href);
      const now = Date.now();
      if (now - lastAt < 4000) return;
      lastAt = now;
      dashApi.logToolUse(slug).catch(() => { /* never disturb the tool */ });
    };

    // Normal clicks on <a download href="blob:…">
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[download]") as HTMLAnchorElement | null;
      if (a) report(a.href);
    };
    document.addEventListener("click", onClick, true);

    // Programmatic downloads (detached <a>.click(), e.g. "Download all")
    const origClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      if (this.hasAttribute("download")) report(this.href);
      return origClick.call(this);
    };

    return () => {
      document.removeEventListener("click", onClick, true);
      HTMLAnchorElement.prototype.click = origClick;
    };
  }, [userId, slug]);

  return null;
}
