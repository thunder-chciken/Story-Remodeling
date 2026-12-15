import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Each live version gets its own ID, so open apps can tell when a newer one is out (UpdateBar).
  env: { APP_VERSION: process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || "dev" },
  cacheComponents: true,
  // Phone alerts (web-push) run on the server only, as plain Node.
  serverExternalPackages: ["web-push"],
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    // The alert service worker must never be cached, or phones keep an old copy.
    return [
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
