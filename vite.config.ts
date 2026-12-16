import { defineConfig } from "vitest/config";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { lmsUrl } from "./dev/discover.ts";

// In development the Vite server stands in for the Caddy container: it
// serves the app and forwards the LMS paths to a server, so the browser only
// ever talks to one origin and CORS never comes into it.
// Point it at a server with LMS_URL=http://host:9000 npm run dev. Without
// LMS_URL it looks for one on the network (LMS discovery), and falls back to
// the mock server's address (npm run mock).
const proxied = ["/jsonrpc.js", "/cometd", "/music", "/contributor", "/imageproxy", "/plugins", "/html"];

export default defineConfig(async ({ command, mode }) => {
  // Only the dev server talks to LMS; builds and tests don't need to look.
  const serving = command === "serve" && mode !== "test" && !process.env.VITEST;
  const lms = serving ? await lmsUrl(process.env.LMS_URL) : process.env.LMS_URL || "http://127.0.0.1:9000";
  return {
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
  };
});
