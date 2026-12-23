import { getAccessToken, setAccessToken } from "@/lib/auth-api";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1");
const BACKEND_ORIGIN = API_BASE.replace(/\/api\/v1\/?$/, "");

/** True when the JWT is missing/undecodable or expires within `skewSec` seconds. */
function tokenExpiresSoon(token: string, skewSec = 60): boolean {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return !payload.exp || payload.exp * 1000 - Date.now() < skewSec * 1000;
  } catch {
    return true;
  }
}

/** AuthContext caches the signed-in user in localStorage; absent means "guest". */
function hasSessionHint(): boolean {
  try { return typeof window !== "undefined" && !!localStorage.getItem("doxpdf_user"); } catch { return false; }
}

let refreshing: Promise<string | null> | null = null;

/**
 * A valid access token, or null for guests.
 * Access tokens are short-lived, so refresh through the HttpOnly cookie shortly before
 * expiry. Guests (no cached user) never call /auth/refresh, avoiding a 401 on every page.
 */
export async function getFreshToken(): Promise<string | null> {
  const current = getAccessToken();
  if (current && !tokenExpiresSoon(current)) return current;
  if (!hasSessionHint()) return null;
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh`, { method: "POST", credentials: "include" });
        if (!res.ok) return null;
        const data = await res.json();
        setAccessToken(data.access_token);
        return data.access_token as string;
      } catch {
        return null; // offline
      } finally {
        refreshing = null;
      }
    })();
  }
  return refreshing;
}

const getToken = getFreshToken;

async function post(endpoint: string, body: FormData) {
  const token = await getToken();

  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  // Abort after 10 min so a hung server can never leave the UI loading forever.
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10 * 60 * 1000);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/tasks/${endpoint}`, {
      method: "POST",
      headers,
      body,
      signal: ctrl.signal,
    });
  } catch (e) {
    throw new Error(
      e instanceof DOMException && e.name === "AbortError"
        ? "The server took too long to respond. Please try again with a smaller file."
        : "Could not reach the server — check your connection and try again.",
    );
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) throw new Error(await readError(res, "Operation failed"));
  return res.json();
}

/** Turn any backend error response (FastAPI JSON, rate-limit, proxy page) into a readable message. */
async function readError(res: Response, fallback: string): Promise<string> {
  const body = await res.json().catch(() => null);
  const detail = body?.detail ?? body?.error ?? body?.message;
  if (typeof detail === "string" && detail) return detail;
  if (Array.isArray(detail) && typeof detail[0]?.msg === "string") return detail[0].msg;
  if (res.status === 413) return "That file is too large.";
  if (res.status === 429) return "Too many requests — please wait a minute and try again.";
  if (res.status === 410) return "This file expired and was auto-deleted after 2 days.";
  return `${fallback} (${res.status})`;
}

export function getDownloadUrl(path: string): string {
  if (path.startsWith("http")) return path;
  // Never put the JWT in the URL (it would leak into logs/history). Links to owned files are
  // fetched with an Authorization header by DownloadButton / AuthedDownloadLinks instead.
  return `${BACKEND_ORIGIN}${path}`;
}

export async function downloadWithAuth(url: string, filename: string): Promise<void> {
  const token = await getFreshToken();
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(await readError(res, "Download failed"));
  const blob = await res.blob();
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
}

// ── OPTIMIZE ────────────────────────────────────────────────
export async function compressPdfRemote(
  file: File,
  quality: "high" | "recommended" | "extreme" = "recommended",
) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("quality", quality);
  return post("compress", fd);
}

export async function repairPdf(file: File) {
  const fd = new FormData(); fd.append("file", file);
  return post("repair", fd);
}

export async function ocrPdf(file: File, langs = "eng+hin+mar") {
  const fd = new FormData(); fd.append("file", file); fd.append("languages", langs);
  return post("ocr", fd);
}

export async function pdfToPdfa(file: File) {
  const fd = new FormData(); fd.append("file", file);
  return post("pdf-to-pdfa", fd);
}

