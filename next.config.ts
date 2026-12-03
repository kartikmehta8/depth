/**
 * @file Next.js config. Security headers are attached to every response.
 */

import type { NextConfig } from "next";

import { securityHeaderRules } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  headers: securityHeaderRules,
};

export default nextConfig;
