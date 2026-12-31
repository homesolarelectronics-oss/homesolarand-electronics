import type { NextConfig } from "next";

// next/image only optimizes images from configured remote hosts (Next.js 16).
// res.cloudinary.com serves every product/category image after the reseed;
// the legacy hosts below cover the hand-entered Excel image URLs that are
// still in the database until the reseed replaces them.
const imageHosts = [
  "res.cloudinary.com",
  "i.ebayimg.com",
  "media.rs-online.com",
  "botland.store",
  "cdn.awsli.com.br",
];

const isDev = process.env.NODE_ENV === "development";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ...(isDev
    ? []
    : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      `img-src 'self' data: blob:${imageHosts.map((host) => ` https://${host}`).join("")} https://lh3.googleusercontent.com`,
      "font-src 'self' data:",
      "style-src 'self' 'unsafe-inline'",
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
      `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
      "worker-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];

const noindexHeaders = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

const privatePaths = [
  "/cart",
  "/checkout",
  "/account/:path*",
  "/order/:path*",
  "/search",
  "/wishlist",
  "/compare",
  "/admin/:path*",
  "/api/:path*",
];

const noindexPaths = ["/invoice/:path*", "/delivery/:path*"];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  serverExternalPackages: ["sharp", "nodemailer", "bcryptjs", "mongoose", "@react-pdf/renderer", "qrcode"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    // Reuse the client router cache on soft navigations and back/forward so
    // visited pages paint from cache (instant navigation work, section 4).
    staleTimes: { dynamic: 30, static: 180 },
  },
  images: {
    // Images live on Cloudinary as immutable versioned URLs; the custom
    // loader rebuilds the exact per-slot transformation deterministically so
    // the browser cache and back navigation reuse the response. The Next.js
    // optimizer is bypassed entirely (no double processing).
    loader: "custom",
    loaderFile: "./src/lib/images/cloudinary.ts",
    // Small, deliberate set of widths matching the real rendered slots.
    deviceSizes: [160, 320, 480, 640, 828, 1080, 1440],
    imageSizes: [160, 320, 480],
    minimumCacheTTL: 31536000,
    remotePatterns: imageHosts.map((hostname) => ({
      protocol: "https",
      hostname,
      pathname: "/**",
    })),
  },
  async rewrites() {
    return {
      // `app/sitemap.ts` splits the sitemap with `generateSitemaps`; Next.js
      // serves those chunks at /sitemap/[id].xml without an index, so the
      // public sitemap address is rewritten onto the index route.
      beforeFiles: [{ source: "/sitemap.xml", destination: "/sitemap-index.xml" }],
    };
  },
  async redirects() {
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://shrwanda.com").replace(/\/+$/, "");
    // Misspelled/alternate domains that should land on the canonical site.
    // Canonical domain is controlled by NEXT_PUBLIC_SITE_URL (Vercel env).
    const aliases = [
      "www.shrwanda.com",
      "sshrwanda.com",
      "www.sshrwanda.com",
      "shsrwanda.com",
      "www.shsrwanda.com",
      "homesolar.rw",
      "www.homesolar.rw",
      "homesolar-brown.vercel.app",
    ];
    const canonicalHost = (() => {
      try { return new URL(siteUrl).host; } catch { return ""; }
    })();
    return aliases
      .filter((host) => host !== canonicalHost)
      .map((host) => ({
        source: "/:path*",
        has: [{ type: "host" as const, value: host }],
        destination: `${siteUrl}/:path*`,
        permanent: true,
      }));
  },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      ...privatePaths.map((source) => ({ source, headers: noindexHeaders })),
      ...noindexPaths.map((source) => ({
        source,
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      })),
      {
        source: "/delivery/:path*",
        headers: [{ key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" }],
      },
      {
        // The inventory photo portal captures product images with the camera,
        // which the blanket camera=() above would otherwise block.
        source: "/admin/:path*",
        headers: [{ key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" }],
      },
    ];
  },
};

export default nextConfig;
