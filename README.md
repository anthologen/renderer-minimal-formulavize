# @formulavize/renderer-minimal-formulavize

A minimal [formulavize](https://github.com/formulavize/editor-formulavize)
renderer that draws a compiled fiz `Dag` as a plain-text summary.

This renderer is deliberately small because it serves as a **worked reference
implementation** of the renderer interface
[`@formulavize/renderer-api-formulavize`](https://github.com/formulavize/renderer-api-formulavize).

Select it in a recipe with a renderer directive:

```
^minimal{ }

x = f()
y = g(x)
```

## Install

```sh
pnpm add @formulavize/renderer-minimal-formulavize
```

`vue`, `@formulavize/renderer-api-formulavize`, and
`@formulavize/compiler-frontend-fiz` are peer dependencies. This ensures the
host and renderer share the same Vue runtime, `Dag` implementation, and
renderer contract types.

`vue` is an **optional** peer: the drawing component needs it, but `./meta`
does not, so a command line consumer can use the descriptor and its
`renderHeadless` without installing Vue. An app that imports the plugin from
`.` still has to supply it.

## Register it

```ts
import { minimalPlugin } from "@formulavize/renderer-minimal-formulavize";

export const defaultRendererPlugins = [minimalPlugin /*, … */];
```

Simply add the plugin to the list of default renderer plugins.

## The contract, end to end

Four files, each one piece of the contract. Read them in this order.

### `src/meta.ts` — the descriptor

The renderer described as plain data, with no reference to the component that
draws it:

```ts
export const minimalRendererMeta: RendererDescriptor = {
  name: MINIMAL_RENDERER_NAME,         // what '^minimal{ }' matches
  displayName: "Minimal Example Renderer",
  supportedExportFormats: [ExportFormat.TXT],
  renderHeadless: async (dag, options) => { … },
};
```

Two things worth noting:

- **This renderer declares no `completions`.** This is what a renderer with no
  style vocabulary of its own looks like — the editor simply suggests nothing
  inside its blocks. A renderer that _does_ have a vocabulary states it here.
- **`renderHeadless` lives in this file**, not in a separate entry point,
  because producing text needs no DOM at all. A renderer whose headless path
  needs a DOM shim should keep it in its own module (as the
  [Cytoscape renderer](https://github.com/formulavize/renderer-cytoscape-formulavize)
  does in its `headless.ts`) so nothing browser-only leaks into a CLI.

### `src/index.ts` — the plugin

The descriptor plus the thing that draws:

```ts
export const minimalPlugin: RendererPlugin = {
  ...minimalRendererMeta,
  component: MinimalExampleRenderer,
};
```

The split matters because a headless caller imports `./meta` and never loads
the Vue component, so a renderer's browser dependencies stay out of a CLI.

### `src/minimalExport.ts` — shared output

`makeDagSummaryText(dag)` is used by _both_ the component's download path and
the descriptor's `renderHeadless`, so an export from the app and an export from
the CLI produce byte-identical output. Keeping that logic in one place rather
than in the component is a good practice.

### `src/MinimalExampleRenderer.vue` — the component

Implements `IRenderer`:

| Member            | Does                                         |
| ----------------- | -------------------------------------------- |
| `updateDag(dag)`  | Called when the recipe recompiles            |
| `export(options)` | Writes a file, honouring `FileExportOptions` |

and accepts `RendererProps` (`dag`, `isDark`). Styles live in the SFC's
`<style scoped>` block and are inlined into the published JavaScript, so a
consumer gets a working renderer from the single import above with no
stylesheet to remember.

## Subpaths

Every module is reachable on its own subpath:

```ts
import { minimalPlugin } from "@formulavize/renderer-minimal-formulavize";
import { minimalRendererMeta } from "@formulavize/renderer-minimal-formulavize/meta";
import { makeDagSummaryText } from "@formulavize/renderer-minimal-formulavize/minimalExport";
```

The supported surface is `.` (the plugin) and `./meta` (the descriptor, free of
the component and therefore of the DOM). Use `./meta` from anything that must
not load a browser component.

## Development

```sh
pnpm install
pnpm build         # vite (lib mode) -> dist/, then vue-tsc for .d.ts
pnpm test          # vitest
pnpm test:format   # prettier --check
pnpm all           # build then test
```

Requires Node >= 26 and pnpm >= 12.
