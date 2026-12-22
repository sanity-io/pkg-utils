Shared config for tsdown

```sh
pnpm add --save-dev @sanity/tsdown-config tsdown
```

## Agent Skill

Install the Agent Skill for this Sanity wrapper from the repository:

```sh
npx skills add sanity-io/pkg-utils --skill sanity-tsdown-config
```

The skill documents this package's defaults and opt-in integrations. For generic tsdown behavior,
install the upstream skill separately with
`npx skills add rolldown/tsdown --skill tsdown`.

Create a `tsdown.config.ts` file with:

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({tsconfig: 'tsconfig.dist.json'})
```

## React Compiler

The same React Compiler feature as `@sanity/pkg-utils` is available. It runs the
[React Compiler](https://react.dev/learn/react-compiler) on the source files before they are
bundled, so published components are memoized automatically. The compiler needs to be
installed separately:

```sh
pnpm add --save-dev oxc-transform-react
```

Then enable it:

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  reactCompiler: true,
})
```

Pass an object to configure the compiler, using the same options as [`babel-plugin-react-compiler`](https://react.dev/reference/react-compiler/configuration):

```ts
export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  reactCompiler: {target: '18'},
})
```

### Transforms (`transform`)

`transform` picks which implementation of the compiler runs:

| `transform`       | Runs                                                                                       | Install                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| `'oxc'` (default) | [`oxc-transform-react`](https://www.npmjs.com/package/oxc-transform-react), the Rust port  | `pnpm add -D oxc-transform-react`                                            |
| `'babel'`         | [`babel-plugin-react-compiler`](https://www.npmjs.com/package/babel-plugin-react-compiler) | `pnpm add -D @rolldown/plugin-babel @babel/core babel-plugin-react-compiler` |

```ts
export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  reactCompiler: {target: '19', transform: 'babel'},
})
```

Good to know about the default `'oxc'` (via `@vitejs/plugin-react`'s [`compiler` option](https://github.com/vitejs/vite-plugin-react/pull/1419)):

- One native pass compiles, strips TypeScript, and lowers JSX. Custom `jsxImportSource`? Opt into `'babel'`.
- Options are the serializable subset: no `logger`, no function-valued `sources`.

`'babel'` runs the reference implementation and covers those cases. It's opt-in: babel never
lands in `node_modules` unless you set `transform: 'babel'` and install the toolchain. Only
the implementation you use needs to be installed — the other one's options simply stay
untyped (no `declare module` stubs needed).

### React Server Components (`reactServer`)

React Server Components refuse to load React Compiler output — `react/compiler-runtime` throws
in the `react-server` environment, since memoization can never pay off for components that
render exactly once. The React team's guidance for libraries that ship compiled code is to
[publish two entrypoints](https://github.com/facebook/react/issues/31702): the compiled one for
the client, and an uncompiled one under the `react-server` export condition.

The `reactServer` option of `reactCompiler` (an option of this config, never forwarded to the
compiler) bakes that pattern in. It's experimental (`@alpha`) and not covered by semver: it can
change behavior or be removed entirely in a minor version.

```ts
export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  reactCompiler: {target: '19', reactServer: true},
})
```

Every entry is built twice from the same source, and the only difference is that React Compiler
auto-memoization is applied to the non-`react-server` output. The uncompiled build lands next to
the compiled one with `.react-server` inserted before the extension (`dist/index.js` ↔
`dist/index.react-server.js`), only the compiled build emits the `.d.ts` files, and — when the
[`exports` feature](#exports) is enabled — every entry export gains a `react-server` condition,
with a `types` condition specified before it (the `.react-server.` files have no declaration
siblings, so the explicit `types` condition points every resolution mode — including consumers
with `react-server` in their `customConditions` — at the compiled build's declarations):

```json
{
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "react-server": "./dist/index.react-server.js",
      "default": "./dist/index.js"
    }
  }
}
```

React Server Components resolve the uncompiled build, everything else (client components, SSR,
plain Node) resolves the compiled one. The `.react-server.` files never become export subpaths of
their own.

Nothing is stripped from either output, so pair `reactServer` with deleting manual
`useMemo`/`useCallback` calls from the source: server components stop paying for memoization
that cannot pay off, and client components get the compiler's finer-grained auto-memoization
instead of the hand-written hooks.

`reactServer` is meant for isomorphic libraries that render in both worlds without a
`'use client'` directive (pure renderers like `@portabletext/react`). Client-only packages that
ship `'use client'` don't need it — they always load through the `default` condition anyway.
Also note the general dual-entrypoint caveat: the two conditions are two module instances, so
module-scope identity (e.g. `createContext`) is not shared between server and client trees —
which is exactly the boundary React draws for such libraries anyway.

#### Compiling the `react-server` build (`experimentalSsrTransform`)

The React Compiler also has an SSR output mode, which doesn't use `react/compiler-runtime`. Set
`experimentalSsrTransform` to run it on the `react-server` build, instead of leaving that build
uncompiled. The `default` build keeps the client output. It's experimental like `reactServer`, off
by default, and named after
[the same option in `@vitejs/plugin-react`](https://github.com/vitejs/vite-plugin-react/pull/1438).

```ts
export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  reactCompiler: {target: '19', reactServer: true, experimentalSsrTransform: true},
})
```

The output assumes that a component renders once and never hydrates:

| Source                                        | `react-server` output |
| --------------------------------------------- | --------------------- |
| `useMemo(() => format(value), [value])`       | `format(value)`       |
| `const [count] = useState(0)`                 | `const count = 0`     |
| `useEffect`, `useLayoutEffect`                | removed               |
| `ref` and event handler props on DOM elements | removed               |

Before you turn it on:

- **It speeds up Server Components, not `react-dom/server`.** Client components never get the SSR
  output, because their server-rendered HTML has to match what the browser hydrates.
- **Interactive components can silently stop being interactive.** Without `'use client'`, a
  component that calls `useState(0)` used to throw in a Server Component. Now it can render as static
  HTML instead. `useState` calls with an initial value that isn't a literal are kept, and still throw.
- **`'use client'` modules are left uncompiled.** When a Server Component imports a `'use client'`
  entry, bundlers use its `react-server` file for server rendering and in the browser, so that file
  has no client memoization either. If such an entry includes other modules that the transform
  changed, the build fails and lists them.
- **Don't call `setState` during render** in these components. The compiler can inline the state and
  leave the setter call behind, which throws a `ReferenceError`. Opt such a component out with
  `'use no memo'`.
- It needs the default `transform: 'oxc'`. `babel-plugin-react-compiler` has no stable release with
  this output mode.

#### Typing the dual config

With `reactServer` the config resolves to two tsdown configs, so the
[isolated declarations annotation](#isolated-declarations) becomes
`satisfies Promise<UserConfig[]>`.

## styled-components

If your package uses `styled-components`, enable the same `styledComponents` transform that `@sanity/pkg-utils` has:

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  styledComponents: true,
})
```

It adds `displayName` (better debugging) and `componentId` (avoids SSR hydration mismatches) to your styled components, and minifies the CSS in tagged template literals.
Unlike `@sanity/pkg-utils` it doesn't require installing `babel-plugin-styled-components`, as it uses [oxc's native port](https://oxc.rs/docs/guide/usage/transformer/plugins.html#styled-components) of the babel plugin.

Pass an object to customize the transform, using the same options as [`babel-plugin-styled-components`](https://styled-components.com/docs/tooling#babel-plugin):

```ts
export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  styledComponents: {namespace: 'my-package'},
})
```

## vanilla-extract

The `vanillaExtract` option was removed in 0.32.0, and setting it now throws.
`@sanity/vanilla-extract-tsdown-plugin` is deprecated and no longer maintained. To keep using
vanilla-extract, append one of its
[bundler integrations](https://vanilla-extract.style/documentation/integrations/vite/), e.g.
`@vanilla-extract/rollup-plugin`, to the `plugins` of the returned config. Don't use
`mergeConfig()` for this: it replaces the `plugins` array, dropping the plugins this config sets up.

```ts
import {defineConfig} from '@sanity/tsdown-config'
import {vanillaExtractPlugin} from '@vanilla-extract/rollup-plugin'

const config = await defineConfig({tsconfig: 'tsconfig.dist.json'})

export default {...config, plugins: [config.plugins, vanillaExtractPlugin()]}
```

The plugin decides how the CSS is emitted and imported; this config no longer adds the
`./bundle.css` export or its Node shim for it. To keep that pattern, move the styles to plain
CSS or CSS modules with the [`css` option](#css), or to Panda CSS with the [`panda` option](#panda).

## panda

`panda: true` enables
[`@sanity/pandacss-tsdown-plugin`](https://github.com/sanity-io/pkg-utils/tree/main/packages/@sanity/pandacss-tsdown-plugin#readme)
for a package styled with [Panda CSS](https://panda-css.com): the build generates Panda's files,
rewrites the style calls it can resolve statically into class names, and extracts the CSS into a
separate stylesheet. It is the library-build counterpart of `@pandacss/vite`, which applications
keep using in their Vite config.

Install the plugin — an optional peer dependency of this config:

```sh
pnpm add --save-dev @sanity/pandacss-tsdown-plugin
```

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  panda: true,
})
```

The Sanity defaults on top of the plugin's own:

- `inject: true` — the entry chunks that use Panda styles get an `import "<pkg>/bundle.css"`
  (a `require()` in CJS output), so consumers' bundlers load the stylesheet.
- `exports: {nodeCompat: true}` — `./bundle.css` is published as a conditional export: the
  `browser` and `style` conditions select the stylesheet, `node` and `default` a no-op JS shim,
  so the import also loads in Node.js. The export is written to `package.json` through this
  config's [`exports`](#exports) generation.
- The CSS syntax is transformed for the configured browsers — `panda.target`, then the top-level
  `target`, and when neither names browsers (e.g. `node20`) the
  [`@sanity/browserslist-config`](https://github.com/sanity-io/browserslist-config#readme)
  browsers. The top-level `target` is read from the final config, so a `target` composed after
  `defineConfig()` with `mergeConfig()` counts too. Browserslist queries like `'defaults'` and
  tsdown's `'baseline-widely-available'` work as well; `lightningcss.targets` wins over
  everything and `target: false` disables the transform.
- `minify` stays off; `transform` stays on (unlike in `@pandacss/vite`).
- `cascadeLayers` defaults to `true`, like in the plugin: the stylesheet keeps Panda's `@layer`
  blocks. Set `panda: {cascadeLayers: false}` to publish it without layers, so consumers can
  override its base styles without also overriding its `:hover`, `:focus-visible` and other
  states — see
  [Cascade layers](https://github.com/sanity-io/pkg-utils/tree/main/packages/@sanity/pandacss-tsdown-plugin#cascade-layers)
  in the plugin README for the trade-offs. Switching this default to `false` is planned for a
  later release of its own, once `@sanity/ui` and `sanity` have adopted the option.

Pass an object to customize, with the same options as the plugin:

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  panda: {minify: true, fileName: 'styles.css'},
})
```

The options are those of the plugin version this config was written against. The peer range
accepts every version of the plugin, so an option can be newer than the plugin that is installed;
the config then fails with the option's name and the upgrade to make (`pnpm add -D
@sanity/pandacss-tsdown-plugin@latest`), rather than letting the plugin ignore the option (an
old plugin would keep the layers `cascadeLayers: false` asks it to remove). Plugin releases from
0.2.0 name their options for this check, and reject the ones they don't have themselves.

Setup reminders, in the package being built:

- `"prepare": "panda codegen"` (from `@pandacss/dev`, recommended but not required) so the
  generated files exist for the editor and the type checker before a build — the plugin
  regenerates them when it builds.
- An `imports` map for the generated directory, e.g. `"#styled-system/*": "./styled-system/*/index.js"`,
  matching `importMap` in `panda.config.ts`.
- Leave `package.json#sideEffects` alone — the build writes it from the emitted CSS and the
  entries that import it (see [sideEffects](#sideeffects)).

See the plugin README for the full behavior (sources, codegen, the limits of the transform,
watch mode) and the options reference.

## css

tsdown's experimental [`css` option](https://tsdown.dev/options/css) enables the `@tsdown/css`
pipeline for plain CSS, CSS modules, preprocessors, and Lightning CSS / PostCSS. Install
[`@tsdown/css`](https://www.npmjs.com/package/@tsdown/css) in the project first — it is an
optional peer dependency:

```sh
pnpm add --save-dev @tsdown/css
```

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  css: {
    modules: {localsConvention: 'camelCase'},
  },
})
```

The options are `@tsdown/css`'s, plus an `exports` option this config implements on top:

- `exports` defaults to `{nodeCompat: true}`, wiring up the same conditional CSS export pattern:
  the self-referential `import "<pkg>/style.css"`, a no-op `style-css.js` shim with its
  `style-css.d.ts` declaration, and the conditional `"./style.css"` export in `package.json`.
  `@tsdown/css` has no equivalent — its own `inject` emits a relative `import "./style.css"`,
  which throws in runtimes that cannot load `.css` files. Set `exports: true` for a plain
  (browser-only) CSS export, or `exports: false` to fall back to the relative injection.
- `minify` is not enabled unless you set `minify: true`. Browserless CSS syntax lowering targets
  fall back to `@sanity/browserslist-config` — exactly as described for `panda` above.
- The build also rewrites `package.json#sideEffects` to the exact CSS file and the JS entries
  that import it — see [sideEffects](#sideeffects).

See the
[`InlineConfig.css`](https://tsdown.dev/reference/api/Interface.InlineConfig#css) API reference
for the full option surface.

## sideEffects

After every build this config rewrites `package.json#sideEffects` from the files the build
actually produced:

- every emitted `.css` asset
- vanilla-extract-style `.css.js` / `.css.cjs` / `.css.mjs` chunks (not the `*-css.js` Node
  shims this config emits for conditional CSS exports)
- every JS file whose emitted code imports a stylesheet (including the self-referential
  `import "<pkg>/style.css"` injected by `css` / `panda`)

When nothing is side-effectful the field is set to `false`. Exact paths replace hand-maintained
globs like `"*.css"`, so a removed file cannot linger in the allowlist.

```json
{
  "sideEffects": ["./dist/index.js", "./dist/style.css"]
}
```

On by default. Set `sideEffects: false` to leave the field untouched — for packages that need a
hand-maintained allowlist beyond what the CSS pipelines produce:

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  sideEffects: false,
})
```

Skipped in watch mode (rewriting `package.json` would re-trigger the watcher).

The field describes the published files, and only those: rolldown would otherwise also apply it
to the package's own sources (it reads the nearest `package.json#sideEffects` for every module it
bundles, not just for dependencies), so that the build after the one that wrote the field drops
the side-effect-only modules the first build kept, and the output changes from build to build.
This config bundles the sources as if the field were absent — rolldown analyzes each module's
statements, like it does for a package without the field — whether the field is generated or
hand-maintained. Dependencies keep their own `sideEffects` metadata, and an explicit
`treeshake.moduleSideEffects` (through `mergeConfig`) still decides for every module.

### Debugging `sideEffects`

Set `DEBUG=sanity:side-effects` (it also matches `DEBUG=sanity:*` and `DEBUG=*`) to log why each
file is listed, and why each chunk got an injected `style.css` / `bundle.css` import, with the
module chain from an entry down to the CSS import. Shared chunks are flagged, since a
content-hashed chunk in `sideEffects` usually means a non-entry module imports CSS:

```sh
DEBUG=sanity:side-effects tsdown
```

```txt
sanity:side-effects sideEffects of my-package: 3 files
  ./dist/a.js
    reason: imports "my-package/style.css", injected by sanity-css-node-compat: the entry chunk reaches a module with styles
      src/a.ts -> src/button.ts -> src/button.css
  ./dist/perspective-eh9ljwMR.js  [HASHED CHUNK: shared chunk, not an entry]
    reason: imports "some-ui/styles.css", kept from the source
      src/a.ts -> src/perspective.ts -> src/table.ts -> some-ui/styles.css
  ./dist/style.css
    reason: a CSS asset
```

Nothing is logged, and the build is unchanged, when the namespace is not enabled.

## experimental

Options that are not covered by semver: they can change behavior, or be removed, in a minor
version.

### `hoistCssImportsToEntry`

Moves the CSS imports that Rolldown leaves in content-hashed chunks into the entry chunks that
can load them, so those chunks stop being side-effectful and drop out of
[`sideEffects`](#sideeffects). This is what [`@tsdown/css`'s merged
mode](https://tsdown.dev/options/css#merged-mode-default) and Vite's `cssCodeSplit: false` do for
the CSS they bundle, for the CSS imports that stay imports in the output, like
`import "@portabletext/plugin-table/ui/styles.css"`. The source keeps each CSS import next to its
component; only the output changes. Entries keep the CSS imports they already have.

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  experimental: {hoistCssImportsToEntry: true},
})
```

```diff
 // dist/index.js
+import "@portabletext/plugin-table/ui/styles.css"
 import {TablePlugin} from "./TablePlugin-9f2c1b.js"

 // dist/TablePlugin-9f2c1b.js
-import "@portabletext/plugin-table/ui/styles.css"
 export function TablePlugin() {}
```

- Only imports that survive in the output count. A type-only import is erased, so an entry that
  only imports types from a module gains none of its CSS.
- Bare specifiers and relative ones are both moved; a relative specifier is rewritten for the
  entry it moves into. Each entry gets the imports once each.
- Imports reached through a static import go right in front of it, where they would have run.
  Those reached only through a dynamic `import()` go after the entry's last import, however many
  lazy chunks deep: a lazy chunk's styles load with the entry instead of with the lazy chunk, so
  no stylesheet is inserted later on, like with Vite's `cssCodeSplit: false`. The lazy chunks
  drop out of `sideEffects` too.
- The static traversal stops at other entries, which carry their own CSS and load with the
  entry. An entry that only loads through `import()`, directly or from a lazy chunk, gets its
  CSS imports copied into the entry that loads it, and keeps them.
- Where moving an import would change the order stylesheets run in, it stays where it is: when
  the static import that reaches it comes before one of the entry's own CSS imports, such as the
  `bundle.css` import that [`panda`](#panda) injects, and when it runs after another entry's
  styles. Both only happen behind static imports: an entry that only loads such a chunk through
  `import()` still gets a copy, up front. But an entry's lazy CSS would also run wherever another
  entry imports it. When a stylesheet has to run before it there (one the importing entry runs
  later, or one that runs first when a chunk the importing entry loads with `import()` loads,
  however deep), the lazy CSS stays in its chunk, and the importing entry loads it up front after
  its own stylesheets instead. Lazy CSS loaded up front keeps the order the lazy chunks run it in.
- A relative specifier's query or hash (`./theme.css?inline`, `./theme.css#dark`) is kept as
  written, and hoisted imports go after a hashbang and directives such as `"use client"`.
- Imports of external packages are not inspected: a hoisted stylesheet can run before a
  stylesheet that an external package imports itself.
- Only ESM output is rewritten, and a build with inline sourcemaps is left as it is.
- `DEBUG=sanity:side-effects` reports `hoisted by sanity-css-hoist from <chunk>` for each moved
  import, and whether the entry loads that chunk with `import()`. A hashed chunk that keeps a
  CSS import, and so stays listed, says which entry needs it in place.

## dts

tsdown's [`dts` option](https://tsdown.dev/options/dts) is passed through as-is. By default tsdown
auto-detects it from `package.json` (it's enabled when a `types` field or a `types` condition in
`exports` is present). Pass an object to customize how the `.d.ts` files are generated, for example
to use [`tsgo`](https://github.com/microsoft/typescript-go) (the same feature as the `tsgo` option
in `@sanity/pkg-utils`, requires either `typescript` v7 or `@typescript/native-preview` to be
installed — with `typescript` v7 it's enabled automatically):

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  dts: {generator: 'tsgo'},
})
```

## tsdoc

Runs [API Extractor](https://api-extractor.com/) after the build (via tsdown's `build:done` hook)
to check that TSDoc tags are valid and release tags are correct. Off by default — set
`tsdoc: true` to enable, or pass an options object to customize rules and custom tags:

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  tsdoc: true,
})
```

```ts
export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  tsdoc: {
    rules: {
      // do not require internal members to be prefixed with `_`
      'ae-internal-missing-underscore': 'off',
    },
  },
})
```

The check runs against every entry `.d.ts` / `.d.mts` / `.d.cts` file the build emitted. API
Extractor is loaded only when that hook runs (or when you import the programmatic API), so
enabling `tsdoc` does not pull those dependencies into the root `@sanity/tsdown-config` entry.

It is also available as `checkTsdoc` from `@sanity/tsdown-config/tsdoc` for hosts that want to
run it outside the build:

```ts
import {checkTsdoc} from '@sanity/tsdown-config/tsdoc'
```

## outDir

tsdown's [`outDir` option](https://tsdown.dev/options/output#outdir) is passed through as-is.
When left undefined, tsdown writes to `dist` (the same default as `@sanity/pkg-utils`):

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  outDir: 'lib',
})
```

## clean

tsdown's [`clean` option](https://tsdown.dev/options/cleaning) is passed through as-is. When left
undefined, tsdown defaults to `true` and removes `outDir` (`dist` by default) before each build.

Prefer an **array of folders** over a separate `"clean"` script in `package.json`. That way
`tsdown` / `pnpm build` clears the directories itself — packages don't need `rimraf`, a `clean`
script, or `prebuild` / `run-s clean build` wiring:

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  // Instead of `"clean": "rimraf dist coverage"` (and running it before build):
  clean: ['dist', 'coverage'],
})
```

A `string[]` replaces tsdown's default (`true` → clean `outDir`), so include `outDir` (usually
`'dist'`) in the array when you still want it cleaned alongside other folders. Pass `false` to
skip cleaning entirely.

