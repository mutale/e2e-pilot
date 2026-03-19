import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Exclude Playwright test files from Next.js compilation
  typescript: {
    ignoreBuildErrors: false,
  },
  async rewrites() {
    return [
      { source: "/block/:path*", destination: "/" },
    ];
  },
};

export default nextConfig;
