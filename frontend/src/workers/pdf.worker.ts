import { PDFDocument, degrees, rgb, StandardFonts } from "pdf-lib";

// ─── helpers ───────────────────────────────────────────────────────────────

function hexToRgbNorm(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function parseRanges(raw: string, total: number): number[][] {
  const groups: number[][] = [];
  for (const part of raw.split(",").map((s) => s.trim()).filter(Boolean)) {
    if (part.includes("-")) {
      const [a, b] = part.split("-").map(Number);
      const s = Math.max(1, a) - 1;
      const e = Math.min(total, b) - 1;
      if (s <= e) groups.push(Array.from({ length: e - s + 1 }, (_, i) => s + i));
    } else {
      const n = Number(part) - 1;
      if (n >= 0 && n < total) groups.push([n]);
    }
  }
  return groups.filter((g) => g.length > 0);
}

function parsePageList(raw: string, total: number): number[] {
  const pages = new Set<number>();
  for (const part of raw.split(",").map((s) => s.trim()).filter(Boolean)) {
    if (part.includes("-")) {
      const [a, b] = part.split("-").map(Number);
      for (let i = Math.max(1, a); i <= Math.min(total, b); i++) pages.add(i - 1);
    } else {
      const n = Number(part) - 1;
      if (n >= 0 && n < total) pages.add(n);
    }
  }
  return Array.from(pages).sort((a, b) => a - b);
}

// ─── main handler ──────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
self.onmessage = async (event: MessageEvent<any>) => {
  const msg = event.data as { type: string; [k: string]: unknown };

  try {
    switch (msg.type) {

      // ── MERGE ───────────────────────────────────────────────────────────
      case "MERGE": {
        const merged = await PDFDocument.create();
        for (const buf of msg.files as ArrayBuffer[]) {
          const pdf = await PDFDocument.load(buf);
          const copied = await merged.copyPages(pdf, pdf.getPageIndices());
          copied.forEach((p) => merged.addPage(p));
        }
        self.postMessage({ status: "success", bytes: await merged.save() });
        break;
      }

      // ── INSPECT – returns pageCount + field names (no mutation) ─────────
      case "INSPECT": {
        const doc = await PDFDocument.load(msg.file as ArrayBuffer);
        const form = doc.getForm();
        const fields = form.getFields().map((f) => ({
          name: f.getName(),
          type: f.constructor.name,
        }));
        self.postMessage({ status: "success", pageCount: doc.getPageCount(), fields });
        break;
      }

      // ── SPLIT ───────────────────────────────────────────────────────────
      case "SPLIT": {
        const doc = await PDFDocument.load(msg.file as ArrayBuffer);
        const total = doc.getPageCount();
        const ranges = parseRanges(msg.ranges as string, total);
        if (!ranges.length) throw new Error("No valid page ranges found.");
        const results: { name: string; bytes: Uint8Array }[] = [];
        for (const range of ranges) {
          const nd = await PDFDocument.create();
          const pages = await nd.copyPages(doc, range);
          pages.forEach((p) => nd.addPage(p));
          const label =
            range.length === 1
              ? `page_${range[0] + 1}`
              : `pages_${range[0] + 1}-${range[range.length - 1] + 1}`;
          results.push({ name: `${label}.pdf`, bytes: await nd.save() });
        }
        self.postMessage({ status: "success", results });
        break;
      }

      // ── REMOVE_PAGES ────────────────────────────────────────────────────
      case "REMOVE_PAGES": {
        const doc = await PDFDocument.load(msg.file as ArrayBuffer);
        const total = doc.getPageCount();
        const removeSet = new Set(parsePageList(msg.pages as string, total));
        const keep = Array.from({ length: total }, (_, i) => i).filter((i) => !removeSet.has(i));
        if (!keep.length) throw new Error("Cannot remove all pages.");
        const nd = await PDFDocument.create();
        const pages = await nd.copyPages(doc, keep);
        pages.forEach((p) => nd.addPage(p));
        self.postMessage({ status: "success", bytes: await nd.save() });
        break;
      }

      // ── REORDER ─────────────────────────────────────────────────────────
      case "REORDER": {
        const doc = await PDFDocument.load(msg.file as ArrayBuffer);
        const nd = await PDFDocument.create();
        const pages = await nd.copyPages(doc, msg.order as number[]);
        pages.forEach((p) => nd.addPage(p));
        self.postMessage({ status: "success", bytes: await nd.save() });
        break;
      }

      // ── ROTATE ──────────────────────────────────────────────────────────
      case "ROTATE": {
        const doc = await PDFDocument.load(msg.file as ArrayBuffer);
        for (const [idx, deg] of Object.entries(msg.rotations as Record<string, number>)) {
          const page = doc.getPage(Number(idx));
          const cur = page.getRotation().angle;
          page.setRotation(degrees((cur + deg + 360) % 360));
        }
        self.postMessage({ status: "success", bytes: await doc.save() });
        break;
      }

      // ── JPG_TO_PDF ──────────────────────────────────────────────────────
      case "JPG_TO_PDF": {
        const imgs = msg.images as { bytes: ArrayBuffer; mimeType: string }[];
        const doc = await PDFDocument.create();
        for (const img of imgs) {
          const em =
            img.mimeType === "image/png"
              ? await doc.embedPng(img.bytes)
              : await doc.embedJpg(img.bytes);
          const page = doc.addPage([em.width, em.height]);
          page.drawImage(em, { x: 0, y: 0, width: em.width, height: em.height });
        }
        self.postMessage({ status: "success", bytes: await doc.save() });
        break;
      }

      // ── ADD_PAGE_NUMBERS ────────────────────────────────────────────────
      case "ADD_PAGE_NUMBERS": {
        const doc = await PDFDocument.load(msg.file as ArrayBuffer);
        const font = await doc.embedFont(StandardFonts.Helvetica);
        const startFrom = (msg.startFrom ?? msg.startNumber ?? 1) as number;
        const position = (msg.position ?? "bottom-center") as string;
        const prefix = (msg.prefix ?? "") as string;
        const fontSize = 12;
        const pagesArr = doc.getPages();
        pagesArr.forEach((page, i) => {
          const { width, height } = page.getSize();
          const n = startFrom + i;
          const text = prefix + String(n);
          const tw = font.widthOfTextAtSize(text, fontSize);
          let x = width / 2 - tw / 2;
          let y = 24;
          if (position === "bottom-left")  { x = 36; }
          else if (position === "bottom-right") { x = width - tw - 36; }
          else if (position === "top-center")   { y = height - 36; }
          else if (position === "top-left")     { x = 36; y = height - 36; }
          else if (position === "top-right")    { x = width - tw - 36; y = height - 36; }
          page.drawText(text, { x, y, size: fontSize, font, color: rgb(0.25, 0.25, 0.25) });
        });
        self.postMessage({ status: "success", bytes: await doc.save() });
        break;
      }

      // ── WATERMARK ───────────────────────────────────────────────────────
      case "WATERMARK": {
        const doc = await PDFDocument.load(msg.file as ArrayBuffer);
        const font = await doc.embedFont(StandardFonts.HelveticaBold);
        const text = msg.text as string;
        const opacity = msg.opacity as number;
        const angleDeg = (msg.angleDeg ?? msg.angle ?? 45) as number;
        const fontSize = (msg.fontSize ?? 48) as number;
        const [r, g, b] = hexToRgbNorm((msg.color as string) || "#888888");
        for (const page of doc.getPages()) {
          const { width, height } = page.getSize();
          const tw = font.widthOfTextAtSize(text, fontSize);
          page.drawText(text, {
            x: width / 2 - tw / 2,
            y: height / 2,
            size: fontSize,
            font,
            color: rgb(r, g, b),
            opacity,
            rotate: degrees(angleDeg),
          });
        }
        self.postMessage({ status: "success", bytes: await doc.save() });
        break;
      }

      // ── CROP_PDF ────────────────────────────────────────────────────────
      case "CROP_PDF": {
        const doc = await PDFDocument.load(msg.file as ArrayBuffer);
        type Margins = { top: number; right: number; bottom: number; left: number };
        if (msg.perPageMargins) {
          // Per-page mode: each page gets its own margins (1-indexed keys)
          const perPage = msg.perPageMargins as Record<number, Margins>;
          const pages = doc.getPages();
          for (let i = 0; i < pages.length; i++) {
            const m = perPage[i + 1];
            if (!m) continue;
            const { width, height } = pages[i].getSize();
            const w = width - m.left - m.right;
            const h = height - m.top - m.bottom;
            if (w > 0 && h > 0) pages[i].setCropBox(m.left, m.bottom, w, h);
          }
        } else {
          // Uniform crop: same margins applied to all pages
          const margins = (msg.margins as Margins) || msg;
          const { top, right, bottom, left } = margins;
          for (const page of doc.getPages()) {
            const { width, height } = page.getSize();
            const w = width - left - right;
            const h = height - top - bottom;
            if (w <= 0 || h <= 0) throw new Error("Crop margins exceed page dimensions.");
            page.setCropBox(left, bottom, w, h);
          }
        }
        self.postMessage({ status: "success", bytes: await doc.save() });
        break;
      }

      // ── COPY_PDF ────────────────────────────────────────────────────────
      case "COPY_PDF": {
        const doc = await PDFDocument.load(msg.file as ArrayBuffer);
        self.postMessage({ status: "success", bytes: await doc.save() });
        break;
      }

      // ── FILL_FORMS ──────────────────────────────────────────────────────
      case "FILL_FORMS": {
        const doc = await PDFDocument.load(msg.file as ArrayBuffer, { ignoreEncryption: true });
        const form = doc.getForm();
        for (const [name, value] of Object.entries((msg.fieldValues ?? {}) as Record<string, string>)) {
          try { form.getTextField(name).setText(value); } catch {
            try {
              const cb = form.getCheckBox(name);
              if (value === "true" || value === "1" || value === "checked") cb.check();
              else cb.uncheck();
            } catch { /* skip unsupported field types */ }
          }
        }
        // Fix missing /DA entries on existing fields before saving
        try {
          const fixFont = await doc.embedFont(StandardFonts.Helvetica);
          form.updateFieldAppearances(fixFont);
        } catch { /* some PDFs resist appearance updates — skip and save raw */ }
        if (msg.flatten === true && form.getFields().length > 0) {
          try { form.flatten(); } catch { /* ignore flatten errors on exotic fields */ }
        }
        self.postMessage({ status: "success", bytes: await doc.save({ updateFieldAppearances: false }) });
        break;
      }

      // ── SAVE_PDF_FORM ────────────────────────────────────────────────────
      case "SAVE_PDF_FORM": {
        type FormField = {
          id: string; kind: string; page: number;
          fx: number; fy: number; fw: number; fh: number;
          name: string; value?: string; checked?: boolean;
          options?: string[]; multiline?: boolean; readonly?: boolean; required?: boolean;
          fontSize?: number;
        };
        const doc2 = await PDFDocument.load(msg.file as ArrayBuffer, { ignoreEncryption: true });
        const fields = (msg.fields ?? []) as FormField[];
        const shouldFlatten = msg.flatten === true;
        const helv = await doc2.embedFont(StandardFonts.Helvetica);

        for (const f of fields) {
          const page = doc2.getPage(f.page - 1);
          const { width: pW, height: pH } = page.getSize();
          const x = f.fx * pW;
          const h = f.fh * pH;
          const w = f.fw * pW;
          const y = pH - f.fy * pH - h;

          if (f.kind === "text" || f.kind === "textarea") {
            const form2 = doc2.getForm();
            const tf = form2.createTextField(f.id);
            tf.setText(f.value ?? "");
            tf.setFontSize(f.fontSize ?? 11);
            if (f.multiline || f.kind === "textarea") tf.enableMultiline();
            if (f.readonly) tf.enableReadOnly();
            if (f.required) tf.enableRequired();
            tf.addToPage(page, {
              x, y, width: Math.max(w, 10), height: Math.max(h, 10),
              borderColor: rgb(0.6, 0.6, 0.65),
              backgroundColor: rgb(0.98, 0.98, 1),
              textColor: rgb(0.1, 0.1, 0.15),
            });
          } else if (f.kind === "checkbox") {
            const form2 = doc2.getForm();
            const cb = form2.createCheckBox(f.id);
            if (f.checked) cb.check();
            if (f.readonly) cb.enableReadOnly();
            if (f.required) cb.enableRequired();
            const sz = Math.min(w, h);
            cb.addToPage(page, {
              x, y: y + (h - sz) / 2,
              width: Math.max(sz, 8), height: Math.max(sz, 8),
              borderColor: rgb(0.5, 0.5, 0.6),
              backgroundColor: rgb(1, 1, 1),
            });
          } else if (f.kind === "dropdown") {
            const form2 = doc2.getForm();
            const dd = form2.createDropdown(f.id);
            const opts = f.options ?? [];
            if (opts.length) dd.setOptions(opts);
            if (f.value && opts.includes(f.value)) dd.select(f.value);
            if (f.readonly) dd.enableReadOnly();
            if (f.required) dd.enableRequired();
            dd.addToPage(page, {
              x, y, width: Math.max(w, 20), height: Math.max(h, 10),
              borderColor: rgb(0.6, 0.6, 0.65),
              backgroundColor: rgb(0.98, 0.98, 1),
            });
          } else if (f.kind === "radio") {
            page.drawEllipse({
              x: x + Math.min(w,h)/2, y: y + Math.min(w,h)/2,
              xScale: Math.min(w,h)/2, yScale: Math.min(w,h)/2,
              borderColor: rgb(0.5, 0.5, 0.6), borderWidth: 1.2,
              color: rgb(1, 1, 1),
            });
            if (f.checked) {
              const inner = Math.min(w,h) * 0.3;
              page.drawEllipse({
                x: x + Math.min(w,h)/2, y: y + Math.min(w,h)/2,
                xScale: inner, yScale: inner,
                color: rgb(0.3, 0.3, 0.8),
              });
            }
          } else if (f.kind === "signature") {
            page.drawRectangle({
              x, y, width: Math.max(w, 20), height: Math.max(h, 10),
              borderColor: rgb(0.5, 0.3, 0.8), borderWidth: 1.5,
              color: rgb(0.97, 0.95, 1),
            });
            const sz = f.fontSize ?? 10;
            page.drawText("Signature", {
              x: x + 4, y: y + (h - sz) / 2,
              size: sz, font: helv, color: rgb(0.6, 0.4, 0.9),
            });
          } else if (f.kind === "label") {
            const sz = f.fontSize ?? 11;
            page.drawText(f.value ?? f.name, {
              x, y: y + (h - sz * 0.72) / 2,
              size: sz, font: helv, color: rgb(0.1, 0.1, 0.15),
            });
          }
        }

        const finalForm = doc2.getForm();
        // Set proper /DA entries for all newly-created fields
        try { finalForm.updateFieldAppearances(helv); } catch { /* ignore */ }
        if (shouldFlatten && finalForm.getFields().length > 0) {
          try { finalForm.flatten(); } catch { /* ignore */ }
        }
        self.postMessage({ status: "success", bytes: await doc2.save({ updateFieldAppearances: false }) });
        break;
      }

      // ── EDIT_PDF ────────────────────────────────────────────────────────
      case "EDIT_PDF": {
        const doc = await PDFDocument.load(msg.file as ArrayBuffer);
        type Ann = {
          text: string; x: number; y: number; page: number;
          size?: number; fontSize?: number;
          color: string | { r: number; g: number; b: number };
          fontFamily?: string; bold?: boolean; italic?: boolean;
        };
        // Cache embedded fonts to avoid re-embedding the same font multiple times
        const fontCache = new Map<string, Awaited<ReturnType<typeof doc.embedFont>>>();
        const getFont = async (family: string, bold: boolean, italic: boolean) => {
          const key = `${family}-${bold}-${italic}`;
          if (fontCache.has(key)) return fontCache.get(key)!;
          let name: (typeof StandardFonts)[keyof typeof StandardFonts];
          if (family === "TimesRoman") {
            name = bold && italic ? StandardFonts.TimesRomanBoldItalic
                 : bold          ? StandardFonts.TimesRomanBold
                 : italic        ? StandardFonts.TimesRomanItalic
                 :                 StandardFonts.TimesRoman;
          } else if (family === "Courier") {
            name = bold && italic ? StandardFonts.CourierBoldOblique
                 : bold          ? StandardFonts.CourierBold
                 : italic        ? StandardFonts.CourierOblique
                 :                 StandardFonts.Courier;
          } else {
            name = bold && italic ? StandardFonts.HelveticaBoldOblique
                 : bold          ? StandardFonts.HelveticaBold
                 : italic        ? StandardFonts.HelveticaOblique
                 :                 StandardFonts.Helvetica;
          }
          const f = await doc.embedFont(name);
          fontCache.set(key, f);
          return f;
        };

        for (const ann of msg.annotations as Ann[]) {
          const page = doc.getPage(ann.page);
          let cr: number, cg: number, cb: number;
          if (typeof ann.color === "object" && ann.color !== null) {
            cr = (ann.color as { r: number; g: number; b: number }).r;
            cg = (ann.color as { r: number; g: number; b: number }).g;
            cb = (ann.color as { r: number; g: number; b: number }).b;
          } else {
            [cr, cg, cb] = hexToRgbNorm((ann.color as string) || "#000000");
          }
          const font = await getFont(ann.fontFamily ?? "Helvetica", ann.bold ?? false, ann.italic ?? false);
          page.drawText(ann.text, {
            x: ann.x, y: ann.y,
            size: ann.size ?? ann.fontSize ?? 14,
            font, color: rgb(cr, cg, cb),
          });
        }
        self.postMessage({ status: "success", bytes: await doc.save() });
        break;
      }

      // ── RENDER_PDF — all element types (text, highlight, rect, whiteout, stamp) ──
      case "RENDER_PDF": {
        const doc = await PDFDocument.load(msg.file as ArrayBuffer);
        type El = {
          kind: string; page: number;
          fx: number; fy: number; fw?: number; fh?: number;
          text?: string; fontSize?: number; fontFamily?: string; bold?: boolean; italic?: boolean;
          color?: { r: number; g: number; b: number };
          strokeColor?: { r: number; g: number; b: number }; fillColor?: { r: number; g: number; b: number };
          strokeWidth?: number; opacity?: number;
          label?: string;
        };
        const fCache = new Map<string, Awaited<ReturnType<typeof doc.embedFont>>>();
        const gf = async (fam: string, bold: boolean, italic: boolean) => {
          const k = `${fam}-${bold}-${italic}`;
          if (fCache.has(k)) return fCache.get(k)!;
          let n: (typeof StandardFonts)[keyof typeof StandardFonts];
          if (fam === "TimesRoman") n = bold && italic ? StandardFonts.TimesRomanBoldItalic : bold ? StandardFonts.TimesRomanBold : italic ? StandardFonts.TimesRomanItalic : StandardFonts.TimesRoman;
          else if (fam === "Courier") n = bold && italic ? StandardFonts.CourierBoldOblique : bold ? StandardFonts.CourierBold : italic ? StandardFonts.CourierOblique : StandardFonts.Courier;
          else n = bold && italic ? StandardFonts.HelveticaBoldOblique : bold ? StandardFonts.HelveticaBold : italic ? StandardFonts.HelveticaOblique : StandardFonts.Helvetica;
          const f = await doc.embedFont(n); fCache.set(k, f); return f;
        };

        for (const el of msg.elements as El[]) {
          const page = doc.getPage(el.page - 1);  // el.page is 1-based
          const { width: pW, height: pH } = page.getSize();

          if (el.kind === "text" && el.text?.trim()) {
            const font = await gf(el.fontFamily ?? "Helvetica", el.bold ?? false, el.italic ?? false);
            const { r, g, b } = el.color ?? { r: 0, g: 0, b: 0 };
            const sz = el.fontSize ?? 16;
            // y: place baseline so the visual top of text aligns with fy
            const y = Math.max(0, pH * (1 - el.fy) - sz * 0.72);
            page.drawText(el.text, { x: el.fx * pW, y, size: sz, font, color: rgb(r, g, b) });
          }

          else if ((el.kind === "highlight" || el.kind === "rect" || el.kind === "whiteout") && el.fw && el.fh) {
            const x = el.fx * pW;
            const h = el.fh * pH;
            const y = pH - el.fy * pH - h;  // bottom-left in PDF coords
            const w = el.fw * pW;
            if (el.kind === "whiteout") {
              page.drawRectangle({ x, y, width: w, height: h, color: rgb(1, 1, 1), opacity: 1 });
            } else if (el.kind === "highlight") {
              const { r, g, b } = el.color ?? { r: 1, g: 0.94, b: 0.4 };
              page.drawRectangle({ x, y, width: w, height: h, color: rgb(r, g, b), opacity: el.opacity ?? 0.3 });
            } else {
              const sc = el.strokeColor ?? { r: 0, g: 0, b: 0 };
              const fc = el.fillColor;
              page.drawRectangle({
                x, y, width: w, height: h,
                borderColor: rgb(sc.r, sc.g, sc.b), borderWidth: el.strokeWidth ?? 1.5,
                ...(fc ? { color: rgb(fc.r, fc.g, fc.b) } : {}),
                opacity: el.opacity ?? 1,
              });
            }
          }

          else if (el.kind === "stamp" && el.label) {
            const sc: Record<string, [number, number, number]> = {
              APPROVED:     [0.086, 0.639, 0.290],
              CONFIDENTIAL: [0.863, 0.149, 0.149],
              DRAFT:        [0.851, 0.467, 0.024],
              PAID:         [0.145, 0.388, 0.922],
            };
            const [sr, sg, sb] = sc[el.label] ?? sc.APPROVED;
            const font = await gf("TimesRoman", true, false);
            const sz = 20;
            const x = el.fx * pW;
            const y = Math.max(0, pH * (1 - el.fy) - sz * 0.72);
            const tw = font.widthOfTextAtSize(el.label, sz);
            const pad = 8;
            page.drawRectangle({ x: x - pad, y: y - pad, width: tw + 2 * pad, height: sz + pad * 1.5, borderColor: rgb(sr, sg, sb), borderWidth: 2 });
            page.drawText(el.label, { x, y, size: sz, font, color: rgb(sr, sg, sb) });
          }
        }
        self.postMessage({ status: "success", bytes: await doc.save() });
        break;
      }

      default:
        self.postMessage({ status: "error", message: `Unknown operation: ${msg.type}` });
    }
  } catch (err) {
    self.postMessage({ status: "error", message: err instanceof Error ? err.message : "Operation failed" });
  }
};
