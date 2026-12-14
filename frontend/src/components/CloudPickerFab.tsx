"use client";

import { useState, useEffect, useRef } from "react";

// ── Type declarations ─────────────────────────────────────────────────────────

type DropboxFile = { link: string; name: string };
type GooglePickerData = { action: string; docs?: Array<{ id: string; name: string }> };

// ── Helpers ───────────────────────────────────────────────────────────────────

async function fetchFileFromUrl(url: string, name: string): Promise<File> {
  const res = await fetch(url);
  const blob = await res.blob();
  return new File([blob], name, { type: blob.type || "application/octet-stream" });
}

function triggerReactFileInput(file: File): boolean {
  const inputs = Array.from(
    document.querySelectorAll<HTMLInputElement>('input[type="file"]')
  );
  if (!inputs.length) return false;

  // Prefer a visible input inside a .lum-dropzone
  const target =
    inputs.find(el => el.closest(".lum-dropzone") && el.offsetParent !== null) ||
    inputs.find(el => el.offsetParent !== null) ||
    inputs[0];

  const dt = new DataTransfer();
  dt.items.add(file);

  try {
    Object.defineProperty(target, "files", {
      value: dt.files,
      configurable: true,
      writable: true,
    });
  } catch {
    /* ignore — some browsers restrict this */
  }

  target.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }));
  target.dispatchEvent(new Event("input",  { bubbles: true, cancelable: true }));
  return true;
}

function loadScript(src: string, onload: () => void) {
  if (document.querySelector(`script[src="${src}"]`)) { onload(); return; }
  const s = document.createElement("script");
  s.src = src;
  s.onload = onload;
  document.head.appendChild(s);
}

// ── Icons ────────────────────────────────────────────────────────────────────

function DropboxIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 128 128" fill="none" aria-hidden>
      <path d="M32 8L0 28l32 20 32-20L32 8z"   fill="#0061FF" />
      <path d="M96 8L64 28l32 20 32-20L96 8z"   fill="#0061FF" />
      <path d="M0 68l32 20 32-20-32-20L0 68z"   fill="#0061FF" />
      <path d="M64 68l32 20 32-20-32-20L64 68z" fill="#0061FF" />
      <path d="M32 92l32 20 32-20-32-20-32 20z" fill="#0061FF" />
    </svg>
  );
}

function DriveIcon() {
  return (
    <svg width="20" height="18" viewBox="0 0 87.3 78" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da"/>
      <path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0-1.2 4.5h27.5z" fill="#00ac47"/>
      <path d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.5l5.85 11.5z" fill="#ea4335"/>
      <path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" fill="#00832d"/>
      <path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc"/>
      <path d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00"/>
    </svg>
  );
}

function CloudUpIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <polyline points="16 16 12 12 8 16" />
      <line x1="12" y1="12" x2="12" y2="21" />
      <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
    </svg>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

type LoadState = null | "dropbox" | "drive";

