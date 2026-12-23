import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/** Origin (scheme + host + port) of the FastAPI backend, from NEXT_PUBLIC_API_URL. */
function apiOrigin(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").origin;
  } catch {
    return "http://localhost:8000";
  }
}

const API = apiOrigin();

// Third-party hosts used by the optional cloud pickers (Google Drive / Dropbox).
const GOOGLE = "https://accounts.google.com https://apis.google.com https://www.googleapis.com";
const DROPBOX = "https://www.dropbox.com https://*.dropboxusercontent.com";

/**
 * Content-Security-Policy.
 *
 * Client-side PDF / image tools rely on blob: (downloads, previews, canvases),
 * data: (inline images, canvas.toDataURL), Web Workers created from bundled
 * code (worker-src 'self' blob:) and WebAssembly (wasm-unsafe-eval).
 * 'unsafe-inline' is needed for Next's inline bootstrap scripts and the many
 * inline style attributes; 'unsafe-eval' is added in dev only (React refresh).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: ${isDev ? "'unsafe-eval' " : ""}${GOOGLE} https://www.dropbox.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data: https://www.google.com https://images.unsplash.com https://*.googleusercontent.com " + DROPBOX,
  "font-src 'self' data:",
  "media-src 'self' blob: data:",
  "worker-src 'self' blob:",
  `connect-src 'self' blob: data: ${API} ${isDev ? "http://localhost:* http://127.0.0.1:* ws://localhost:* " : ""}${GOOGLE} ${DROPBOX}`,
  `frame-src 'self' blob: https://accounts.google.com https://docs.google.com https://*.google.com https://www.dropbox.com`,
  "object-src 'self' blob:",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  // NEXT_DIST_DIR lets you run `next build` for measuring without clobbering a running `next dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  reactStrictMode: true,
  devIndicators: false,
  poweredByHeader: false,

  experimental: {
    optimizePackageImports: ["lucide-react", "pdf-lib", "jszip"],
  },

  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Private, per-user pages: keep them out of search results.
      { source: "/dashboard/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/dashboard", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },

  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "http://localhost:8000/api/:path*",
      },
    ];
  },
};

export default nextConfig;
