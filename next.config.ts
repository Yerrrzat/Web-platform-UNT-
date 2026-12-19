import type { NextConfig } from "next";

/** Scripts are not limited here: Next.js and the Python panel need inline scripts and WebAssembly. */
const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // links with one-time tokens must not leak to other sites
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // browsers ignore it over plain http
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  // admin import uploads a version file with its images (each image up to 2 MB)
  experimental: { serverActions: { bodySizeLimit: "25mb" } },
  // images of the test content are read from disk by /api/media
  outputFileTracingIncludes: {
    "/api/media/[file]": ["./content/media/**"],
  },
};

export default nextConfig;
