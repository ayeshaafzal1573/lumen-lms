import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Force bundling of packages that Next.js externalizes by default so they
  // work in the Cloudflare Workers runtime (no node_modules at runtime).
  transpilePackages: ['@libsql/client', 'libsql', '@prisma/adapter-libsql'],
  webpack: (config) => {
    // Resolve Prisma's workerd build (wasm-based) for the Cloudflare Workers runtime.
    config.resolve = config.resolve || {};
    config.resolve.conditionNames = Array.from(new Set([...(config.resolve.conditionNames || []), 'workerd', 'edge-light']));
    config.experiments = { ...(config.experiments || {}), asyncWebAssembly: true };
    return config;
  },
  // Never ship readable source to the browser; the client only receives minified bundles.
  productionBrowserSourceMaps: false,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com", pathname: "/**" },
      { protocol: "https", hostname: "randomuser.me", pathname: "/api/portraits/**" },
      { protocol: "https", hostname: "i.ytimg.com", pathname: "/vi/**" },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
