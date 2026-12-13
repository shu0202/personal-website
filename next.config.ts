import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Let phones on the home network use the dev server (e.g. 192.168.0.3:3000).
  // Without this, Next.js blocks the dev scripts and the page never hydrates.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  images: {
    // Cloudinary resizes and compresses the photos, not the Next.js server.
    loader: "custom",
    loaderFile: "./src/lib/cloudinary-loader.ts",
  },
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
