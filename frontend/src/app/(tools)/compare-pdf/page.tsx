"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Upload, X, Download, AlertCircle, ArrowLeftRight,
  ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Search,
  PanelRightClose, PanelRightOpen, FileText,
} from "lucide-react";
import CloudPickButtons from "@/components/CloudPickButtons";

// ── Types ────────────────────────────────────────────────────────────────────

type Stage = "upload" | "comparing" | "viewer";
type DiffMode = "semantic" | "overlay";
type ChangeType = "added" | "removed" | "changed";
type FilterType = "all" | "added" | "removed" | "changed";

interface Rect { x: number; y: number; w: number; h: number }  // fractions 0–1

interface TextItem { str: string; x: number; y: number; w: number; h: number }

interface WordEntry { word: string; itemIdx: number }

interface PageChange {
  id: string; page: number; type: ChangeType;
  oldText: string; newText: string;
  oldBoxes: Rect[]; newBoxes: Rect[];
}

// ── Utilities ────────────────────────────────────────────────────────────────

const uid  = () => Math.random().toString(36).slice(2, 9);
const fmt  = (b: number) => b < 1_048_576 ? `${(b/1024).toFixed(0)} KB` : `${(b/1_048_576).toFixed(1)} MB`;
const base = (f: File) => f.name.replace(/\.[^/.]+$/, "");
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// ── Word-level diff (LCS, O(m×n), capped at 600 words) ───────────────────────

type DiffTok = { type: "equal"|"added"|"removed"; text: string };

function wordDiff(a: string, b: string): DiffTok[] {
  const wa = a.split(/\s+/).filter(Boolean);
  const wb = b.split(/\s+/).filter(Boolean);
  const M = Math.min(wa.length, 600), N = Math.min(wb.length, 600);
  if (M === 0 && N === 0) return [];

  const dp = Array.from({ length: M + 1 }, () => new Uint16Array(N + 1));
  for (let i = 1; i <= M; i++)
    for (let j = 1; j <= N; j++)
      dp[i][j] = wa[i-1] === wb[j-1] ? dp[i-1][j-1] + 1 : Math.max(dp[i-1][j], dp[i][j-1]);

  const out: DiffTok[] = [];
  let i = M, j = N;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && wa[i-1] === wb[j-1]) { out.unshift({ type:"equal", text:wa[i-1] }); i--; j--; }
    else if (j > 0 && (i === 0 || dp[i][j-1] >= dp[i-1][j])) { out.unshift({ type:"added",   text:wb[j-1] }); j--; }
    else { out.unshift({ type:"removed", text:wa[i-1] }); i--; }
  }
  // tail beyond cap
  for (let k = M; k < wa.length; k++) out.push({ type:"removed", text:wa[k] });
  for (let k = N; k < wb.length; k++) out.push({ type:"added",   text:wb[k] });
  return out;
}

// Group consecutive non-equal tokens into change blocks
interface TokenGroup { type: ChangeType; removed: string[]; added: string[]; aIdxs: number[]; bIdxs: number[] }
function groupTokens(tokens: DiffTok[]): TokenGroup[] {
  const groups: TokenGroup[] = [];
  let aIdx = 0, bIdx = 0, i = 0;
  while (i < tokens.length) {
    if (tokens[i].type === "equal") { aIdx++; bIdx++; i++; continue; }
    const removed: string[] = [], added: string[] = [];
    const aIdxs: number[] = [], bIdxs: number[] = [];
    while (i < tokens.length && tokens[i].type !== "equal") {
      if (tokens[i].type === "removed") { removed.push(tokens[i].text); aIdxs.push(aIdx++); }
      else { added.push(tokens[i].text); bIdxs.push(bIdx++); }
      i++;
    }
    const type: ChangeType = removed.length && added.length ? "changed" : removed.length ? "removed" : "added";
    groups.push({ type, removed, added, aIdxs, bIdxs });
  }
  return groups;
}

// ── Text extraction (pdfjs) ───────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function extractItems(pdfPage: any, pdfjs: any): Promise<{ items: TextItem[]; pw: number; ph: number }> {
  const vp = pdfPage.getViewport({ scale: 1 });
  const content = await pdfPage.getTextContent();
  const items: TextItem[] = [];
  for (const raw of content.items) {
    if (!("str" in raw) || !raw.str) continue;
    const tx = pdfjs.Util.transform(vp.transform, raw.transform);
    const x  = tx[4];
    const h  = Math.abs((raw.height ?? 10) * Math.abs(tx[3]));
    const w  = Math.abs((raw.width  ??  0) * Math.abs(tx[0]));
    const y  = vp.height - tx[5] - h;  // canvas y (top)
    items.push({ str: raw.str, x: Math.max(0, x), y: Math.max(0, y), w: Math.max(2, w), h: Math.max(4, h) });
  }
  return { items, pw: vp.width, ph: vp.height };
}

function buildWordMap(items: TextItem[]): WordEntry[] {
  const map: WordEntry[] = [];
  for (let i = 0; i < items.length; i++)
    for (const word of items[i].str.split(/\s+/).filter(Boolean))
      map.push({ word, itemIdx: i });
  return map;
}

