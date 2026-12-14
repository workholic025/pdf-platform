"use client";
import { useEffect } from "react";

export default function ClipboardPaste() {
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = Array.from(e.clipboardData?.items ?? []);
      const fileItem = items.find(i => i.kind === "file");
      if (!fileItem) return;
      const file = fileItem.getAsFile();
      if (!file) return;

      // Target the first visible dropzone input on the page
      const inputs = Array.from(
        document.querySelectorAll<HTMLInputElement>('.lum-dropzone input[type="file"]')
      );
      const target = inputs.find(el => el.offsetParent !== null);
      if (!target) return;

      e.preventDefault();

      // Inject file into the input via DataTransfer
      const dt = new DataTransfer();
      dt.items.add(file);
      try {
        Object.defineProperty(target, "files", {
          value: dt.files,
          configurable: true,
          writable: true,
        });
      } catch { /* some browsers disallow — fall through to dispatchEvent anyway */ }
      target.dispatchEvent(new Event("change", { bubbles: true }));
      target.dispatchEvent(new Event("input",  { bubbles: true }));

      showToast(file.name);
    };

    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, []);

  return null;
}

function showToast(name: string) {
  const id = "doxpdf-paste-toast";
  document.getElementById(id)?.remove();
  const el = document.createElement("div");
  el.id = id;
  el.className = "tool-paste-toast";
  el.textContent = `📎 Pasted: ${name}`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2800);
}
