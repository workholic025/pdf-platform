"use client";
import { useState, useEffect } from "react";

interface PdfMeta {
  pageCount: number;
  thumbUrl: string | null;
  loading: boolean;
}

export function usePdfMeta(file: File | null, withThumb = false): PdfMeta {
  const [pageCount, setPageCount] = useState(0);
  const [thumbUrl,  setThumbUrl]  = useState<string | null>(null);
  const [loading,   setLoading]   = useState(false);

  useEffect(() => {
    if (!file) {
      setPageCount(0);
      setThumbUrl(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);

    // Page count via pdf-lib INSPECT worker
    file.arrayBuffer().then(buf => {
      if (cancelled) return;
      const w = new Worker(new URL("@/workers/pdf.worker.ts", import.meta.url));
      w.onmessage = e => {
        w.terminate();
        if (!cancelled && e.data?.status === "success") setPageCount(e.data.pageCount ?? 0);
        if (!cancelled && !withThumb) setLoading(false);
      };
      w.onerror = () => { w.terminate(); if (!cancelled) setLoading(false); };
      w.postMessage({ type: "INSPECT", file: buf });
    });

    if (withThumb) {
      let blobUrl: string | null = null;
      (async () => {
        try {
          const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist");
          GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
          const ab = await file.arrayBuffer();
          if (cancelled) return;
          const pdf = await getDocument({ data: ab }).promise;
          const page = await pdf.getPage(1);
          const nativeVp = page.getViewport({ scale: 1 });
          const scale = 60 / nativeVp.width;
          const vp = page.getViewport({ scale });
          const canvas = document.createElement("canvas");
          canvas.width  = Math.round(vp.width);
          canvas.height = Math.round(vp.height);
          const ctx = canvas.getContext("2d");
          if (!ctx) return;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await page.render({ canvas, viewport: vp } as any).promise;
          canvas.toBlob(blob => {
            if (!cancelled && blob) {
              blobUrl = URL.createObjectURL(blob);
              setThumbUrl(blobUrl);
            }
            if (!cancelled) setLoading(false);
          }, "image/jpeg", 0.75);
        } catch {
          if (!cancelled) setLoading(false);
        }
      })();
      return () => {
        cancelled = true;
        if (blobUrl) URL.revokeObjectURL(blobUrl);
      };
    }

    return () => { cancelled = true; };
  }, [file, withThumb]);

  return { pageCount, thumbUrl, loading };
}
