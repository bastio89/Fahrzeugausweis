import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/** Origin of the S3 endpoint, for direct uploads from the browser. */
function storageOrigin(): string {
  if (process.env.STORAGE_DRIVER !== "s3") return "";
  const endpoint = process.env.S3_ENDPOINT;
  try {
    if (endpoint) return ` ${new URL(endpoint).origin}`;
  } catch {
    return "";
  }
  const region = process.env.S3_REGION ?? "eu-central-2";
  return ` https://${process.env.S3_BUCKET ?? "fahrzeugausweis"}.s3.${region}.amazonaws.com https://s3.${region}.amazonaws.com`;
}

/** Origin of an optional cookieless analytics script (Plausible/Umami); it loads the script and posts events there. */
function analyticsOrigin(): string {
  try {
    return process.env.NEXT_PUBLIC_ANALYTICS_SCRIPT ? ` ${new URL(process.env.NEXT_PUBLIC_ANALYTICS_SCRIPT).origin}` : "";
  } catch {
    return "";
  }
}

// Content-Security-Policy. Inline scripts are allowed because Next.js injects
// bootstrap scripts; a nonce-based CSP is a later hardening step (see docs/DEPLOYMENT.md).
const csp = [
  "default-src 'self'",
  // 'wasm-unsafe-eval': Texterkennung im Browser (Tesseract als WebAssembly), keine allgemeine eval-Freigabe
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'" + analyticsOrigin() + (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self'" + storageOrigin() + analyticsOrigin() + (process.env.NODE_ENV === "development" ? " ws:" : ""),
  "frame-src https://checkout.stripe.com https://billing.stripe.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.stripe.com https://billing.stripe.com",
  "worker-src 'self'",
  "manifest-src 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(self)" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["sharp", "postgres"],
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
    globalNotFound: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      // User files set their own, stricter CSP in the route (sandbox); a global header would replace it.
      { source: "/((?!api/files/).*)", headers: securityHeaders },
      { source: "/api/files/:path*", headers: securityHeaders.filter((h) => h.key !== "Content-Security-Policy") },
      // OCR-Dateien (public/ocr): ändern sich nur mit dem Paket, einen Tag cachen
      { source: "/ocr/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
