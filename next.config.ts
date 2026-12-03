import type { NextConfig } from "next";
const config: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  poweredByHeader: false,
  devIndicators: false,
  outputFileTracingRoot: process.cwd(),
  webpack(config) {
    // Avoid writing large compiler caches alongside the office build.
    config.cache = { type: "memory" };
    return config;
  },
};
export default config;
