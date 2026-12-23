"use client";

import { useEffect } from "react";
import { downloadWithAuth } from "@/lib/api-client";

const TASK_DOWNLOAD = /\/api\/v1\/tasks\/[0-9a-f-]{36}\/download(?:$|\?)/i;

/**
 * Plain <a href=".../tasks/<id>/download"> links can't send an Authorization header, and we no
 * longer put the JWT in the URL. This intercepts those clicks and downloads through fetch()
 * with the header instead, so owned files still download and errors (e.g. "expired") are
 * shown instead of a raw JSON page. Links already handled (DownloadButton) are skipped.
 */
export default function AuthedDownloadLinks() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || !TASK_DOWNLOAD.test(a.href)) return;
      e.preventDefault();
      const name = a.getAttribute("download") || "download";
      downloadWithAuth(a.href, name).catch((err) =>
        window.alert(err instanceof Error ? err.message : "Download failed. Please try again."),
      );
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
