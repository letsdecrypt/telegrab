import relay from "vite-plugin-relay";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import path from "path";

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
      "@": path.resolve(__dirname, "./src"),
      // ESM wrappers for CJS packages. These use createRequire() to load
      // the CJS modules natively via Node, then re-export as ESM named + default.
      // This avoids Vite 8's ESM-only module runner choking on CJS require().
      "relay-runtime": path.resolve(__dirname, "src/relay/relay-runtime-ssr.ts"),
      "react-relay": path.resolve(__dirname, "src/relay/react-relay-ssr.ts"),
    },
  },
  server: {
    proxy: {
      "/graphql": {
        target: "https://telegrab.o0x0o.cn",
        changeOrigin: true,
        secure: false,
        ws: true,
      },
      "/resource": "https://telegrab.o0x0o.cn",
    },
  },
  ssr: {
    external: ["graphql", "graphql-ws", "graphql-tag"],
  },
});
