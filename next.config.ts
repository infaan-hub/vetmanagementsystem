import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The original React app linked to slash-suffixed paths (e.g. /visits/, /api/patients/).
  trailingSlash: true,
};

export default nextConfig;
