import { defineConfig } from "vitest/config";
import type { ProxyOptions } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { lmsUrl } from "./dev/discover.ts";

// In development the Vite server stands in for the Caddy container: it
// serves the app and forwards the LMS paths to a server, so the browser only
// ever talks to one origin and CORS never comes into it.
// Point it at a server with LMS_URL=http://host:9000 npm run dev. Without
// LMS_URL it looks for one on the network (LMS discovery), and falls back to
// the mock server's address (npm run mock).
const proxied = ["/jsonrpc.js", "/cometd", "/music", "/contributor", "/imageproxy", "/plugins", "/html"];

// LMS sometimes sends a few stray bytes after a whole answer that says
// "Connection: close" (seen once on an /imageproxy station logo). Node
// reports that as an error just before the answer arrives, Vite's proxy
// answers 502 (the app shows its placeholder picture), and the late answer
// is then written to a finished response. With nobody listening for that
// second error, Node stopped the whole dev server. Listen for it, so one
// bad answer costs one picture, not the session. (Node's lenient parser
// doesn't help: it reports the stray bytes too.)
const tolerateLms: NonNullable<ProxyOptions["configure"]> = (proxy) => {
  proxy.on("proxyReq", (_proxyReq, _req, res) => {
    res.on("error", (err) => console.warn(`  LMS answer cut short: ${err.message}`));
  });
};

export default defineConfig(async ({ command, mode }) => {
  // Only the dev server talks to LMS; builds and tests don't need to look.
  const serving = command === "serve" && mode !== "test" && !process.env.VITEST;
  const lms = serving ? await lmsUrl(process.env.LMS_URL) : process.env.LMS_URL || "http://127.0.0.1:9000";
  return {
    plugins: [svelte()],
    server: {
      proxy: Object.fromEntries(proxied.map((path) => [path, { target: lms, changeOrigin: true, configure: tolerateLms }])),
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
