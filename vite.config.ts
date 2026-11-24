import { defineConfig, type Plugin } from "vitest/config";
import { globSync } from "node:fs";
import path from "node:path";
import Vue from "@vitejs/plugin-vue";

/**
 * Inline the Vue SFC styles into the chunk that carries the component.
 *
 * A lib-mode build extracts an SFC's <style> block into a .css asset that
 * nothing imports, so a consumer who imports the plugin would get a silently
 * unstyled renderer. Injecting the CSS from the chunk itself keeps the package
 * a single import with no stylesheet for the host to remember.
 *
 * Only chunks that actually contain an SFC are touched, so the DOM-free entry
 * points (./meta and ./headless, the ones a CLI loads) stay free of any
 * reference to `document`. The injection is also guarded at runtime, so
 * importing a component module under Node is harmless.
 */
function inlineSfcStyles(): Plugin {
  const marker = "data-formulavize-renderer-styles";
  return {
    name: "inline-sfc-styles",
    apply: "build",
    enforce: "post",
    generateBundle(_options, bundle) {
      const css = Object.entries(bundle)
        .filter(
          ([name, output]) => output.type === "asset" && name.endsWith(".css"),
        )
        .map(([name, output]) => {
          delete bundle[name];
          return String((output as { source: string | Uint8Array }).source);
        })
        .join("");
      if (!css) return;
      const inject = [
        `(function(){`,
        `if(typeof document==="undefined")return;`,
        `if(document.querySelector("style[${marker}]"))return;`,
        `var s=document.createElement("style");`,
        `s.setAttribute("${marker}","");`,
        `s.textContent=${JSON.stringify(css)};`,
        `document.head.appendChild(s);`,
        `})();`,
      ].join("");
      for (const output of Object.values(bundle)) {
        if (output.type !== "chunk") continue;
        if (!output.moduleIds.some((id) => id.includes(".vue"))) continue;
        output.code = `${inject}\n${output.code}`;
      }
    },
  };
}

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
  plugins: [Vue(), inlineSfcStyles()],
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
