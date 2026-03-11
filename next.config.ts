import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Exclude Playwright test files from Next.js compilation
  typescript: {
    ignoreBuildErrors: false,
  },
};

export default nextConfig;
