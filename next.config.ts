import type { NextConfig } from "next";

// Static export so the mockup can be hosted anywhere (S3, any CDN, or a single HTML file).
// Cache Components and Partial Prefetching are not supported with `output: "export"`.
// `npm run build:single` sets DIAGONE_WEBPACK=1: a webpack build with CSS inlined,
// which scripts/build-single-file.mjs then folds into one self-contained HTML page.
const singleFile = process.env.DIAGONE_WEBPACK === "1";

const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  experimental: { inlineCss: singleFile },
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
