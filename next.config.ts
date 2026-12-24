import { randomUUID } from "node:crypto";

import type { NextConfig } from "next";
import withSerwist from "@serwist/next";

import { buildSecurityHeaders } from "./lib/security/headers";

const nextConfig: NextConfig = {
  // `pg` and related packages must stay external to avoid bundling native bindings.
  serverExternalPackages: ["pg", "pg-pool", "pg-native", "pg-connection-string"],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: buildSecurityHeaders(),
      },
      {
        // `/_next/static` already gets `public, max-age=31536000, immutable`
        // automatically in production builds; a custom Cache-Control here is
        // redundant and breaks dev HMR, so it's intentionally omitted.
        source: "/icons/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
  // The app shows no pictures through next/image, so the public resizing service
  // at /_next/image stays off: it has had holes that let strangers run code.
  images: { unoptimized: true },
};

const withPWA = withSerwist({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
  // The offline fallback (app/sw.ts `fallbacks`) is served from the precache,
  // but @serwist/next only precaches static files, so without this entry the
  // fallback never existed and offline loads hit the browser's error page. The
  // revision changes every deploy so a new build refreshes the cached copy.
  additionalPrecacheEntries: [
    { url: "/~offline", revision: process.env.VERCEL_GIT_COMMIT_SHA ?? randomUUID() },
  ],
});

export default withPWA(nextConfig);
