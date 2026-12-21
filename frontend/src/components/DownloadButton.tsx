"use client";
import { downloadWithAuth } from "@/lib/api-client";

interface Props {
  url: string;
  filename: string;
  className?: string;
  children?: React.ReactNode;
}

export default function DownloadButton({ url, filename, className, children }: Props) {
  const handleClick = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    try {
      await downloadWithAuth(url, filename);
    } catch (err) {
      // fall back to plain navigation
      window.location.href = url;
    }
  };

  return (
    <a href={url} download={filename} className={className} onClick={handleClick}>
      {children}
    </a>
  );
}
