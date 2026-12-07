import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // admin import uploads a version file with its images (each image up to 2 MB)
  experimental: { serverActions: { bodySizeLimit: "25mb" } },
  // images of the test content are read from disk by /api/media
  outputFileTracingIncludes: {
    "/api/media/[file]": ["./content/media/**"],
  },
};

export default nextConfig;
