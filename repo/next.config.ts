import type { NextConfig } from "next";

// Each game instance owns a WebGL context and a co-op connection: mount effects once.
const nextConfig: NextConfig = {
  reactStrictMode: false,

  // Explicitly use repo/ as the Next.js project root.
  // This prevents the parent Vite lockfile from being detected.
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;

// Only next dev needs the Workers bindings shim.
// Build and production start must not depend on it.
if (process.env.NODE_ENV === "development") {
  void import("@opennextjs/cloudflare").then((m) => m.initOpenNextCloudflareForDev());
}