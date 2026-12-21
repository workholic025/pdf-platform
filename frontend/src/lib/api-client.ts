import { getAccessToken } from "@/lib/auth-api";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1");
const BACKEND_ORIGIN = API_BASE.replace(/\/api\/v1\/?$/, "");

async function post(endpoint: string, body: FormData) {
  const token = getAccessToken();

  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}/tasks/${endpoint}`, {
    method: "POST",
    headers,
    body,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Operation failed (${res.status})`);
  }
  return res.json();
}

export function getDownloadUrl(path: string): string {
  if (path.startsWith("http")) return path;
  const base = `${BACKEND_ORIGIN}${path}`;
  const token = getAccessToken();
  return token ? `${base}?token=${encodeURIComponent(token)}` : base;
}

export async function downloadWithAuth(url: string, filename: string): Promise<void> {
  const token = getAccessToken();
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(url, { headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Download failed (${res.status})`);
  }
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