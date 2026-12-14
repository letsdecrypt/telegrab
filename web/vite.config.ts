import relay from "vite-plugin-relay";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import path from "path";

// Dev-only proxy target for the local telegrab backend.
// Override with TELEGRAB_API when the backend runs elsewhere.
const apiTarget = process.env.TELEGRAB_API ?? "http://127.0.0.1:9000";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    tailwindcss(),
    relay,
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
    }),
    react(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  // Internal self-hosted tool over LAN: the initial vendor chunk
  // (React + Relay + router, ~740 kB raw / ~200 kB gzip) is inherent to
  // an SPA and loads instantly on a local network, so the size warning
  // threshold is raised instead of chasing further splitting.
  build: {
    chunkSizeWarningLimit: 800,
  },
  server: {
    proxy: {
      "/graphql": {
        target: apiTarget,
        changeOrigin: true,
        secure: false,
        ws: true,
      },
      "/resource": apiTarget,
    },
  },
});