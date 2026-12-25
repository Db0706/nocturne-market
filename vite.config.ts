import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

// @arcium-hq/client (Arcium cluster cipher, GPL-3.0) imports Node's crypto and fs: point those imports, from that
// package only, at small browser shims (src/lib/shims); Anchor's browser build gets the default export it expects.
const SHIMS: Record<string, string> = { crypto: path.resolve(__dirname, "src/lib/shims/node-crypto.ts"), fs: path.resolve(__dirname, "src/lib/shims/node-fs.ts"), "@anchor-lang/core": path.resolve(__dirname, "src/lib/shims/anchor-default.ts") };
const arciumNodeShims = {
  name: "arcium-node-shims", enforce: "pre" as const,
  resolveId(id: string, importer?: string) { return importer && /@arcium-hq[\\/]client/.test(importer) && SHIMS[id] ? SHIMS[id] : null; },
};

// The SDK runs Groth16 proving in the browser (snarkjs) and uses web3.js: both expect Node's Buffer/global.
export default defineConfig({
  plugins: [arciumNodeShims, react()],
  define: { "process.env": {}, global: "globalThis" },
  resolve: { alias: { buffer: "buffer/" } },
  optimizeDeps: { esbuildOptions: { target: "es2022" }, exclude: ["@arcium-hq/client"] },
  build: { target: "es2022", chunkSizeWarningLimit: 4000 },
  server: { port: 5180 },
});
