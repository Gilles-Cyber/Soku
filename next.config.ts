import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Photos d'élèves / logos ≤ 2 Mo (vérifié côté serveur) + marge multipart.
      bodySizeLimit: "2200kb",
    },
  },
};

export default nextConfig;
