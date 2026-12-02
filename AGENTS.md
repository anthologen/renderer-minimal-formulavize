# AGENTS.md

Design notes for `@formulavize/renderer-minimal-formulavize`.

## Project overview

A formulavize renderer that draws a compiled fiz `Dag` as a plain-text summary.
Extracted from `editor-formulavize`'s `src/renderers/minExample/` with its
history intact.

**Its primary job is to be the reference implementation** of
`@formulavize/renderer-api-formulavize`. Someone writing a renderer copies this
package. That gives it an unusual constraint: **keep it minimal on purpose.**
Before adding anything here, ask whether a person reading this package to learn
the contract would be helped or distracted by it. Features belong in a real
renderer; this one demonstrates the contract.

It is also the package to change when the contract itself gains something that
every renderer should show — it should stay the most complete _illustration_ of
the contract while remaining the smallest _implementation_ of it.

## Setup

Node >= 26, pnpm >= 12.

```sh
pnpm install
```

## Build and test commands

```sh
pnpm build         # run-s build:js build:types
pnpm build:js      # vite build (lib mode) -> dist/*.js
pnpm build:types   # vue-tsc -p tsconfig.build.json -> dist/*.d.ts
pnpm test          # vitest run
pnpm test:format   # prettier . --check
pnpm all           # run-s build test
```

## Architecture

Four source files, one per piece of the contract:

| File                         | Holds                                                                                           |
| ---------------------------- | ----------------------------------------------------------------------------------------------- |
| `meta.ts`                    | `minimalRendererMeta: RendererDescriptor` + `MINIMAL_RENDERER_NAME`, including `renderHeadless` |
| `index.ts`                   | `minimalPlugin: RendererPlugin` — the descriptor plus the component                             |
| `minimalExport.ts`           | `makeDagSummaryText(dag)`, shared by the component and the headless path                        |
| `MinimalExampleRenderer.vue` | The drawing component, implementing `IRenderer`                                                 |

### Load-bearing details

- **`renderHeadless` is in `meta.ts`, not a separate `headless.ts`.** That is
  only correct because producing this renderer's output needs no DOM. A renderer
  that needs a DOM shim for its headless path must keep it in a module the
  browser entry never imports — see the Cytoscape renderer's `headless.ts`.
  Do not move this one as a matter of symmetry; the asymmetry is the lesson.
- **`makeDagSummaryText` is shared deliberately.** The component's download path
  and `renderHeadless` must produce identical bytes. Inlining it into either one
  would let an app export and a CLI export drift.
- **No `completions`.** This renderer intentionally declares none, so it
  demonstrates what a renderer with no style vocabulary looks like. Do not add
  completions here just because the contract has a slot for them.
- **The `index.ts` / `meta.ts` split is the point.** `./meta` must stay free of
  the Vue component, because a headless caller imports it and loading a
  component would drag a browser rendering stack into a CLI.

## Package boundary

- `vue`, `@formulavize/renderer-api-formulavize` and
  `@formulavize/compiler-frontend-fiz` are **peerDependencies** so the host
  supplies exactly one copy of each. Two copies of the compiler frontend would
  make `Dag` two unrelated types. They are devDependencies too, so the build and
  tests resolve locally.
- `vue` is an **optional** peer, because `./meta` does not need it and that is
  the whole surface a node-side consumer such as `cli-formulavize` touches: it
  would otherwise have to install Vue to write a text summary in a terminal.
  Unlike `renderer-api-formulavize`, where `vue` is reached only by an
  `import type`, the `.` entry here really does need it at runtime —
  `MinimalExampleRenderer.vue` imports it to run. So an app that imports `.`
  without Vue installed fails when it loads the component rather than warning
  at install time. That is the intended trade.
- `file-saver` is a real dependency: it is this renderer's own business how it
  hands the user a file.
- Nothing here imports from the editor. A renderer that needs something from its
  host has found a gap in the contract — add it to
  `renderer-api-formulavize` instead.

## Build details

`vite.config.ts` builds in lib mode with **every `src/**/*.ts` as its own
entry**, so `dist/` mirrors `src/` 1:1 and the package's `"./*"` wildcard
subpath export resolves without per-module bookkeeping. `external` rejects
anything that is not a relative or absolute path, so no dependency or peer is
ever bundled in.

Types come from `vue-tsc`, not `tsc` — plain `tsc` cannot read a `.vue` file.
It emits `MinimalExampleRenderer.vue.d.ts`, which is what `dist/index.d.ts`
resolves its component import against.

### Inlining the SFC styles

A lib-mode build extracts an SFC's `<style>` block into a `.css` asset that
nothing imports, so a consumer would get a **silently unstyled** renderer.
`vite-plugin-css-injected-by-js` in `vite.config.ts` folds that CSS back into
the chunk that carries the component and drops the asset. This replaced a
hand-rolled `inlineSfcStyles` plugin; the output is byte-identical apart from a
stray `/*$vite$:1*/` marker the plugin strips.

`relativeCSSInjection: true` is what makes it inject per chunk, into only the
chunks that imported CSS. That is deliberate: it keeps `dist/meta.js` — the
entry a CLI loads — free of any reference to `document`. The plugin's injected
code is itself guarded by `typeof document != "undefined"` and wrapped in a
try/catch, and because it only injects the CSS a chunk actually imported, no
de-duplication marker is needed; the `attributes` option only labels the
`<style>` tag for debuggability. The plugin logs that it overrides
`build.cssCodeSplit` to `true`; that is required by relative injection and is
expected. **If you add a second SFC, re-check that the DOM-free entry points
stayed DOM-free** (`grep document dist/meta.js` should find nothing).

## Testing instructions

`tests/unit/*.test.ts`, run by vitest. Tests import this package's own source
through the `src/*` alias (`src/meta`), and compile fixtures with the real
`Compiler` from `@formulavize/compiler-frontend-fiz/driver` rather than building
a `Dag` by hand.

## Commit and PR guidelines

Conventional commits; they feed release-please, which opens the version-bump PR.

## Publishing

Manual:

```sh
pnpm install && pnpm build && pnpm test
pnpm publish --access public
```

`@formulavize/renderer-api-formulavize` must be published **before** this
package, since this one peer-depends on it. Consumers resolve from the registry,
not a workspace link, so local edits are invisible to the editor until a
publish.