## Isolated declarations

If you're using the [`@sanity/tsconfig/isolated-declarations`](https://github.com/sanity-io/pkg-utils/tree/main/packages/@sanity/tsconfig#isolated-declarations-tsconfigjson)
preset — which makes tsdown generate the `.d.ts` files with oxc's fast isolated declarations
transform — annotate the default export of `tsdown.config.ts` with `satisfies Promise<UserConfig>`:

```ts
import {defineConfig} from '@sanity/tsdown-config'
import type {UserConfig} from 'tsdown'

export default defineConfig() satisfies Promise<UserConfig>
```

Without the annotation, type-checking `tsdown.config.ts` with the `@sanity/tsconfig` presets (they
enable `declaration`) fails with TS2883 in pnpm projects: the inferred type of the default export
can only be named through `@sanity/tsdown-config`'s own copy of `tsdown`, which isn't portable.
`satisfies Promise<UserConfig>` names the type through your own `tsdown` dependency instead.
With [`reactCompiler.reactServer`](#react-server-components-reactserver) the config resolves to
two tsdown configs, so the annotation becomes `satisfies Promise<UserConfig[]>`.

Keep the `isolated-declarations` preset scoped to the tsconfig that tsdown builds with (e.g. a
`tsconfig.dist.json` that only includes `./src`). If `isolatedDeclarations` covers
`tsdown.config.ts` itself, the default export can't be inferred at all (TS9037), and the config has
to move into an explicitly annotated variable instead:

```ts
import {defineConfig} from '@sanity/tsdown-config'
import type {UserConfig} from 'tsdown'

const config: Promise<UserConfig> = defineConfig()

export default config
```

## define

tsdown's `define` option is also passed through as-is. It replaces global identifiers with constant
expressions at build time (the same feature as the `define` option in `@sanity/pkg-utils`):

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  define: {'process.env.NODE_ENV': JSON.stringify('production')},
})
```

## sourcemap

tsdown's [`sourcemap` option](https://tsdown.dev/options/output#sourcemap) is forwarded with a
`true` default (the same as `@sanity/pkg-utils`). tsdown itself defaults to `false` and does not
read `sourceMap` from the tsconfig:

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  sourcemap: false,
})
```