function groupsToChanges(groups: TokenGroup[], mapA: WordEntry[], mapB: WordEntry[], itemsA: TextItem[], itemsB: TextItem[], pw: number, ph: number, page: number): PageChange[] {
  return groups.map(g => {
    const toRect = (item: TextItem): Rect => ({ x: item.x/pw, y: item.y/ph, w: item.w/pw, h: item.h/ph });
    const aSet = new Set(g.aIdxs.filter(k => k < mapA.length).map(k => mapA[k].itemIdx));
    const bSet = new Set(g.bIdxs.filter(k => k < mapB.length).map(k => mapB[k].itemIdx));
    return {
      id: uid(), page, type: g.type,
      oldText: g.removed.join(" "),
      newText: g.added.join(" "),
      oldBoxes: Array.from(aSet).map(i => toRect(itemsA[i])),
      newBoxes: Array.from(bSet).map(i => toRect(itemsB[i])),
    };
  });
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function ComparePdfPage() {
  const [fileA,       setFileA]       = useState<File|null>(null);
  const [fileB,       setFileB]       = useState<File|null>(null);
  const [overA,       setOverA]       = useState(false);
  const [overB,       setOverB]       = useState(false);
  const [stage,       setStage]       = useState<Stage>("upload");
  const [mode,        setMode]        = useState<DiffMode>("semantic");
  const [page,        setPage]        = useState(1);
  const [totalA,      setTotalA]      = useState(1);
  const [totalB,      setTotalB]      = useState(1);
  const [zoom,        setZoom]        = useState(1.0);
  const [changes,     setChanges]     = useState<PageChange[]>([]);
  const [selId,       setSelId]       = useState<string|null>(null);
  const [panelOpen,   setPanelOpen]   = useState(true);
  const [filter,      setFilter]      = useState<FilterType>("all");
  const [search,      setSearch]      = useState("");
  const [syncScroll,  setSyncScroll]  = useState(true);
  const [progMsg,     setProgMsg]     = useState("");
  const [splitPos,    setSplitPos]    = useState(50);  // left pane %
  const [overlayOp,   setOverlayOp]   = useState(0.6);
  const [err,         setErr]         = useState<string|null>(null);
  const [reporting,   setReporting]   = useState(false);

  const canvasARef   = useRef<HTMLCanvasElement>(null);
  const canvasBRef   = useRef<HTMLCanvasElement>(null);
  const overlayARef  = useRef<HTMLCanvasElement>(null);
  const overlayBRef  = useRef<HTMLCanvasElement>(null);
  const paneARef     = useRef<HTMLDivElement>(null);
  const paneBRef     = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const fileARef     = useRef<HTMLInputElement>(null);
  const fileBRef     = useRef<HTMLInputElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfARef      = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfBRef      = useRef<any>(null);
  const divDragging  = useRef(false);
  const renderingRef = useRef(false);  // prevent concurrent renders

  const totalPages = Math.max(totalA, totalB);

  // ── File setters ──────────────────────────────────────────────────────────

  const setFA = (f: File|null) => {
    if (!f || f.type !== "application/pdf") return;
    pdfARef.current = null; setFileA(f); setErr(null); setChanges([]); setStage("upload");
  };
  const setFB = (f: File|null) => {
    if (!f || f.type !== "application/pdf") return;
    pdfBRef.current = null; setFileB(f); setErr(null); setChanges([]); setStage("upload");
  };

  // ── Auto-compare once both files are ready ────────────────────────────────

  useEffect(() => {
    if (fileA && fileB && stage === "upload") runComparison();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileA, fileB]);

  // ── Core comparison ───────────────────────────────────────────────────────

  const runComparison = useCallback(async () => {
    if (!fileA || !fileB) return;
    setStage("comparing"); setErr(null); setChanges([]);

    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc =
        `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

      setProgMsg("Loading Document A…");
      if (!pdfARef.current)
        pdfARef.current = await pdfjs.getDocument({ data: await fileA.arrayBuffer() }).promise;

      setProgMsg("Loading Document B…");
      if (!pdfBRef.current)
        pdfBRef.current = await pdfjs.getDocument({ data: await fileB.arrayBuffer() }).promise;

      const nA = pdfARef.current.numPages as number;
      const nB = pdfBRef.current.numPages as number;
      setTotalA(nA); setTotalB(nB);

      const allChanges: PageChange[] = [];

      for (let pg = 1; pg <= Math.max(nA, nB); pg++) {
        setProgMsg(`Comparing page ${pg} / ${Math.max(nA, nB)}…`);

        const hasA = pg <= nA, hasB = pg <= nB;
        let itemsA: TextItem[] = [], itemsB: TextItem[] = [];
        let pw = 595, ph = 842;

        if (hasA) {
          const { items, pw: w, ph: h } = await extractItems(await pdfARef.current.getPage(pg), pdfjs);
          itemsA = items; pw = w; ph = h;
        }
        if (hasB) {
          const { items, pw: w, ph: h } = await extractItems(await pdfBRef.current.getPage(pg), pdfjs);
          itemsB = items;
          if (!hasA) { pw = w; ph = h; }
        }

        const mapA = buildWordMap(itemsA);
        const mapB = buildWordMap(itemsB);
        const textA = mapA.map(e => e.word).join(" ");
        const textB = mapB.map(e => e.word).join(" ");

        if (!hasA || !hasB) {
          // entire page is added or removed
          const type: ChangeType = hasB ? "added" : "removed";
          const items = hasB ? itemsB : itemsA;
          const text = items.map(i => i.str).join(" ");
          if (text.trim()) {
            allChanges.push({
              id: uid(), page: pg, type,
              oldText: type === "removed" ? text : "",
              newText: type === "added"   ? text : "",
              oldBoxes: type === "removed" ? items.map(i => ({ x:i.x/pw, y:i.y/ph, w:i.w/pw, h:i.h/ph })) : [],
              newBoxes: type === "added"   ? items.map(i => ({ x:i.x/pw, y:i.y/ph, w:i.w/pw, h:i.h/ph })) : [],
            });
          }
        } else if (textA !== textB) {
          const tokens = wordDiff(textA, textB);
          const groups = groupTokens(tokens);
          allChanges.push(...groupsToChanges(groups, mapA, mapB, itemsA, itemsB, pw, ph, pg));
        }
      }

      setChanges(allChanges);
      setPage(1);
      setStage("viewer");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Comparison failed");
      setStage("upload");
    }
  }, [fileA, fileB]);

  // ── Render both PDF pages ─────────────────────────────────────────────────

  const renderPage = useCallback(async () => {
    if (renderingRef.current) return;
    renderingRef.current = true;
    try {
      const pdfjs = await import("pdfjs-dist");

      const renderOne = async (
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        pdfDoc: any, canvasEl: HTMLCanvasElement, paneEl: HTMLDivElement | null, pg: number
      ) => {
        if (!pdfDoc || !canvasEl || pg < 1 || pg > pdfDoc.numPages) return;
        const pdfPage = await pdfDoc.getPage(pg);
        const baseVp = pdfPage.getViewport({ scale: 1 });
        const contW  = (paneEl?.clientWidth ?? 500) - 32;  // 2×16px padding
        const sc     = Math.max(0.4, (contW / baseVp.width)) * zoom;
        const vp     = pdfPage.getViewport({ scale: sc });
        canvasEl.width  = vp.width;
        canvasEl.height = vp.height;
        const ctx = canvasEl.getContext("2d");
        if (!ctx) return;
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, vp.width, vp.height);
        await pdfPage.render({ canvasContext: ctx, viewport: vp }).promise;
      };

      await Promise.all([
        renderOne(pdfARef.current, canvasARef.current!, paneARef.current, page),
        renderOne(pdfBRef.current, canvasBRef.current!, paneBRef.current, page),
      ]);
    } finally {
      renderingRef.current = false;
    }
  }, [page, zoom]);

  useEffect(() => {
    if (stage !== "viewer") return;
    renderPage().then(() => { if (mode === "overlay") computeOverlay(); });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, page, zoom, mode]);

  // ── Pixel-diff overlay ───────────────────────────────────────────────────

  const computeOverlay = useCallback(() => {
    const ca = canvasARef.current, cb = canvasBRef.current;
    const oa = overlayARef.current, ob = overlayBRef.current;
    if (!ca || !cb || !oa || !ob) return;

    const ctxA = ca.getContext("2d"), ctxB = cb.getContext("2d");
    if (!ctxA || !ctxB) return;

    const wA = ca.width, hA = ca.height;
    const wB = cb.width, hB = cb.height;
    if (wA === 0 || hA === 0 || wB === 0 || hB === 0) return;

    const imgA = ctxA.getImageData(0, 0, wA, hA);
    const imgB = ctxB.getImageData(0, 0, wB, hB);

    oa.width = wA; oa.height = hA;
    ob.width = wB; ob.height = hB;
    const ovA = oa.getContext("2d")!.createImageData(wA, hA);
    const ovB = ob.getContext("2d")!.createImageData(wB, hB);

    const minW = Math.min(wA, wB), minH = Math.min(hA, hB);

    for (let y = 0; y < minH; y++) {
      for (let x = 0; x < minW; x++) {
        const iA = (y * wA + x) * 4;
        const iB = (y * wB + x) * 4;
        const diff = Math.abs(imgA.data[iA] - imgB.data[iB])
                   + Math.abs(imgA.data[iA+1] - imgB.data[iB+1])
                   + Math.abs(imgA.data[iA+2] - imgB.data[iB+2]);
        if (diff > 20) {
          // A-only → red overlay
          ovA.data[iA]=220; ovA.data[iA+1]=40; ovA.data[iA+2]=40; ovA.data[iA+3]=180;
          // B-only → green overlay
          ovB.data[iB]=30;  ovB.data[iB+1]=180; ovB.data[iB+2]=70; ovB.data[iB+3]=180;
        }
      }
    }
    oa.getContext("2d")!.putImageData(ovA, 0, 0);
    ob.getContext("2d")!.putImageData(ovB, 0, 0);
  }, []);

  // ── Scroll sync ──────────────────────────────────────────────────────────

  useEffect(() => {
    if (stage !== "viewer") return;
    const pA = paneARef.current, pB = paneBRef.current;
    if (!pA || !pB) return;
    let syncing = false;
    const syncA = () => { if (!syncScroll || syncing) return; syncing=true; pB.scrollTop=pA.scrollTop; pB.scrollLeft=pA.scrollLeft; syncing=false; };
    const syncB = () => { if (!syncScroll || syncing) return; syncing=true; pA.scrollTop=pB.scrollTop; pA.scrollLeft=pB.scrollLeft; syncing=false; };
    pA.addEventListener("scroll", syncA, { passive:true });
    pB.addEventListener("scroll", syncB, { passive:true });
    return () => { pA.removeEventListener("scroll", syncA); pB.removeEventListener("scroll", syncB); };
  }, [stage, syncScroll]);

  // ── Divider drag ─────────────────────────────────────────────────────────

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!divDragging.current || !workspaceRef.current) return;
      const r = workspaceRef.current.getBoundingClientRect();
      setSplitPos(clamp(((e.clientX - r.left) / r.width) * 100, 15, 85));
    };
    const onUp = () => { divDragging.current = false; };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
  }, []);

  // ── Navigate to change ───────────────────────────────────────────────────

  const jumpTo = (ch: PageChange) => {
    setSelId(ch.id);
    if (ch.page !== page) setPage(ch.page);
    // Scroll the right panel card into view is handled by DOM focus — simple approach
  };

  // ── Swap files ───────────────────────────────────────────────────────────

  const swapFiles = () => {
    const tmpFile = fileA; const tmpPdf = pdfARef.current;
    setFileA(fileB); pdfARef.current = pdfBRef.current;
    setFileB(tmpFile); pdfBRef.current = tmpPdf;
    setChanges([]); setPage(1); setStage("upload"); setErr(null);
  };

  // ── Download report (pdf-lib, browser-side) ───────────────────────────────

  const downloadReport = async () => {
    setReporting(true);
    setErr(null);
    try {
      const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");

      const doc  = await PDFDocument.create();
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);

      const W = 595, H = 842, ML = 50, MB = 60;
      let pg   = doc.addPage([W, H]);
      let cy   = H - 50;  // current y

      // Advance y; add a new page if we'd go off the bottom
      const step = (by: number) => {
        cy -= by;
        if (cy < MB) { pg = doc.addPage([W, H]); cy = H - 50; }
      };

      // Draw one ASCII-safe text line at current y, then step down
      const writeLine = (
        text: string, size: number, isBold = false,
        cr = 0.1, cg = 0.1, cb = 0.15, x = ML,
      ) => {
        // Strip non-printable ASCII (Devanagari etc → ?)
        const safe = text.replace(/[^\x20-\x7E]/g, "?").trim();
        if (!safe) { step(size * 1.5); return; }
        // Truncate to page width
        const f = isBold ? bold : font;
        const maxW = W - x - ML;
        let t = safe;
        while (t.length > 1 && f.widthOfTextAtSize(t, size) > maxW) t = t.slice(0, -1);
        pg.drawText(t, { x, y: cy, size, font: f, color: rgb(cr, cg, cb) });
        step(size * 1.6);
      };

      // ── Header ──────────────────────────────────────────────────────────────
      writeLine("PDF Comparison Report", 18, true, 0.05, 0.09, 0.26);
      writeLine("Generated by DoxPDF  ·  " + new Date().toLocaleDateString(), 9, false, 0.5, 0.5, 0.6);
      step(6);
      writeLine("Document A: " + (fileA?.name ?? ""), 10, false, 0.2, 0.2, 0.3);
      writeLine("Document B: " + (fileB?.name ?? ""), 10, false, 0.2, 0.2, 0.3);
      step(8);

      const nA = changes.filter(c => c.type === "added").length;
      const nR = changes.filter(c => c.type === "removed").length;
      const nC = changes.filter(c => c.type === "changed").length;
      writeLine(
        `Total: ${changes.length} change${changes.length !== 1 ? "s" : ""}   |   Added: ${nA}   Removed: ${nR}   Edited: ${nC}`,
        10, true, 0.2, 0.3, 0.6,
      );
      step(14);

      if (changes.length === 0) {
        writeLine("No differences found — documents are identical.", 11, false, 0.1, 0.5, 0.2);
      }

      // ── Change log grouped by page ───────────────────────────────────────────
      const byPage = new Map<number, PageChange[]>();
      for (const ch of changes) {
        if (!byPage.has(ch.page)) byPage.set(ch.page, []);
        byPage.get(ch.page)!.push(ch);
      }

      for (const [pgNum, chs] of Array.from(byPage.entries()).sort(([a],[b]) => a - b)) {
        step(4);
        writeLine(`PAGE ${pgNum}`, 11, true, 0.3, 0.33, 0.45);
        for (const ch of chs) {
          const [cr,cg,cb2] = ch.type==="added" ? [0.09,0.5,0.2] : ch.type==="removed" ? [0.75,0.1,0.1] : [0.1,0.3,0.75];
          writeLine(ch.type.toUpperCase(), 9, true, cr, cg, cb2, ML + 10);
          if (ch.oldText) writeLine("- " + ch.oldText.slice(0, 100), 8, false, 0.6, 0.1, 0.1, ML + 18);
          if (ch.newText) writeLine("+ " + ch.newText.slice(0, 100), 8, false, 0.1, 0.5, 0.2, ML + 18);
          step(3);
        }
      }

      // ── Save & trigger download ──────────────────────────────────────────────
      const pdfBytes = await doc.save();
      // Slice into a plain ArrayBuffer so Blob constructor accepts it
      const buf  = pdfBytes.buffer.slice(pdfBytes.byteOffset, pdfBytes.byteOffset + pdfBytes.byteLength);
      const blob = new Blob([buf as ArrayBuffer], { type: "application/pdf" });
      const dlUrl = URL.createObjectURL(blob);

      const nameA = base(fileA ?? new File([], "docA"));
      const nameB = base(fileB ?? new File([], "docB"));

      const anchor = document.createElement("a");
      anchor.style.cssText = "position:fixed;top:-200px;left:-200px;opacity:0;";
      anchor.href = dlUrl;
      anchor.setAttribute("download", `${nameA}_vs_${nameB}_report.pdf`);
      document.body.appendChild(anchor);
      anchor.click();

      // Clean up after browser has started the download
      setTimeout(() => {
        try { document.body.removeChild(anchor); } catch { /* already removed */ }
        URL.revokeObjectURL(dlUrl);
      }, 10_000);

    } catch (e) {
      console.error("Report generation failed:", e);
      setErr(e instanceof Error ? `Report failed: ${e.message}` : "Report generation failed");
    } finally {
      setReporting(false);
    }
  };

  // ── Derived / filtered data ───────────────────────────────────────────────

  const filtered = changes.filter(ch => {
    if (filter !== "all" && ch.type !== filter) return false;
    if (search) {
      const q = search.toLowerCase();
      return ch.oldText.toLowerCase().includes(q) || ch.newText.toLowerCase().includes(q);
    }
    return true;
  });

  // Group by page
  const byPage = new Map<number, PageChange[]>();
  for (const ch of filtered) {
    if (!byPage.has(ch.page)) byPage.set(ch.page, []);
    byPage.get(ch.page)!.push(ch);
  }
  const groupedPages = Array.from(byPage.entries()).sort(([a],[b])=>a-b);

  // Page changes visible now (for overlay rendering)
  const pageChanges = changes.filter(ch => ch.page === page);

  // Count
  const countA = changes.filter(c=>c.type==="added").length;
  const countR = changes.filter(c=>c.type==="removed").length;
  const countC = changes.filter(c=>c.type==="changed").length;

  // ── Helpers ───────────────────────────────────────────────────────────────

  const reset = () => {
    setFileA(null); setFileB(null); pdfARef.current = null; pdfBRef.current = null;
    setStage("upload"); setChanges([]); setPage(1); setZoom(1); setErr(null); setSelId(null);
  };

  const glassTb = { background:"rgba(255,255,255,0.88)", backdropFilter:"blur(18px)", borderBottom:"1px solid rgba(0,0,0,0.07)", boxShadow:"0 2px 12px rgba(0,0,0,0.06)" };

  const tbBtn = (active: boolean, accent = "#2563eb") => ({
    display:"flex" as const, alignItems:"center" as const, gap:5,
    padding:"6px 11px", borderRadius:7, fontSize:12, fontWeight:700, cursor:"pointer",
    border:`1.5px solid ${active ? accent : "rgba(0,0,0,0.09)"}`,
    background: active ? `${accent}16` : "transparent",
    color: active ? accent : "#475569",
  });

  // ── JSX ───────────────────────────────────────────────────────────────────

  // ── UPLOAD STATE ──────────────────────────────────────────────────────────
  if (stage === "upload" || stage === "comparing") return (
    <main className="tool-page" style={{ maxWidth:"none" }}>
      <div className="tool-breadcrumb">
        <Link href="/">DoxPDF</Link><span>›</span><span>Compare PDF</span>
      </div>

      <div className="tool-shell" style={{ maxWidth:960, margin:"0 auto" }}>
        <div className="tool-accent-bar" style={{ background:"linear-gradient(90deg,#0ea5e9,#2563eb)" }} />
        <div className="tool-header">
          <div className="tool-icon" style={{ background:"linear-gradient(135deg,#0ea5e9,#2563eb)" }}>
            <ArrowLeftRight size={26} color="#fff" strokeWidth={2.2}/>
          </div>
          <div className="tool-info">
            <h1>Compare PDF</h1>
            <span className="tool-badge" style={{ background:"rgba(14,165,233,0.1)", color:"#0ea5e9" }}>
              <span style={{ width:7,height:7,borderRadius:"50%",background:"#0ea5e9",flexShrink:0 }}/>
              Side-by-side · Word-level diff · 100% free
            </span>
            <p className="tool-desc">Upload two PDFs to instantly see additions, deletions and edits — word-by-word, page-by-page, all in-browser.</p>
          </div>
        </div>

        <div className="tool-body">
          {stage === "comparing" ? (
            <div style={{ padding:"32px 0", textAlign:"center" }}>
              <div className="tool-progress">
                <div className="tool-progress-label"><span>{progMsg}</span></div>
                <div className="tool-progress-track"><div className="tool-progress-fill indeterminate"/></div>
              </div>
            </div>
          ) : (
            /* Dual dropzone */
            <div style={{ display:"grid", gridTemplateColumns:"1fr auto 1fr", gap:12, alignItems:"stretch" }}>
              {/* Card A */}
              {(["A","B"] as const).map(side => {
                const file = side==="A" ? fileA : fileB;
                const over = side==="A" ? overA : overB;
                const setF = side==="A" ? setFA : setFB;
                const setO = side==="A" ? setOverA : setOverB;
                const fRef = side==="A" ? fileARef : fileBRef;
                const label = side==="A" ? "Document A — Original" : "Document B — Modified";
                const accent = side==="A" ? "#dc2626" : "#16a34a";
                return (
                  <div key={side}>
                    <div style={{ fontSize:12, fontWeight:800, color: accent, letterSpacing:"0.05em", textTransform:"uppercase", marginBottom:8 }}>{label}</div>
                    {file ? (
                      <div className="tool-file-row" style={{ marginBottom:0 }}>
                        <span className="tool-file-badge" style={{ background: side==="A"?"rgba(220,38,38,0.1)":"rgba(22,163,74,0.1)", color: accent }}>PDF</span>
                        <span className="tool-file-name">{file.name}</span>
                        <span className="tool-file-meta">{fmt(file.size)}</span>
                        <button className="tool-file-rm" onClick={() => { setF(null); if(side==="A") pdfARef.current=null; else pdfBRef.current=null; }}><X size={13}/></button>
                      </div>
                    ) : (
                      <div
                        role="button" tabIndex={0}
                        className={`lum-dropzone ${over?"is-over":""}`}
                        style={{ padding:"32px 20px", textAlign:"center", minHeight:180, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:10 }}
                        onClick={() => fRef.current?.click()}
                        onKeyDown={e => e.key==="Enter" && fRef.current?.click()}
                        onDragOver={e => { e.preventDefault(); setO(true); }}
                        onDragLeave={() => setO(false)}
                        onDrop={e => { e.preventDefault(); setO(false); setF(e.dataTransfer.files[0]??null); }}>
                        <div style={{ width:48,height:48,borderRadius:14,background:over?"#e0f2fe":"#f8fafc",border:`1.5px solid ${over?"#0ea5e9":"#e2e8f0"}`,display:"flex",alignItems:"center",justifyContent:"center" }}>
                          <Upload size={20} color={over?"#0ea5e9":"#64748b"} strokeWidth={2}/>
                        </div>
                        <p style={{ fontSize:13,fontWeight:600,color:"#334155",margin:0 }}>{over?"Drop PDF now!":"Drop PDF here or click"}</p>
                        <div onClick={e => e.stopPropagation()} style={{ display:"flex", gap:6, flexWrap:"wrap", justifyContent:"center" }}>
                          <button className="lum-btn-primary" style={{ padding:"6px 14px",fontSize:12 }} onClick={e => { e.stopPropagation(); fRef.current?.click(); }}>Browse</button>
                          <CloudPickButtons onFile={setF}/>
                        </div>
                        <input ref={fRef} type="file" accept="application/pdf" className="hidden"
                          onChange={e => setF(e.target.files?.[0]??null)} onClick={e => e.stopPropagation()}/>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Center VS badge */}
              <div style={{ display:"flex", alignItems:"center", justifyContent:"center" }}>
                <div style={{ width:36,height:36,borderRadius:"50%",background:"linear-gradient(135deg,#f1f5f9,#e2e8f0)",border:"1.5px solid #cbd5e1",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:800,color:"#64748b" }}>VS</div>
              </div>
            </div>
          )}

          {err && <div className="tool-err"><AlertCircle size={16}/>{err}</div>}

          {!fileA && !fileB && (
            <p style={{ textAlign:"center",color:"#94a3b8",fontSize:12,margin:0 }}>
              Select both PDFs above — comparison starts automatically
            </p>
          )}
          {(fileA || fileB) && !fileA !== !fileB && stage==="upload" && (
            <p style={{ textAlign:"center",color:"#64748b",fontSize:12,margin:0 }}>
              Now select the {fileA?"second (B)":"first (A)"} PDF to begin
            </p>
          )}
          <p className="tool-priv" style={{ marginTop:12 }}>🔒 Processed in-browser. Files never leave your device.</p>
        </div>
      </div>

      <div className="tool-how">
        <h2 className="tool-how-title">How it works</h2>
        <div className="tool-steps">
          {[
            { n:"1", c:"#0ea5e9", t:"Upload both PDFs",  d:"Drop Document A (original) and Document B (modified). No server upload needed." },
            { n:"2", c:"#2563eb", t:"Instant analysis",   d:"Word-level diff across every page — additions in green, deletions in red." },
            { n:"3", c:"#7c3aed", t:"Review & Export",    d:"Scroll through the visual side-by-side viewer, click changes to jump, download the PDF report." },
          ].map(s => (
            <div className="tool-step" key={s.n}><div className="tool-step-n" style={{ background:s.c }}>{s.n}</div><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </main>
  );

  // ── VIEWER STATE ──────────────────────────────────────────────────────────
  return (
    <div style={{ display:"flex", flexDirection:"column", height:"100vh", overflow:"hidden", background:"#f1f5f9" }}>

      {/* ── Top toolbar ── */}
      <div style={{ ...glassTb, padding:"8px 16px", display:"flex", alignItems:"center", gap:8, flexShrink:0, zIndex:50 }}>
        {/* Back + title */}
        <Link href="/" style={{ display:"flex",alignItems:"center",gap:6,textDecoration:"none",color:"#334155",fontSize:12,fontWeight:700,marginRight:4 }}>
          <ChevronLeft size={15}/> DoxPDF
        </Link>
        <div style={{ width:1,height:16,background:"rgba(0,0,0,0.1)" }}/>
        <div style={{ display:"flex",alignItems:"center",gap:7 }}>
          <div style={{ width:26,height:26,borderRadius:7,background:"linear-gradient(135deg,#0ea5e9,#2563eb)",display:"flex",alignItems:"center",justifyContent:"center" }}>
            <ArrowLeftRight size={13} color="#fff" strokeWidth={2.5}/>
          </div>
          <span style={{ fontSize:13,fontWeight:800,color:"#0f172a" }}>Compare PDF</span>
        </div>
        {changes.length > 0 && (
          <span style={{ padding:"2px 9px",borderRadius:999,background:"rgba(220,38,38,0.1)",color:"#dc2626",fontSize:11,fontWeight:800 }}>
            {changes.length} changes
          </span>
        )}
        {changes.length === 0 && stage==="viewer" && (
          <span style={{ padding:"2px 9px",borderRadius:999,background:"rgba(22,163,74,0.1)",color:"#16a34a",fontSize:11,fontWeight:800 }}>
            ✓ Identical
          </span>
        )}

        <div style={{ flex:1 }}/>

        {/* Scroll sync */}
        <button onClick={() => setSyncScroll(s=>!s)} style={tbBtn(syncScroll,"#2563eb")} title="Scroll sync">
          <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}><path d="M5 12h14M12 5l7 7-7 7"/></svg>
          Sync {syncScroll?"ON":"OFF"}
        </button>

        {/* Swap */}
        <button onClick={swapFiles} style={tbBtn(false)} title="Swap A ↔ B">
          <ArrowLeftRight size={13}/> Swap
        </button>

        {/* Panel toggle */}
        <button onClick={() => setPanelOpen(o=>!o)} style={tbBtn(panelOpen,"#2563eb")} title="Toggle report panel">
          {panelOpen ? <PanelRightClose size={13}/> : <PanelRightOpen size={13}/>}
          Report
        </button>

        {/* Re-compare */}
        <button onClick={reset} style={tbBtn(false,"#dc2626")} title="New comparison">
          <X size={13}/> New
        </button>
      </div>

      {/* ── Workspace (panes + right panel) ── */}
      <div style={{ flex:1, display:"flex", overflow:"hidden" }}>

        {/* ── Dual PDF panes + divider ── */}
        <div ref={workspaceRef} style={{ flex:1, display:"flex", overflow:"hidden", minWidth:0 }}>

          {/* Left pane — Document A */}
          <div ref={paneARef} style={{ width:`${splitPos}%`, display:"flex", flexDirection:"column", overflow:"auto", background:"#cbd5e1", minWidth:0 }}>
            {/* Pane header */}
            <div style={{ padding:"6px 12px", background:"rgba(255,255,255,0.75)", backdropFilter:"blur(10px)", borderBottom:"1px solid rgba(0,0,0,0.07)", display:"flex", alignItems:"center", gap:8, flexShrink:0, fontSize:11, fontWeight:700, color:"#64748b" }}>
              <span style={{ padding:"2px 7px",borderRadius:5,background:"rgba(220,38,38,0.1)",color:"#dc2626",fontSize:10,fontWeight:800 }}>A</span>
              <span style={{ flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>{fileA?.name}</span>
              <span style={{ color:"#94a3b8",fontSize:10 }}>{totalA}p</span>
              <button title="Replace Document A" onClick={() => { setFA(null); pdfARef.current=null; reset(); }}
                style={{ background:"none",border:"none",cursor:"pointer",color:"#94a3b8",display:"flex",padding:2 }}>
                <X size={12}/>
              </button>
            </div>

            {/* Canvas area */}
            <div style={{ flex:1, display:"flex", justifyContent:"center", padding:16, minHeight:400 }}>
              <div style={{ position:"relative", display:"inline-block", lineHeight:0, boxShadow:"0 2px 20px rgba(0,0,0,0.25)", borderRadius:2 }}>
                <canvas ref={canvasARef} style={{ display:"block" }}/>
                {/* Semantic overlays */}
                {mode==="semantic" && pageChanges.filter(c=>c.type!=="added").flatMap(ch => ch.oldBoxes.map((box,bi) => (
                  <div key={`${ch.id}-a${bi}`} onClick={() => jumpTo(ch)}
                    style={{ position:"absolute", left:`${box.x*100}%`, top:`${box.y*100}%`, width:`${box.w*100}%`, height:`${box.h*100}%`,
                      background: selId===ch.id ? "rgba(220,38,38,0.4)" : "rgba(220,38,38,0.22)",
                      border: selId===ch.id ? "2px solid rgba(220,38,38,0.8)" : "1px solid rgba(220,38,38,0.4)",
                      borderRadius:2, cursor:"pointer", pointerEvents:"auto", transition:"background 150ms",
                      outline: selId===ch.id ? "2px solid rgba(220,38,38,0.4)" : "none", outlineOffset:2,
                    }}/>
                )))}
                {/* Pixel diff overlay canvas */}
                {mode==="overlay" && (
                  <canvas ref={overlayARef} style={{ position:"absolute",top:0,left:0,width:"100%",height:"100%",opacity:overlayOp,pointerEvents:"none" }}/>
                )}
              </div>
            </div>

            {/* Bottom zoom + info bar */}
            <div style={{ padding:"8px 12px", background:"rgba(15,23,42,0.85)", backdropFilter:"blur(10px)", display:"flex", alignItems:"center", gap:8, flexShrink:0 }}>
              <FileText size={12} color="rgba(255,255,255,0.5)"/>
              <span style={{ flex:1,fontSize:11,color:"rgba(255,255,255,0.7)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>{fileA?.name}</span>
              <span style={{ fontSize:11,color:"rgba(255,255,255,0.5)",whiteSpace:"nowrap" }}>p.{page}/{totalA}</span>
            </div>
          </div>

          {/* Resizable divider */}
          <div
            onMouseDown={() => { divDragging.current = true; }}
            style={{ width:6, flexShrink:0, background:"#e2e8f0", cursor:"col-resize", display:"flex", alignItems:"center", justifyContent:"center", position:"relative", transition:"background 150ms" }}
            title="Drag to resize">
            <div style={{ position:"absolute",width:2,height:40,borderRadius:2,background:"#94a3b8" }}/>
          </div>

          {/* Right pane — Document B */}
          <div ref={paneBRef} style={{ flex:1, display:"flex", flexDirection:"column", overflow:"auto", background:"#cbd5e1", minWidth:0 }}>
            <div style={{ padding:"6px 12px", background:"rgba(255,255,255,0.75)", backdropFilter:"blur(10px)", borderBottom:"1px solid rgba(0,0,0,0.07)", display:"flex", alignItems:"center", gap:8, flexShrink:0, fontSize:11, fontWeight:700, color:"#64748b" }}>
              <span style={{ padding:"2px 7px",borderRadius:5,background:"rgba(22,163,74,0.1)",color:"#16a34a",fontSize:10,fontWeight:800 }}>B</span>
              <span style={{ flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>{fileB?.name}</span>
              <span style={{ color:"#94a3b8",fontSize:10 }}>{totalB}p</span>
              <button title="Replace Document B" onClick={() => { setFB(null); pdfBRef.current=null; reset(); }}
                style={{ background:"none",border:"none",cursor:"pointer",color:"#94a3b8",display:"flex",padding:2 }}>
                <X size={12}/>
              </button>
            </div>

            <div style={{ flex:1, display:"flex", justifyContent:"center", padding:16, minHeight:400 }}>
              <div style={{ position:"relative", display:"inline-block", lineHeight:0, boxShadow:"0 2px 20px rgba(0,0,0,0.25)", borderRadius:2 }}>
                <canvas ref={canvasBRef} style={{ display:"block" }}/>
                {mode==="semantic" && pageChanges.filter(c=>c.type!=="removed").flatMap(ch => ch.newBoxes.map((box,bi) => (
                  <div key={`${ch.id}-b${bi}`} onClick={() => jumpTo(ch)}
                    style={{ position:"absolute", left:`${box.x*100}%`, top:`${box.y*100}%`, width:`${box.w*100}%`, height:`${box.h*100}%`,
                      background: selId===ch.id ? "rgba(22,163,74,0.4)" : "rgba(22,163,74,0.22)",
                      border: selId===ch.id ? "2px solid rgba(22,163,74,0.8)" : "1px solid rgba(22,163,74,0.4)",
                      borderRadius:2, cursor:"pointer", pointerEvents:"auto", transition:"background 150ms",
                      outline: selId===ch.id ? "2px solid rgba(22,163,74,0.4)" : "none", outlineOffset:2,
                    }}/>
                )))}
                {mode==="overlay" && (
                  <canvas ref={overlayBRef} style={{ position:"absolute",top:0,left:0,width:"100%",height:"100%",opacity:overlayOp,pointerEvents:"none" }}/>
                )}
              </div>
            </div>

            <div style={{ padding:"8px 12px", background:"rgba(15,23,42,0.85)", backdropFilter:"blur(10px)", display:"flex", alignItems:"center", gap:8, flexShrink:0 }}>
              <FileText size={12} color="rgba(255,255,255,0.5)"/>
              <span style={{ flex:1,fontSize:11,color:"rgba(255,255,255,0.7)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>{fileB?.name}</span>
              <span style={{ fontSize:11,color:"rgba(255,255,255,0.5)",whiteSpace:"nowrap" }}>p.{page}/{totalB}</span>
            </div>
          </div>
        </div>

        {/* ── Right Panel ── */}
        {panelOpen && (
          <div style={{ width:300, flexShrink:0, display:"flex", flexDirection:"column", background:"#fff", borderLeft:"1.5px solid #e2e8f0", overflow:"hidden" }}>

            {/* Mode tabs */}
            <div style={{ padding:"10px 12px", borderBottom:"1px solid #f1f5f9", flexShrink:0 }}>
              <div style={{ display:"flex", gap:4 }}>
                {([["semantic","🔤 Semantic"],["overlay","👁 Overlay"]] as [DiffMode, string][]).map(([m,lbl]) => (
                  <button key={m} onClick={() => setMode(m as DiffMode)}
                    style={{ flex:1, padding:"7px 6px", borderRadius:7, border:"1.5px solid", cursor:"pointer", fontSize:12, fontWeight:700,
                      background: mode===m ? "#0ea5e9" : "#f8fafc",
                      color: mode===m ? "#fff" : "#475569",
                      borderColor: mode===m ? "#0ea5e9" : "#e2e8f0" }}>
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {mode === "semantic" ? (
              <>
                {/* Search + filter */}
                <div style={{ padding:"10px 12px", borderBottom:"1px solid #f1f5f9", flexShrink:0 }}>
                  <div style={{ position:"relative" }}>
                    <Search size={12} color="#94a3b8" style={{ position:"absolute",left:9,top:"50%",transform:"translateY(-50%)" }}/>
                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search changes…"
                      style={{ width:"100%", padding:"6px 8px 6px 28px", borderRadius:7, border:"1px solid #e2e8f0", fontSize:12, outline:"none", boxSizing:"border-box" }}/>
                  </div>
                  <div style={{ display:"flex", gap:4, marginTop:8, flexWrap:"wrap" }}>
                    {([["all",changes.length],["added",countA],["removed",countR],["changed",countC]] as [FilterType,number][]).map(([f,cnt]) => (
                      <button key={f} onClick={() => setFilter(f)}
                        style={{ padding:"3px 9px", borderRadius:999, fontSize:11, fontWeight:700, cursor:"pointer", border:"1.5px solid",
                          background: filter===f ? "#0ea5e9" : "#f8fafc",
                          color: filter===f ? "#fff" : "#64748b",
                          borderColor: filter===f ? "#0ea5e9" : "#e2e8f0" }}>
                        {f.charAt(0).toUpperCase()+f.slice(1)} ({cnt})
                      </button>
                    ))}
                  </div>
                </div>

                {/* Change list */}
                <div style={{ flex:1, overflowY:"auto", padding:"6px 0" }}>
                  {changes.length === 0 && (
                    <div style={{ padding:24, textAlign:"center" }}>
                      <div style={{ fontSize:28,marginBottom:8 }}>✓</div>
                      <p style={{ fontSize:13,fontWeight:700,color:"#16a34a",margin:0 }}>Documents are identical</p>
                      <p style={{ fontSize:11,color:"#94a3b8",marginTop:4 }}>No text differences found</p>
                    </div>
                  )}
                  {filtered.length === 0 && changes.length > 0 && (
                    <p style={{ padding:16,textAlign:"center",fontSize:12,color:"#94a3b8" }}>No matches for current filter</p>
                  )}
                  {groupedPages.map(([pg, chs]) => (
                    <div key={pg}>
                      <div style={{ padding:"4px 14px 2px", fontSize:10, fontWeight:800, color:"#94a3b8", letterSpacing:"0.07em", textTransform:"uppercase" }}>
                        Page {pg} · {chs.length} change{chs.length>1?"s":""}
                      </div>
                      {chs.map(ch => (
                        <div key={ch.id} id={`chg-${ch.id}`}
                          onClick={() => jumpTo(ch)}
                          style={{ margin:"3px 8px", padding:"9px 11px", borderRadius:9, cursor:"pointer",
                            background: selId===ch.id ? "#f0f9ff" : "#fafafa",
                            border:`1.5px solid ${selId===ch.id?"#0ea5e9":"#f1f5f9"}`,
                            transition:"all 150ms" }}>
                          <span style={{ fontSize:10,fontWeight:800,padding:"2px 7px",borderRadius:5,
                            background: ch.type==="added"?"#dcfce7":ch.type==="removed"?"#fee2e2":"#dbeafe",
                            color: ch.type==="added"?"#15803d":ch.type==="removed"?"#dc2626":"#1d4ed8" }}>
                            {ch.type.toUpperCase()}
                          </span>
                          {ch.oldText && (
                            <div style={{ marginTop:5,padding:"4px 7px",borderRadius:5,background:"#fff5f5",fontSize:11,color:"#b91c1c",lineHeight:1.4,wordBreak:"break-word" }}>
                              − {ch.oldText.length>120 ? ch.oldText.slice(0,120)+"…" : ch.oldText}
                            </div>
                          )}
                          {ch.newText && (
                            <div style={{ marginTop:4,padding:"4px 7px",borderRadius:5,background:"#f0fdf4",fontSize:11,color:"#15803d",lineHeight:1.4,wordBreak:"break-word" }}>
                              + {ch.newText.length>120 ? ch.newText.slice(0,120)+"…" : ch.newText}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              /* Overlay controls */
              <div style={{ flex:1, padding:"16px 14px", display:"flex", flexDirection:"column", gap:14 }}>
                <div>
                  <div style={{ fontSize:11,fontWeight:700,color:"#64748b",marginBottom:6 }}>Overlay opacity: {Math.round(overlayOp*100)}%</div>
                  <input type="range" min={0.1} max={1} step={0.05} value={overlayOp}
                    onChange={e => setOverlayOp(parseFloat(e.target.value))}
                    className="tool-slider" style={{ width:"100%" }}/>
                </div>
                <div style={{ background:"#f8fafc",borderRadius:10,padding:"12px 14px",display:"flex",flexDirection:"column",gap:8 }}>
                  <div style={{ display:"flex",alignItems:"center",gap:8 }}>
                    <div style={{ width:14,height:14,borderRadius:3,background:"rgba(220,38,38,0.7)",flexShrink:0 }}/>
                    <span style={{ fontSize:12,color:"#334155" }}>Content only in Document A</span>
                  </div>
                  <div style={{ display:"flex",alignItems:"center",gap:8 }}>
                    <div style={{ width:14,height:14,borderRadius:3,background:"rgba(30,180,70,0.7)",flexShrink:0 }}/>
                    <span style={{ fontSize:12,color:"#334155" }}>Content only in Document B</span>
                  </div>
                  <div style={{ display:"flex",alignItems:"center",gap:8 }}>
                    <div style={{ width:14,height:14,borderRadius:3,background:"#c0c8d4",flexShrink:0 }}/>
                    <span style={{ fontSize:12,color:"#334155" }}>Matching content</span>
                  </div>
                </div>
                <p style={{ fontSize:11,color:"#94a3b8",lineHeight:1.5,margin:0 }}>
                  Overlay mode detects pixel-level changes including images, tables, fonts, and layout shifts.
                </p>
              </div>
            )}

            {/* Download report (pinned bottom) */}
            <div style={{ padding:"11px 12px", borderTop:"1px solid #f1f5f9", flexShrink:0 }}>
              <button onClick={downloadReport} disabled={reporting}
                style={{ display:"flex",alignItems:"center",justifyContent:"center",gap:8,width:"100%",padding:"10px",borderRadius:9,border:"none",cursor:reporting?"wait":"pointer",
                  background: reporting?"#e2e8f0":"linear-gradient(135deg,#0ea5e9,#2563eb)",
                  color: reporting?"#94a3b8":"#fff",fontSize:13,fontWeight:800,
                  boxShadow: reporting?"none":"0 3px 14px rgba(37,99,235,0.3)" }}>
                <Download size={14}/>
                {reporting ? "Generating…" : "Download PDF Report"}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Bottom floating page-nav pill ── */}
      <div style={{ position:"fixed", bottom:16, left:"50%", transform:"translateX(-50%)", zIndex:60, pointerEvents:"auto" }}>
        <div style={{ display:"inline-flex",alignItems:"center",gap:6,padding:"7px 16px",background:"rgba(15,23,42,0.9)",backdropFilter:"blur(14px)",borderRadius:50,boxShadow:"0 4px 20px rgba(0,0,0,0.25)" }}>
          <button onClick={() => setPage(p=>Math.max(1,p-1))} disabled={page<=1}
            style={{ background:"none",border:"none",color:page>1?"#fff":"rgba(255,255,255,0.3)",cursor:page>1?"pointer":"default",display:"flex",padding:"2px 5px" }}>
            <ChevronLeft size={15}/>
          </button>
          <span style={{ fontSize:12,color:"rgba(255,255,255,0.85)",whiteSpace:"nowrap",padding:"0 4px" }}>
            Page {page} / {totalPages}
          </span>
          <button onClick={() => setPage(p=>Math.min(totalPages,p+1))} disabled={page>=totalPages}
            style={{ background:"none",border:"none",color:page<totalPages?"#fff":"rgba(255,255,255,0.3)",cursor:page<totalPages?"pointer":"default",display:"flex",padding:"2px 5px" }}>
            <ChevronRight size={15}/>
          </button>
          <div style={{ width:1,height:14,background:"rgba(255,255,255,0.15)",margin:"0 3px" }}/>
          <button onClick={() => setZoom(z=>Math.max(0.4,+(z-0.25).toFixed(2)))}
            style={{ background:"none",border:"none",color:"#fff",cursor:"pointer",display:"flex",padding:"2px 5px" }}>
            <ZoomOut size={13}/>
          </button>
          <span style={{ fontSize:11,color:"rgba(255,255,255,0.7)",minWidth:36,textAlign:"center" }}>
            {Math.round(zoom*100)}%
          </span>
          <button onClick={() => setZoom(z=>Math.min(3,+(z+0.25).toFixed(2)))}
            style={{ background:"none",border:"none",color:"#fff",cursor:"pointer",display:"flex",padding:"2px 5px" }}>
            <ZoomIn size={13}/>
          </button>
        </div>
      </div>
    </div>
  );
}
