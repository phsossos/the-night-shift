import type { NextConfig } from "next";

// Each game instance owns a WebGL context and a co-op connection: mount effects once.
const nextConfig: NextConfig = { reactStrictMode: false };

export default nextConfig;

// only `next dev` needs the Workers bindings shim; build and start must not depend on it
if (process.env.NODE_ENV === "development") {
  void import("@opennextjs/cloudflare").then((m) => m.initOpenNextCloudflareForDev());
}
