import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Component photos are uploaded through server actions. Vercel caps
    // request bodies at 4.5 MB, so keep this just under it.
    serverActions: { bodySizeLimit: "4mb" },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
  },
};

export default nextConfig;
