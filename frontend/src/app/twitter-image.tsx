import { ImageResponse } from "next/og";

export const alt = "DoxPDF — free PDF & image tools";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column",
          justifyContent: "center", padding: 80,
          background: "linear-gradient(135deg,#4f46e5 0%,#7c3aed 100%)", color: "#fff",
        }}
      >
        <div style={{ fontSize: 120, fontWeight: 800, letterSpacing: -4 }}>DoxPDF</div>
        <div style={{ fontSize: 44, marginTop: 16, opacity: 0.95 }}>50+ free PDF & image tools</div>
        <div style={{ fontSize: 30, marginTop: 28, opacity: 0.8 }}>
          Merge · Compress · Convert · Sign · OCR — private, in your browser
        </div>
      </div>
    ),
    size,
  );
}
