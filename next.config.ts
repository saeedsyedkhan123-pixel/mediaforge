import type { NextConfig } from "next";

const cobaltInternal = (
  process.env.COBALT_INTERNAL_URL ?? "http://127.0.0.1:9000"
).replace(/\/+$/, "");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  agentRules: false,
  async rewrites() {
    return [
      {
        source: "/cobalt/:path*",
        destination: `${cobaltInternal}/:path*`,
      },
    ];
  },
};

export default nextConfig;
