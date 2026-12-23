import { PDF_TOOLS } from "@/config/tools";
import { IMAGE_TOOLS } from "@/config/image-tools";

export interface ToolSeoData {
  slug: string;
  name: string;
  description: string;
  kind: "pdf" | "image";
  engine: "client" | "server";
  steps: { title: string; text: string }[];
  faqs: { q: string; a: string }[];
}

// Middle step, by tool category — the only step that really differs between tools.
const MIDDLE_STEP: Record<string, string> = {
  // PDF
  "ORGANIZE": "Arrange, select or reorder pages and files the way you want them.",
  "OPTIMIZE": "Choose the quality or size level that suits you.",
  "CONVERT TO PDF": "Check the output options, then start the conversion.",
  "CONVERT FROM PDF": "Pick the output format and any options, then start the conversion.",
  "EDIT & FORMS": "Make your changes right in the preview.",
  "SECURITY & SIGN": "Set your password, signature or protection options.",
  "EXTRACT & WORKFLOW": "Choose what you want to extract or process.",
  // Image
  "EDIT": "Adjust the settings and check the live preview.",
  "CONVERT": "Pick the output format and quality.",
  "CREATE": "Customize the content, text and style.",
  "AI": "Choose your options and let the tool process the image.",
};

function build(
  slug: string, name: string, description: string,
  kind: "pdf" | "image", engine: "client" | "server", category: string,
): ToolSeoData {
  const what = kind === "pdf" ? "PDF" : "image";
  const privacy =
    engine === "client"
      ? `Yes. ${name} runs entirely in your browser, so your ${what} never leaves your device and nothing is uploaded to our servers.`
      : `Your file is uploaded over HTTPS so it can be processed on our server, and it is automatically deleted within 2 days (48 hours). We never use your files for anything else.`;
  const limit =
    engine === "client"
      ? `Because processing happens on your own device, the practical limit is your browser's available memory. Very large files can be slow on older phones and computers.`
      : `Files up to 500 MB are accepted. Very large or complex files take longer to process.`;

  return {
    slug, name, description, kind, engine,
    steps: [
      { title: "Add your file", text: `Drag and drop your ${what === "PDF" ? "PDF (or file)" : "image"} onto ${name}, or click to choose one from your device.` },
      { title: "Set your options", text: MIDDLE_STEP[category] ?? "Review the available options for this tool." },
      { title: "Download the result", text: `Run ${name} and download your finished file in a few seconds.` },
    ],
    faqs: [
      { q: `Is ${name} free?`, a: `Yes. ${name} is free to use and needs no signup. Creating an account is optional and only adds a dashboard with your usage and task history.` },
      { q: `Are my files private when I use ${name}?`, a: privacy },
      { q: `Is there a file size limit?`, a: limit },
      { q: `Does ${name} work on my phone?`, a: `Yes. There is nothing to install: ${name} works in any modern browser on desktop, tablet and phone.` },
    ],
  };
}

const CACHE = new Map<string, ToolSeoData | null>();

export function getToolSeo(slug: string): ToolSeoData | null {
  if (CACHE.has(slug)) return CACHE.get(slug)!;
  let out: ToolSeoData | null = null;
  const pdf = PDF_TOOLS.find((t) => t.slug === slug);
  if (pdf) out = build(slug, pdf.name, pdf.description, "pdf", pdf.engine, pdf.category);
  else {
    const img = IMAGE_TOOLS.find((t) => t.slug === slug);
    if (img) out = build(slug, img.name, img.description, "image", img.engine, img.category);
  }
  CACHE.set(slug, out);
  return out;
}