export default function CloudPickerFab() {
  const [open,    setOpen]    = useState(false);
  const [loading, setLoading] = useState<LoadState>(null);
  const [toast,   setToast]   = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrapRef    = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Load Dropbox SDK if key is configured
    const dbxKey = process.env.NEXT_PUBLIC_DROPBOX_APP_KEY;
    if (dbxKey && !document.getElementById("dropboxjs")) {
      const s = document.createElement("script");
      s.id = "dropboxjs";
      s.src = "https://www.dropbox.com/static/api/2/dropins.js";
      s.setAttribute("data-app-key", dbxKey);
      document.head.appendChild(s);
    }

    // Close popover on outside click
    const handler = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const notify = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  };

  // ── Dropbox ────────────────────────────────────────────────────────────────

  const handleDropbox = () => {
    const dbxKey = process.env.NEXT_PUBLIC_DROPBOX_APP_KEY;
    const dbx = window.Dropbox;
    setOpen(false);

    if (!dbxKey || !dbx?.choose) {
      notify("Dropbox not configured — add NEXT_PUBLIC_DROPBOX_APP_KEY to .env.local");
      return;
    }

    setLoading("dropbox");
    dbx.choose({
      success: async (files: DropboxFile[]) => {
        try {
          const f = await fetchFileFromUrl(files[0].link, files[0].name);
          triggerReactFileInput(f);
          notify(`✓ ${files[0].name} imported from Dropbox`);
        } catch {
          notify("Could not download file from Dropbox — try local upload");
        } finally {
          setLoading(null);
        }
      },
      cancel: () => setLoading(null),
      linkType: "direct",
      multiselect: false,
      extensions: [
        ".pdf", ".docx", ".doc", ".pptx", ".ppt",
        ".xlsx", ".xls", ".jpg", ".jpeg", ".png",
        ".gif", ".bmp", ".tiff", ".webp",
      ],
    });
  };

  // ── Google Drive ───────────────────────────────────────────────────────────

  const handleDrive = () => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    const apiKey   = process.env.NEXT_PUBLIC_GOOGLE_API_KEY;
    setOpen(false);

    if (!clientId || !apiKey) {
      notify("Google Drive not configured — add NEXT_PUBLIC_GOOGLE_CLIENT_ID and NEXT_PUBLIC_GOOGLE_API_KEY to .env.local");
      return;
    }

    setLoading("drive");

    const openPicker = (accessToken: string) => {
      const gapi   = window.gapi;
      const google = window.google;
      if (!gapi || !google?.picker) return;

      gapi.load("picker", () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const pb = new google.picker.PickerBuilder() as any;
        const picker = pb
          .addView(google.picker.ViewId.DOCS)
          .setOAuthToken(accessToken)
          .setDeveloperKey(apiKey)
          .setCallback(async (data: GooglePickerData) => {
            if (data.action === google.picker.Action.PICKED && data.docs?.[0]) {
              const { id, name } = data.docs[0];
              try {
                const res = await fetch(
                  `https://www.googleapis.com/drive/v3/files/${id}?alt=media`,
                  { headers: { Authorization: `Bearer ${accessToken}` } }
                );
                const blob = await res.blob();
                const file = new File([blob], name, { type: blob.type });
                triggerReactFileInput(file);
                notify(`✓ ${name} imported from Google Drive`);
              } catch {
                notify("Could not download from Google Drive — try local upload");
              } finally {
                setLoading(null);
              }
            } else if (data.action === google.picker.Action.CANCEL) {
              setLoading(null);
            }
          })
          .build();
        picker.setVisible(true);
      });
    };

    const initAndPick = () => {
      const google = window.google;
      if (!google?.accounts?.oauth2) return;
      const tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: "https://www.googleapis.com/auth/drive.readonly",
        callback: (resp: { access_token?: string }) => {
          if (resp.access_token) openPicker(resp.access_token);
          else { notify("Google sign-in cancelled"); setLoading(null); }
        },
      });
      tokenClient.requestAccessToken();
    };

    loadScript("https://apis.google.com/js/api.js", () => {
      loadScript("https://accounts.google.com/gsi/client", initAndPick);
    });
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  const fabLabel =
    loading === "dropbox" ? "Importing from Dropbox…" :
    loading === "drive"   ? "Importing from Drive…"   :
    "Cloud import";

  return (
    <div className="lum-cloud-fab-wrap" ref={wrapRef}>
      {/* Toast */}
      {toast && (
        <div key={toast} className="lum-cloud-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {/* Popover */}
      {open && (
        <div className="lum-cloud-popover" role="dialog" aria-label="Cloud file picker">
          <div className="lum-cloud-popover-title">Import from cloud</div>

          <button className="lum-cloud-option" onClick={handleDropbox}>
            <div className="lum-cloud-icon"><DropboxIcon /></div>
            <div>
              <strong>Dropbox</strong>
              <span>Pick any file from your Dropbox</span>
            </div>
          </button>

          <button className="lum-cloud-option" onClick={handleDrive}>
            <div className="lum-cloud-icon"><DriveIcon /></div>
            <div>
              <strong>Google Drive</strong>
              <span>Pick any file from your Drive</span>
            </div>
          </button>
        </div>
      )}

      {/* FAB button */}
      <button
        className={`lum-cloud-fab${open ? " is-open" : ""}`}
        onClick={() => { if (!loading) setOpen(o => !o); }}
        disabled={!!loading}
        aria-label="Import file from cloud storage"
        aria-expanded={open}
      >
        {loading ? (
          <span
            className="tool-spinner"
            style={{
              borderColor: open ? "rgba(255,255,255,0.35)" : "rgba(79,70,229,0.25)",
              borderTopColor: open ? "white" : "var(--lum-indigo)",
              width: 15,
              height: 15,
            }}
          />
        ) : (
          <CloudUpIcon />
        )}
        <span>{fabLabel}</span>
      </button>
    </div>
  );
}
