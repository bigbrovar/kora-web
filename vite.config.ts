import { defineConfig } from "vitest/config";
import { svelte } from "@sveltejs/vite-plugin-svelte";

// In development the Vite server stands in for the Caddy container: it
// serves the app and forwards the LMS paths to a server, so the browser only
// ever talks to one origin and CORS never comes into it.
// Point it at a real server with LMS_URL=http://host:9000 npm run dev,
// or leave it unset and run the mock server (npm run mock).
const lms = process.env.LMS_URL || "http://127.0.0.1:9000";
const proxied = ["/jsonrpc.js", "/cometd", "/music", "/contributor", "/imageproxy", "/plugins", "/html"];

export default defineConfig({
  plugins: [svelte()],
  server: {
    proxy: Object.fromEntries(proxied.map((path) => [path, { target: lms, changeOrigin: true }])),
  },
  build: {
    target: "es2022",
  },
  test: {
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/global-setup.ts"],
    testTimeout: 15000,
  },
});
