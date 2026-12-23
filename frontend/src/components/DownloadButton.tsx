"use client";
import { useState } from "react";
import { downloadWithAuth } from "@/lib/api-client";

interface Props {
  url: string;
  filename: string;
  className?: string;
  children?: React.ReactNode;
}

export default function DownloadButton({ url, filename, className, children }: Props) {
  const [error, setError] = useState<string | null>(null);

  const handleClick = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setError(null);
    try {
      await downloadWithAuth(url, filename);
    } catch (err) {
      // Show the server's message (e.g. "This file expired and was auto-deleted after 2 days")
      // instead of navigating to a raw JSON error page.
      setError(err instanceof Error ? err.message : "Download failed. Please try again.");
    }
  };

  return (
    <>
      <a href={url} download={filename} className={className} onClick={handleClick}>
        {children}
      </a>
      {error && (
        <span role="alert" style={{ display: "block", marginTop: 6, fontSize: 12, color: "#dc2626" }}>
          {error}
        </span>
      )}
    </>
  );
}