## minify

@sanity/tsdown-config sets tsdown's [`minify` option](https://tsdown.dev/options/output#minify) to compression
only, with function and class names preserved:

```ts
{
  compress: {keepNames: {function: true, class: true}},
  mangle: false,
  codegen: false,
}
```

Consumers' production builds minify `node_modules` again anyway, so mangling identifiers or
stripping whitespace in the published dist would not shrink final app bundles - it would only
hurt debuggability. The compress pass still applies constant folding and dead code elimination
(e.g. evaluating [`define`](#define)d branches away), and `keepNames` stops it from stripping
otherwise-unreferenced function/class names such as the inner name in
`forwardRef(function Button(…) {…})`. React DevTools reads that name via `Function.name` - the
tree-shakeable alternative to a top-level `Button.displayName = '…'` assignment, which is a side
effect that pins unused components into consumer bundles
([sanity-io/ui#2435](https://github.com/sanity-io/ui/pull/2435)). Names stripped at publish time
are unrecoverable in userland, while keeping them costs a fraction of a kilobyte.

Override it by merging over the returned config, like [everything else](#everything-else-mergeconfig):

```ts
import {defineConfig} from '@sanity/tsdown-config'
import {mergeConfig} from 'tsdown'

export default mergeConfig(await defineConfig({tsconfig: 'tsconfig.dist.json'}), {
  // e.g. drop the names again for the smallest possible dist:
  minify: {compress: true},
})
```

## deps

tsdown's [`deps` option](https://tsdown.dev/options/dependencies) is forwarded. When `platform` is
`'neutral'` (the default), `neverBundle` always includes `/^node:/` so node built-ins stay
external, and userland `neverBundle` entries are appended rather than replacing that default
(tsdown's `mergeConfig` would replace the array):

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  // Resulting neverBundle: [/^node:/, /^my-package(\/|$)/]
  deps: {neverBundle: [/^my-package(\/|$)/]},
})
```

`'neutral'` also restores `inputOptions.resolve.mainFields: ['module', 'main']` for inlined
dependencies that ship no `exports` map. Prefer it over `'node'` for packages that also run in
the browser - `'node'` makes CommonJS-interop emit a module-scope
`createRequire(import.meta.url)` for inlined CJS deps, which crashes browser-bundled consumers.

## target

tsdown's [`target` option](https://tsdown.dev/options/target) is also passed through as-is. It
downlevels JS syntax for the given runtimes (esbuild-style target strings), and doubles as the
default CSS syntax lowering target when `panda` or `css` is enabled
(browserless targets like `node20` don't affect the CSS - it falls back to
`@sanity/browserslist-config`):

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  target: ['chrome90', 'safari16'],
})
```

## exports

tsdown's [`exports` option](https://tsdown.dev/options/package-exports) is forwarded with
different defaults, suited for publishing Sanity libraries:

- `enabled: true` - the `exports` map in `package.json` is generated on every build, whether
  `CI` is set or not. Gating on `'local-only'`/`'ci-only'` surprised environments like Cursor
  Cloud that set `CI=true` without intending to skip `package.json` rewrites, and
- `devExports: true` when pnpm is detected - the local `exports` map points at the source files
  (so monorepo siblings and editors resolve them directly), while `publishConfig.exports` receives
  the built files. This default is omitted for other or unknown package managers because they do
  not all reliably apply `publishConfig.exports` when publishing.

Userland values apply with tsdown's `mergeConfig` semantics: an object deep-merges over the
defaults (so individual fields can be overridden), while any other value - `false` to disable
exports generation, or a bare CI condition (`'ci-only'`/`'local-only'`) - replaces them entirely:

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  exports: {all: true},
})
```

The package-manager detection behind the `devExports` default only runs when that default can
still apply - it is skipped when the userland value replaces the defaults (`false`, `true`, a
bare CI condition) or sets `devExports` explicitly, so those configs behave identically across
package managers without any filesystem probing.

## cwd

tsdown's `cwd` option is forwarded as-is, and also used for the package-manager detection behind
the [`exports`](#exports) `devExports` default (instead of `process.cwd()`). Config files can
leave it unset; set it when driving builds programmatically for a package in another directory,
e.g. from a monorepo script or a tool composing this config:

```ts
import {defineConfig} from '@sanity/tsdown-config'

const config = await defineConfig({
  cwd: '/path/to/package',
  tsconfig: 'tsconfig.dist.json',
})
```

## bundleAnalyzer

Enables Rolldown's experimental
[`bundleAnalyzerPlugin`](https://rolldown.rs/builtin-plugins/bundle-analyzer) to emit a report of
what the package itself bundles — chunks, modules, dependency chains — next to the build output.
The plugin is currently experimental (exported from `rolldown/experimental`); this option is
`@alpha` to match.

Analysis adds work to the build, so the option stays off by default. Typical usage is an
env-gated opt-in so everyday `pnpm build` / publish is unchanged:

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  bundleAnalyzer: process.env.ENABLE_BUNDLE_ANALYZER === 'true',
})
```

`true` selects `format: 'md'` — an LLM-friendly markdown report (`analyze-data.md` in `outDir`)
— rather than the plugin's own `'json'` default. Pass an object to customize:

```ts
export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  bundleAnalyzer: {
    format: 'json',
    fileName: 'bundle-analysis.json',
  },
})
```

The report is **not** a publishable artifact. Exclude it from `package.json` `files` so an
accidental analyze build cannot ship it:

```json
{
  "files": ["dist", "!dist/analyze-data.md"]
}
```

With [`reactCompiler.reactServer`](#react-server-components-reactserver) only the compiled
(`default`) variant is analyzed — the `react-server` variant skips it so the two parallel
builds don't overwrite one report in the shared `outDir`.

## checks

Rolldown's [`checks.circularDependency`](https://rolldown.rs/reference/InputOptions.checks#circulardependency)
warning is enabled by default (Rolldown itself defaults it to `false`). Circular imports inflate
bundle size and can cause execution-order issues, so library builds surface them as warnings.
Cycles that only exist between declaration files are filtered out - see
[`suppressWarnings`](#suppresswarnings).

To turn the warning off, merge over the returned config:

```ts
import {defineConfig} from '@sanity/tsdown-config'
import {mergeConfig} from 'tsdown'

export default mergeConfig(await defineConfig({tsconfig: 'tsconfig.dist.json'}), {
  checks: {circularDependency: false},
})
```

## suppressWarnings

The `checks.circularDependency` check above also applies to the declaration bundling pass, where
it reports cycles between the emitted `.d.ts` modules. Those imports are type-only and erased at
runtime, so the cycles carry none of the hazards the check exists to surface - and they're
unavoidable for mutually referencing public types, e.g. a `DocumentNode` whose `fields` are
`FieldNode`s that point back at their `parent` document. In
[sanity-io/sanity#13753](https://github.com/sanity-io/sanity/pull/13753) 109 of 136 cycle
warnings were declaration-only, drowning out the 27 real ones.

So `defineConfig` sets tsdown's `suppressWarnings` to drop `CIRCULAR_DEPENDENCY` warnings whose
**entire** cycle consists of declaration files (`.d.ts`/`.d.mts`/`.d.cts`). A cycle that includes
even one runtime module still warns.

Adding your own suppressions - strings (matched with `includes`), regular expressions (matched
with `test`), or a predicate - goes through the `suppressWarnings` option, which is OR'd with the
built-in one rather than replacing it:

```ts
import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  suppressWarnings: [/EMPTY_BUNDLE/, 'node_modules/some-dep'],
})
```

Suppression happens before `failOnWarn` turns warnings into errors, so a suppressed warning never
fails the build. To drop the built-in suppression instead of adding to it, merge over the returned
config - `mergeConfig` replaces functions:

```ts
import {defineConfig} from '@sanity/tsdown-config'
import {mergeConfig} from 'tsdown'

export default mergeConfig(await defineConfig({tsconfig: 'tsconfig.dist.json'}), {
  // Restores every warning, including the declaration-only cycles
  suppressWarnings: () => false,
})
```

## Everything else: `mergeConfig`

`defineConfig` deliberately only exposes options you're likely to change. For anything else, merge
tsdown options over the returned config with tsdown's own `mergeConfig` - `defineConfig` returns a
promise, so `await` it first:

```ts
import {defineConfig} from '@sanity/tsdown-config'
import {mergeConfig} from 'tsdown'

export default mergeConfig(await defineConfig({tsconfig: 'tsconfig.dist.json'}), {
  // Any tsdown option, e.g. opting out of hashed chunk filenames:
  hash: false,
})
```

## Programmatic composition

`defineConfig()` output is a `mergeConfig`-safe base, and that is a supported contract - tools
like `@sanity/pkg-utils` compose their own opinions over it programmatically. `mergeConfig`
applies with tsdown's semantics:

- `plugins` (top-level, `inputOptions`, `outputOptions`) are **appended**, so layering your own
  plugins never clobbers the ones this config sets up (React Compiler, bundle analyzer),
- plain objects deep-merge over the defaults (e.g. `minify: {mangle: true}` keeps the
  `compress`/`codegen` defaults), and
- scalars and non-plugin arrays replace (e.g. `publint: false`, `format: ['esm']`).

Combined with [`cwd`](#cwd), a host can resolve a package-specific config without touching
`process.cwd()`:

```ts
import {defineConfig} from '@sanity/tsdown-config'
import {build, mergeConfig} from 'tsdown'

const config = mergeConfig(await defineConfig({cwd, tsconfig: 'tsconfig.dist.json'}), {
  // the host's own opinions, e.g. computed targets or extra plugins
})

await build({...config, config: false})
```
