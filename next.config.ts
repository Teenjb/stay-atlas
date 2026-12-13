import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: [
      "photo-1740324351912-b9189685ab1a",
      "photo-1773017825298-eebc95b42089",
      "photo-1754294681773-25c7a42e503b",
      "photo-1664227430717-9a62112984cf",
    ].map((photo) => ({
      protocol: "https" as const,
      hostname: "images.unsplash.com",
      pathname: `/${photo}`,
    })),
  },
};

export default nextConfig;
