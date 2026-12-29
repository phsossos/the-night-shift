import type { NextConfig } from "next";

// Each game instance owns a WebGL context and a co-op connection: mount effects once.
const nextConfig: NextConfig = { reactStrictMode: false };

export default nextConfig;

import('@opennextjs/cloudflare').then(m => m.initOpenNextCloudflareForDev());
