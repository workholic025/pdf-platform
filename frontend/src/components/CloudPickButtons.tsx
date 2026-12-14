"use client";

import { useEffect, useRef } from "react";

interface Props {
  onFile: (file: File) => void;
  accept?: string[];
}

function DriveIcon() {
  return (
    <svg width="16" height="14" viewBox="0 0 87.3 78" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da"/>
      <path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0-1.2 4.5h27.5z" fill="#00ac47"/>
      <path d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.5l5.85 11.5z" fill="#ea4335"/>
      <path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" fill="#00832d"/>
      <path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc"/>
      <path d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00"/>
    </svg>
  );
}

function DropboxIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 128 128" fill="none" aria-hidden>
      <path d="M32 8L0 28l32 20 32-20L32 8z"   fill="#0061FF"/>
      <path d="M96 8L64 28l32 20 32-20L96 8z"   fill="#0061FF"/>
      <path d="M0 68l32 20 32-20-32-20L0 68z"   fill="#0061FF"/>
      <path d="M64 68l32 20 32-20-32-20L64 68z" fill="#0061FF"/>
      <path d="M32 92l32 20 32-20-32-20-32 20z" fill="#0061FF"/>
    </svg>
  );
}

const EXT_MIME: Record<string, string> = {
  ".pdf":  "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".doc":  "application/msword",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".xls":  "application/vnd.ms-excel",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".ppt":  "application/vnd.ms-powerpoint",
  ".jpg":  "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png":  "image/png",
  ".webp": "image/webp",
};

function inferMime(name: string, blobType: string): string {
  if (blobType && blobType !== "application/octet-stream") return blobType;
  const ext = name.slice(name.lastIndexOf(".")).toLowerCase();
  return EXT_MIME[ext] || blobType;
}

export default function CloudPickButtons({ onFile, accept = [".pdf"] }: Props) {
  const dbxLoaded = useRef(false);

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_DROPBOX_APP_KEY;
    if (!key || dbxLoaded.current) return;
    if (document.getElementById("dropboxjs")) { dbxLoaded.current = true; return; }
    const s = document.createElement("script");
    s.id = "dropboxjs";
    s.src = "https://www.dropbox.com/static/api/2/dropins.js";
    s.setAttribute("data-app-key", key);
    s.onload = () => { dbxLoaded.current = true; };
    document.head.appendChild(s);
  }, []);

  const handleDropbox = (e: React.MouseEvent) => {
    e.stopPropagation();
    const key = process.env.NEXT_PUBLIC_DROPBOX_APP_KEY;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const dbx = (window as any).Dropbox as { choose?: (o: unknown) => void } | undefined;
    if (!key || !dbx?.choose) {
      alert("Dropbox not configured.\nAdd NEXT_PUBLIC_DROPBOX_APP_KEY to frontend/.env.local");
      return;
    }
    dbx.choose({
      success: async (files: { link: string; name: string }[]) => {
        try {
          const res  = await fetch(files[0].link);
          const blob = await res.blob();
          const mime = inferMime(files[0].name, blob.type);
          onFile(new File([blob], files[0].name, { type: mime }));
        } catch {
          alert("Could not download the file from Dropbox. Please try local upload.");
        }
      },
      linkType: "direct",
      multiselect: false,
      extensions: accept,
    });
  };

  const handleDrive = (e: React.MouseEvent) => {
    e.stopPropagation();
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    const apiKey   = process.env.NEXT_PUBLIC_GOOGLE_API_KEY;
    if (!clientId || !apiKey) {
      alert("Google Drive not configured.\nAdd NEXT_PUBLIC_GOOGLE_CLIENT_ID and NEXT_PUBLIC_GOOGLE_API_KEY to frontend/.env.local");
      return;
    }

    const openPicker = (accessToken: string) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const gapi   = (window as any).gapi;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const google = (window as any).google;
      if (!gapi || !google?.picker) return;
      gapi.load("picker", () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const pb = new google.picker.PickerBuilder() as any;
        pb.addView(google.picker.ViewId.DOCS)
          .setOAuthToken(accessToken)
          .setDeveloperKey(apiKey)
          .setCallback(async (data: { action: string; docs?: Array<{ id: string; name: string }> }) => {
            if (data.action === google.picker.Action.PICKED && data.docs?.[0]) {
              try {
                const { id, name } = data.docs[0];
                const res  = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, {
                  headers: { Authorization: `Bearer ${accessToken}` },
                });
                const blob = await res.blob();
                const mime = inferMime(name, blob.type);
                onFile(new File([blob], name, { type: mime }));
              } catch {
                alert("Could not download from Google Drive. Please try local upload.");
              }
            }
          })
          .build()
          .setVisible(true);
      });
    };

    const loadScript = (src: string, cb: () => void) => {
      if (document.querySelector(`script[src="${src}"]`)) { cb(); return; }
      const s = document.createElement("script");
      s.src = src; s.onload = cb; document.head.appendChild(s);
    };

    loadScript("https://apis.google.com/js/api.js", () => {
      loadScript("https://accounts.google.com/gsi/client", () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const google = (window as any).google;
        if (!google?.accounts?.oauth2) return;
        const tc = google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: "https://www.googleapis.com/auth/drive.readonly",
          callback: (resp: { access_token?: string }) => {
            if (resp.access_token) openPicker(resp.access_token);
          },
        });
        tc.requestAccessToken();
      });
    });
  };

  return (
    <div className="lum-cloud-pick-row" onClick={e => e.stopPropagation()}>
      <button
        type="button"
        className="lum-cloud-pick-btn"
        onClick={handleDrive}
        title="Select from Google Drive"
        aria-label="Select from Google Drive"
      >
        <DriveIcon />
        <span className="lum-cloud-pick-label">Google Drive</span>
      </button>
      <button
        type="button"
        className="lum-cloud-pick-btn"
        onClick={handleDropbox}
        title="Select from Dropbox"
        aria-label="Select from Dropbox"
      >
        <DropboxIcon />
        <span className="lum-cloud-pick-label">Dropbox</span>
      </button>
    </div>
  );
}
