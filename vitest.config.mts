/**
 * @file Vitest config. Maps the @ alias and the server-only test stub.
 */

import path from "node:path";

import { defineConfig } from "vitest/config";

const root = import.meta.dirname;

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./src/test/dom-setup.ts"],
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "scripts/**/*.test.ts"],
    server: {
      deps: {
        inline: [/@x402\//],
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(root, "src"),
      "server-only": path.resolve(root, "src/test/server-only.ts"),
      "next/server": path.resolve(root, "node_modules/next/server.js"),
    },
  },
});
