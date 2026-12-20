import type { NextConfig } from "next";

// cacheComponents is left off on purpose: almost every page here depends on the
// signed-in user, and keeping hidden routes alive would also keep the camera on.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
