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
};

export default nextConfig;


