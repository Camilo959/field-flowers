import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Regalo privado (H10): ni las páginas ni los assets se indexan.
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

export default nextConfig;
