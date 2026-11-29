import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // images of the test content are read from disk by /api/media
  outputFileTracingIncludes: {
    "/api/media/[file]": ["./content/media/**"],
  },
};

export default nextConfig;
