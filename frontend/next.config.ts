import type { NextConfig } from "next";

// Derive basePath/assetPrefix from env (set by CI for GitHub Pages).
// When BASE_PATH is empty or undefined, no basePath/assetPrefix will be applied.
const derivedBasePath = process.env.BASE_PATH && process.env.BASE_PATH.trim() !== "" ? process.env.BASE_PATH : undefined;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  typedRoutes: true,
  output: "export",
  images: {
    unoptimized: true,
  },
  trailingSlash: true,
  basePath: derivedBasePath,
  assetPrefix: derivedBasePath ? `${derivedBasePath}/` : undefined,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
        ],
      },
      {
        source: "/:path*.wasm",
        headers: [
          { key: "Content-Type", value: "application/wasm" },
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
        ],
      },
    ];
  },
};

export default nextConfig;


