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
    // Inline the Vue SFC styles into the chunk that carries the component.
    //
    // A lib-mode build extracts an SFC's <style> block into a .css asset that
    // nothing imports, so a consumer who imports the plugin would get a
    // silently unstyled renderer. Injecting the CSS from the chunk itself
    // keeps the package a single import with no stylesheet for the host to
    // remember.
    //
    // relativeCSSInjection injects per chunk, into only those chunks that
    // imported CSS, so the DOM-free entry points (./meta and ./headless, the
    // ones a CLI loads) stay free of any reference to `document`. The
    // plugin's injected code is itself guarded by a `typeof document`
    // check, so importing a component module under Node is harmless.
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
    lib: { entry: entries, formats: ["es"] },
    rollupOptions: {
      // Nothing a consumer supplies gets bundled in.
      external: (id) => !id.startsWith(".") && !path.isAbsolute(id),
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "[name]-[hash].js",
      },
    },
  },
  test: { include: ["tests/**/*.test.ts"] },
});
