import { defineConfig } from "vitest/config";
import { globSync } from "node:fs";
import path from "node:path";
import Vue from "@vitejs/plugin-vue";
import cssInjectedByJsPlugin from "vite-plugin-css-injected-by-js";

// Every module under src/ is its own entry so that dist/ mirrors src/ 1:1,
// which is what makes the package's "./*" wildcard subpath export resolve.
// Vue SFCs are reached through the entries that import them rather than being
// entries themselves.
const entries = Object.fromEntries(
  globSync("src/**/*.ts")
    .filter((file) => !file.endsWith(".d.ts"))
    .map((file) => [
      file.slice("src/".length).replace(/\.ts$/, ""),
      path.resolve(import.meta.dirname, file),
    ]),
);

export default defineConfig({
  plugins: [
    Vue(),
    // Folds the SFC's extracted CSS back into the chunk that carries the
    // component, which a lib build otherwise leaves as an asset nothing
    // imports. See "Inlining the SFC styles" in AGENTS.md for why
    // `relativeCSSInjection` is load bearing.
    cssInjectedByJsPlugin({
      relativeCSSInjection: true,
      attributes: { "data-formulavize-renderer-styles": "" },
    }),
  ],
  resolve: {
    alias: { src: path.resolve(import.meta.dirname, "./src") },
  },
  build: {
    target: "esnext",
    minify: false,
    // Vite's lib defaults name these `dist/<entry>.js` on their own, but only
    // because package.json says `"type": "module"`. Without that an ES build
    // would emit `.mjs` and the `./*` subpath export would stop resolving.
    lib: { entry: entries, formats: ["es"] },
    rolldownOptions: {
      // Nothing a consumer supplies gets bundled in.
      external: (id) => !id.startsWith(".") && !path.isAbsolute(id),
    },
  },
  test: { include: ["tests/**/*.test.ts"] },
});
