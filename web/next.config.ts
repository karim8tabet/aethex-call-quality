import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // No cacheComponents / partialPrefetching: every page shows the signed-in user's own data,
  // so nothing can be prerendered. Without them, reading cookies simply renders per request.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
