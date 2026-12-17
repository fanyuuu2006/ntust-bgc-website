import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The browser can place the Next.js badge over a header action in DEV.
  devIndicators: false,
  async headers() {
    return ["/login", "/register", "/forgot-password", "/reset-password", "/verify-email/:path*", "/settings/:path*"]
      .map((source) => ({ source, headers: [{ key: "Referrer-Policy", value: "same-origin" }] }));
  },
};

export default nextConfig;