// ── CONVERT TO PDF ───────────────────────────────────────────
export async function officeToPdf(file: File) {
  const fd = new FormData(); fd.append("file", file);
  return post("office-to-pdf", fd);
}

export async function wordToPdf(file: File) {
  const fd = new FormData(); fd.append("file", file);
  return post("word-to-pdf", fd);
}

export async function powerpointToPdf(file: File) {
  const fd = new FormData(); fd.append("file", file);
  return post("powerpoint-to-pdf", fd);
}

export async function excelToPdf(file: File) {
  const fd = new FormData(); fd.append("file", file);
  return post("excel-to-pdf", fd);
}

export async function webToPdf(
  url: string,
  opts: { viewportWidth?: number; viewportHeight?: number; pageFormat?: string; landscape?: boolean } = {},
) {
  const fd = new FormData();
  fd.append("url", url);
  if (opts.viewportWidth  != null) fd.append("viewport_width",  String(opts.viewportWidth));
  if (opts.viewportHeight != null) fd.append("viewport_height", String(opts.viewportHeight));
  if (opts.pageFormat     != null) fd.append("page_format",     opts.pageFormat);
  if (opts.landscape      != null) fd.append("landscape",       String(opts.landscape));
  return post("web-to-pdf", fd);
}

export async function webPreview(url: string, width = 1280, height = 800): Promise<string> {
  const token = getAccessToken();
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const params = new URLSearchParams({ url, width: String(width), height: String(height) });
  const res = await fetch(`${API_BASE}/tasks/web-preview?${params}`, { headers });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Preview failed (${res.status})`);
  }

  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function scanToPdf(file: File) {
  const fd = new FormData(); fd.append("file", file);
  return post("scan-to-pdf", fd);
}

// ── CONVERT FROM PDF ─────────────────────────────────────────
export async function pdfToWord(file: File) {
  const fd = new FormData(); fd.append("file", file);
  return post("pdf-to-word", fd);
}

export async function pdfToWordOcr(file: File) {
  const fd = new FormData(); fd.append("file", file);
  return post("pdf-to-word-ocr", fd);
}

export async function pdfToPowerpoint(file: File) {
  const fd = new FormData(); fd.append("file", file);
  return post("pdf-to-powerpoint", fd);
}

export async function pdfToExcel(file: File) {
  const fd = new FormData(); fd.append("file", file);
  return post("pdf-to-excel", fd);
}

export async function pdfToExcelOcr(file: File) {
  const fd = new FormData(); fd.append("file", file);
  return post("pdf-to-excel-ocr", fd);
}

export async function pdfToMarkdown(file: File) {
  const fd = new FormData(); fd.append("file", file);
  return post("pdf-to-markdown", fd);
}

// ── SECURITY & SIGN ──────────────────────────────────────────
export async function protectPdf(file: File, password: string) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("user_password", password);  // backend field name
  return post("protect", fd);
}

export async function unlockPdf(file: File, password: string) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("password", password);
  return post("unlock", fd);
}

export async function redactPdf(file: File, terms: string) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("terms", terms);
  return post("redact-text", fd);
}

export async function esignPdf(file: File, signatureImage: File, page = 1) {
  const fd = new FormData();
  fd.append("pdf_file", file);
  fd.append("sig_image", signatureImage);
  fd.append("page_index", String(page - 1));  // backend is 0-indexed
  return post("esign-simple", fd);
}

// ── EXTRACT & WORKFLOW ───────────────────────────────────────
export async function comparePdfs(file1: File, file2: File) {
  const fd = new FormData();
  fd.append("file1", file1);
  fd.append("file2", file2);
  return post("compare", fd);
}

export async function extractPdf(file: File) {
  const fd = new FormData(); fd.append("file", file);
  return post("pdf-extract", fd);
}

export async function translatePdf(file: File, source: string, target: string) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("from_lang", source);   // backend field name
  fd.append("to_lang", target);     // backend field name
  return post("translate", fd);
}