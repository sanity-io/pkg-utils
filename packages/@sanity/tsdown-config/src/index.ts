import {createRequire} from 'node:module'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import type {PluginOptions as BabelReactCompilerPluginOptions} from 'babel-plugin-react-compiler'
import type {CustomAtRules, TransformOptions as LightningCssTransformOptions} from 'lightningcss'
import type {ReactCompilerOptions as OxcReactCompilerOptions} from 'oxc-transform-react'
import {detect} from 'package-manager-detector/detect'
import type * as RolldownExperimental from 'rolldown/experimental'
import {
  defineConfig as defineTsdownConfig,
  mergeConfig,
  type PackageJsonWithPath,
  type Rolldown,
  type RolldownChunk,
  type TsdownPlugin,
  type UserConfig,
} from 'tsdown'
import type {CssExportsOptions} from './cssExportsOptions.ts'
import {cssHoistPlugin} from './cssHoistPlugin.ts'
import {reactCompilerSsrPlugin} from './reactCompilerSsrPlugin.ts'
import {collectSideEffects, writePackageSideEffects, type SideEffectReason} from './sideEffects.ts'
import {debugSideEffects, reportSideEffects, sideEffectsDebugPlugin} from './sideEffectsDebug.ts'
import {sourceSideEffectsPlugin} from './sourceSideEffects.ts'
import type {PackageTsdocOptions} from './tsdoc/types.ts'

export type {
  PackageTsdocCustomTag,
  PackageTsdocOptions,
  PackageTsdocRuleLevel,
} from './tsdoc/types.ts'

export type {CssExportsOptions} from './cssExportsOptions.ts'

/**
 * Options for the `panda` option — the same options as `@sanity/pandacss-tsdown-plugin`
 * (`cwd`, `configPath`, `outdir` and `transform` from `@pandacss/vite`, `codegen`, `polyfill`
 * and `cascadeLayers`, plus `fileName`, `minify`, `target`, `lightningcss`, `inject`, and `exports`,
 * modeled after the `css` options of `@tsdown/css`), with two Sanity-flavored defaults on top:
 *
 * - `inject` and `exports` default to `true` and `{nodeCompat: true}` (instead of the plugin's
 *   `false` for both), wiring up the conditional CSS export pattern that Sanity libraries ship
 *   with. Set `exports: true` for a plain (browser-only) CSS export, `exports: false` for a
 *   relative CSS import, or `inject: false` to only extract the CSS.
 * - When the effective CSS syntax lowering target (`target`, falling back to the top-level
 *   `target` of the final, resolved config) is undefined or names no browsers (e.g.
 *   `'node20'`, resolved from `engines.node`), the lowering targets are resolved from
 *   `@sanity/browserslist-config` — where the plugin (like `@tsdown/css`) would skip lowering.
 *   A browserslist query in `target` resolves to the browsers it names, and tsdown's
 *   `'baseline-widely-available'` alias to the ones tsdown expands it to. `target: false` stays
 *   the explicit off switch, and a user-provided `lightningcss.targets` wins over the fallback.
 *
 * `minify` is not set, so it stays the plugin's default (`false`, matching `css.minify` in
 * `@tsdown/css`). Set `minify: true` to minify the extracted CSS.
 *
 * The options are declared here rather than imported from the plugin: the plugin is an
 * optional peer, and a declaration file importing types from a package that isn't installed
 * fails every consumer's `skipLibCheck: false` type check (TS2307) — including the consumers
 * that never enable `panda`. `test/panda-options.test.ts` type-checks that the two
 * declarations stay identical.
 * @public
 */
export interface PackagePandaOptions {
  /**
   * The project root the Panda config is discovered from (`panda.config.ts` upward), and the
   * directory its `include`/`exclude` globs are relative to — like `cwd` in `@pandacss/vite`.
   * @defaultValue tsdown's resolved `cwd`
   */
  cwd?: string
  /**
   * An explicit Panda config file, relative to `cwd`, instead of discovering it upward — like
   * `configPath` in `@pandacss/vite`.
   */
  configPath?: string
  /**
   * Run Panda's codegen when a build starts (and after the config reloads in watch mode),
   * writing only the `styled-system` artifacts whose content changed. Set to `false` when
   * codegen is managed elsewhere.
   * @defaultValue true
   */
  codegen?: boolean
  /**
   * Where the codegen artifacts are written, relative to `cwd` — like `outdir` in
   * `@pandacss/vite`.
   * @defaultValue the `outdir` of the Panda config
   */
  outdir?: string
  /**
   * Rewrite the statically resolvable `css()`, `cva()`, pattern and recipe calls of the Panda
   * sources into class names; the others keep their runtime calls, with a warning. On by
   * default — unlike `transform` in `@pandacss/vite`, which defaults to `false` there because
   * applications keep the runtime around. `false` only extracts the CSS.
   * @defaultValue true
   */
  transform?: boolean
  /**
   * Emit the extracted CSS without cascade layers (Panda's `@layer` polyfill). The polyfill
   * appends `:not(#\#)` chains to every selector, raising its specificity so far that consumer
   * CSS can no longer override the library's rules; see `cascadeLayers` instead.
   * @defaultValue the `polyfill` option of the Panda config
   */
  polyfill?: boolean
  /**
   * Keep Panda's cascade layers in the extracted CSS. Set to `false` to remove every `@layer`
   * block and statement, with the rules ordered so that source order gives them the precedence
   * the layers gave them, and every selector left as Panda wrote it. Consumer CSS can then
   * override a base style with a selector at least as specific, loaded after the library's
   * stylesheet, without also overriding the library's more specific `:hover`, `:focus-visible`
   * and other state rules — unlike with layers, where any unlayered consumer rule beats them all.
   * Source order can't reproduce everything layers do: a more specific rule in an earlier layer
   * now beats a later layer (a recipe's base `_hover` style beats its variants and utilities),
   * and `!important` declarations no longer reverse the layer order. Takes precedence over the
   * Panda config's `polyfill`, and cannot be combined with the `polyfill` option.
   * @defaultValue true
   */
  cascadeLayers?: boolean
  /**
   * Name of the emitted CSS file, like `css.fileName` in `@tsdown/css`.
   * @defaultValue "bundle.css"
   */
  fileName?: string
  /**
   * Minify the extracted CSS with `lightningcss`, like `css.minify` in `@tsdown/css`.
   * @defaultValue false
   */
  minify?: boolean
  /**
   * The target environment for CSS syntax lowering: esbuild-style target strings like
   * `'chrome90'`, `'baseline-widely-available'`, browserslist queries, or `false` to disable
   * lowering. Falls back to the top-level `target`, then to `@sanity/browserslist-config` (see
   * above).
   */
  target?: string | string[] | false
  /**
   * Options passed through to `lightningcss`'s `transform()`, like `css.lightningcss` in
   * `@tsdown/css`. `targets` wins over `target`; `unusedSymbols` extends the
   * `--made-with-panda` entry the plugin always removes.
   */
  lightningcss?: Omit<LightningCssTransformOptions<CustomAtRules>, 'filename' | 'code'>
  /**
   * Inject the CSS import into every entry chunk that reaches Panda styles, like `css.inject`
   * in `@tsdown/css`.
   * @defaultValue true
   */
  inject?: boolean
  /**
   * Publish the CSS file as the `"./<fileName>"` export subpath: `true` for a plain export,
   * `{nodeCompat: true}` for the conditional export with the Node-compatible shim, `false` for
   * a relative CSS import instead.
   * @defaultValue `{nodeCompat: true}`
   */
  exports?: boolean | CssExportsOptions
}

/**
 * Options for the `css` option — tsdown's experimental
 * [`css` options](https://tsdown.dev/options/css) from `@tsdown/css` (`splitting`, `fileName`,
 * `target`, `minify`, `lightningcss`, `postcss`, `modules`, `preprocessorOptions`,
 * `transformer`, `inject`), plus an `exports` option this config implements on top. `exports`
 * defaults to `{nodeCompat: true}`, wiring up the conditional CSS export pattern: the
 * self-referential `import "<pkg>/style.css"`, a no-op `style-css.js` shim with a
 * `style-css.d.ts` declaration, and the conditional `"./style.css"` export written to
 * `package.json`. `@tsdown/css` has no equivalent — its `inject` emits a relative
 * `import "./style.css"`, which throws in runtimes that cannot load `.css` files. Set
 * `exports: true` for a plain (browser-only) CSS export, or `exports: false` to fall back to
 * `@tsdown/css`'s relative injection.
 *
 * `minify` is not set, so it stays `@tsdown/css`'s default (`false`). Set `minify: true` to
 * minify the emitted CSS.
 *
 * The CSS syntax lowering target resolves exactly like
 * {@link PackagePandaOptions | `panda`}'s: browserless targets fall back to
 * `@sanity/browserslist-config` through `lightningcss.targets`.
 * @public
 */
export type PackageCssOptions = Exclude<UserConfig['css'], false | undefined> & {
  /**
   * Publish each emitted CSS file as an export subpath of the package, so consumers can
   * `import "<pkg-name>/style.css"` — which is also the specifier `inject` then uses, instead
   * of `@tsdown/css`'s relative path.
   *
   * - `true` declares a plain `"./style.css": "./dist/style.css"` export. Enough for packages
   *   that only ever run in browsers or bundlers.
   * - `{nodeCompat: true}` declares a conditional export instead, whose `browser`/`style`
   *   conditions point at the stylesheet while `node`/`default` point at a no-op JS shim
   *   emitted next to it, with a declaration file for the export's `types` condition. That
   *   keeps the subpath resolvable in runtimes that cannot load `.css` files.
   *
   * @defaultValue `{nodeCompat: true}`
   */
  exports?: boolean | CssExportsOptions
}

/**
 * Options for the `experimental` option. Everything in here is `@alpha`: it is not covered by
 * semver, and can change behavior or be removed entirely in a minor version.
 * @alpha
 */
export interface PackageExperimentalOptions {
  /**
   * Moves the CSS imports that Rolldown left in content-hashed chunks into the entry chunks
   * that can load them, so those chunks stop being side-effectful and drop out of
   * `package.json#sideEffects` — the shape `@tsdown/css`'s merged mode and Vite's
   * `cssCodeSplit: false` give an application, for `tsdown` library output. The source keeps
   * each CSS import next to its component; only the output changes:
   *
   * ```js
   * // before: dist/shared-9f2c.js holds the import, and is listed in `sideEffects`
   * // dist/index.js
   * import {shared} from "./shared-9f2c.js"
   *
   * // after: dist/index.js holds it, and dist/shared-9f2c.js has no CSS import
   * // dist/index.js
   * import "pkg/styles.css"
   * import {shared} from "./shared-9f2c.js"
   * ```
   *
   * What counts:
   *
   * - Only imports that survive in the emitted output. A type-only import that is erased, or an
   *   import Rolldown dropped, reaches nothing, so it gains no CSS it does not load.
   * - Both bare specifiers (`@portabletext/plugin-table/ui/styles.css`) and relative ones. A
   *   relative specifier is rewritten for the entry it moves into, once each. A stylesheet that
   *   `css` emits as a file has no import left to move: that pipeline already injects its import
   *   into every entry.
   * - Static and dynamic imports. Imports reached through a static import go right in front of
   *   it, where they would have run. Those reached only through `import()` go after the entry's
   *   last import: no stylesheet is inserted later, when a lazy chunk loads, as with Vite's
   *   `cssCodeSplit: false`, and the lazy chunks drop out of `sideEffects` too. The static
   *   traversal stops at other entries, which carry their own CSS and load with the entry; an
   *   entry that only loads through `import()`, directly or from a lazy chunk, gets its CSS
   *   imports copied, and keeps them.
   * - Where moving an import would change the order stylesheets run in, it stays put: when the
   *   static import that reaches it comes before one of the entry's own CSS imports (such as the
   *   `bundle.css` import `panda` injects), and when it runs after another entry's styles. Both
   *   only happen behind static imports; an entry that only loads such a chunk through
   *   `import()` still gets a copy, up front. But an entry's lazy CSS would also run wherever
   *   another entry imports it. When a stylesheet has to run before it there (one the importing
   *   entry runs later, or one that runs first when a chunk the importing entry loads with
   *   `import()` loads, however deep), the lazy CSS stays in its chunk, and the importing entry
   *   loads it up front after its own instead. Lazy CSS loaded up front keeps the order the lazy
   *   chunks run it in.
   * - Imports of external packages are not inspected, so a hoisted stylesheet can run before
   *   one that an external package imports itself.
   * - Only ESM output is rewritten, and a build with inline sourcemaps is left as it is.
   * @defaultValue false
   */
  hoistCssImportsToEntry?: boolean
}

/**
 * Options for the `bundleAnalyzer` option — the same options as Rolldown's experimental
 * [`bundleAnalyzerPlugin`](https://rolldown.rs/builtin-plugins/bundle-analyzer)
 * (`fileName`, `format`).
 *
 * When enabled with `true`, defaults to `{format: 'md'}` (an LLM-friendly markdown report)
 * rather than the plugin's own `'json'` default — that's the report Sanity library builds
 * want. Pass `{format: 'json'}` for the structured data file visualizers consume.
 *
 * The report is emitted into `outDir` (`analyze-data.md` by default) and is **not** a
 * publishable artifact. Exclude it from `package.json` `files` (e.g.
 * `"!dist/analyze-data.md"` / `"!lib/analyze-data.md"`) so an accidental analyze build
 * cannot ship it.
 * @public
 * @alpha This option wraps Rolldown's experimental analyzer, whose API may change.
 */
export interface PackageBundleAnalyzerOptions {
  /**
   * The filename used for the emitted analysis asset. The file is written into the same
   * output directory as the rest of the bundle.
   * @defaultValue `'analyze-data.md'` when `format` is `'md'`, `'analyze-data.json'` when
   * `format` is `'json'`
   */
  fileName?: string
  /**
   * `'md'` produces an LLM-friendly markdown report (Quick Summary, largest modules, entry
   * points, dependency chains); `'json'` produces structured data for visualizers.
   * @defaultValue `'md'`
   */
  format?: 'json' | 'md'
}

/**
 * Options for the `styled-components` transform, the same options as `babel-plugin-styled-components`.
 * @public
 */
export interface StyledComponentsOptions {
  /** @defaultValue true */
  displayName?: boolean
  /**
   * @defaultValue []
   * @example ["\@xstyled/styled-components", "\@xstyled/styled-components/*"]
   */
  topLevelImportPaths?: string[]
  /** @defaultValue true */
  ssr?: boolean
  /** @defaultValue false */
  fileName?: boolean
  /** @defaultValue ["index"] */
  meaninglessFileNames?: string[]
  /** @defaultValue true */
  minify?: boolean
  /** @defaultValue false */
  transpileTemplateLiterals?: boolean
  namespace?: string
  /** @defaultValue true */
  pure?: boolean
}

/**
 * The options of this config that both React Compiler implementations share — never
 * forwarded to the compiler itself.
 * @public
 */
export interface ReactCompilerConfigOptions {
  /**
   * Also emit an uncompiled build of every entry (`<name>.react-server.js` next to `<name>.js`),
   * wired to the `react-server` export condition in `package.json`:
   *
   * ```json
   * ".": {
   *   "types": "./dist/index.d.ts",
   *   "react-server": "./dist/index.react-server.js",
   *   "default": "./dist/index.js"
   * }
   * ```
   *
   * React Server Components refuse to load React Compiler output (`react/compiler-runtime`
   * throws in the `react-server` environment), so a library that ships compiled code
   * publishes two entrypoints: the compiled one (the `default` condition) and an uncompiled
   * one (the `react-server` condition) — see
   * https://github.com/facebook/react/issues/31702.
   *
   * Both builds come from the same source, and the only difference is that React Compiler
   * auto-memoization is applied to the non-`react-server` output; nothing is stripped from
   * either output. Pair it with deleting manual `useMemo`/`useCallback` calls from the
   * source: server components stop paying for memoization that can never pay off (they
   * render exactly once), and client components get the compiler's finer-grained
   * memoization instead. To compile the `react-server` build with the compiler's SSR output
   * instead, see {@link ReactCompilerOxcOptions.experimentalSsrTransform}.
   * @defaultValue false
   * @alpha This option is experimental and not covered by semver: it can change behavior or
   * be removed entirely in a minor version.
   */
  reactServer?: boolean
}

// `interface … extends` on purpose, not intersection aliases: an uninstalled peer's type
// import degrades to `any` (skipLibCheck), and in an intersection that `any` would swallow
// the whole `ReactCompilerOptions` union, making every config match the `reactServer: true`
// overload of `defineConfig` (the bug sanity-io/ui had to stub around). Unresolvable
// heritage clauses are dropped instead, leaving each interface's own members (`transform`,
// `reactServer`), so the union keeps discriminating. See `test/optional-peer-types.test.ts`.

/**
 * The `transform: 'babel'` shape: `babel-plugin-react-compiler` (an optional peer dependency)
 * runs the compiler, with its own `PluginOptions` — typed once the package is installed.
 * Install it together with `@rolldown/plugin-babel` and `@babel/core`.
 * @public
 */
export interface ReactCompilerBabelOptions
  extends Partial<BabelReactCompilerPluginOptions>, ReactCompilerConfigOptions {
  /**
   * The reference implementation — for what the Rust port lacks: custom `jsxImportSource`,
   * `logger`, function-valued `sources`.
   */
  transform: 'babel'
}

/**
 * The default `reactCompiler` shape: `oxc-transform-react` (an optional peer dependency) runs
 * the compiler, with its own `ReactCompilerOptions` — the serializable subset of the babel
 * plugin's (no `logger`, no function-valued `sources`), typed once the package is installed.
 * @public
 */
export interface ReactCompilerOxcOptions
  extends OxcReactCompilerOptions, ReactCompilerConfigOptions {
  /**
   * `oxc-transform-react`, the Rust port. Its one native pass also strips TypeScript and
   * lowers JSX (automatic runtime, `react` import source) — opt into `'babel'` for a
   * custom `jsxImportSource`.
   * @defaultValue 'oxc'
   */
  transform?: 'oxc'
  /**
   * Compile the `react-server` build with the React Compiler's `outputMode: 'ssr'`, instead of
   * leaving it uncompiled. Requires {@link ReactCompilerConfigOptions.reactServer}; the
   * `default` build keeps the client output. Named after the same option in
   * `@vitejs/plugin-react`, see https://github.com/vitejs/vite-plugin-react/pull/1438.
   *
   * The SSR output never loads `react/compiler-runtime`. It assumes that components render once
   * and never hydrate: `useMemo`/`useCallback` calls are inlined, `const [count] = useState(0)`
   * becomes `const count = 0`, and effects, refs and event handlers on DOM elements are removed.
   *
   * That makes it unsafe for code that also runs in a browser. `'use client'` modules are left
   * uncompiled, and the build fails if a `'use client'` entry includes a module that the
   * transform changed.
   *
   * Not available with `transform: 'babel'`: `babel-plugin-react-compiler` has no stable
   * release with this output mode.
   * @defaultValue false
   * @alpha This option is experimental and not covered by semver: it can change behavior or
   * be removed entirely in a minor version.
   */
  experimentalSsrTransform?: boolean
}

/**
 * Options for the React Compiler: the compiler's own options, plus `transform` (which
 * implementation runs) and `reactServer` (the dual React Server Components build) — both
 * handled by this config, never forwarded to the compiler.
 * @public
 */
export type ReactCompilerOptions = ReactCompilerBabelOptions | ReactCompilerOxcOptions

/**
 * @public
 */
export interface PackageOptions extends Pick<
  UserConfig,
  'tsconfig' | 'entry' | 'format' | 'dts' | 'define' | 'target' | 'outDir'
> {
  /**
   * @defaultValue 'neutral'
   *
   * When left at `'neutral'` (the default), two resolution tweaks compensate for rolldown's
   * strict neutral defaults: `deps.neverBundle` includes `/^node:/` (node built-ins stay external
   * so neutral does not warn about them as unresolvable; only node runtimes execute those code
   * paths), and `inputOptions.resolve.mainFields` falls back to `['module', 'main']` for inlined
   * dependencies that ship no `exports` map (e.g. `rxjs-etc/operators`). Prefer `'neutral'` over
   * `'node'` for packages that also run in the browser - `'node'` makes CommonJS-interop emit a
   * module-scope `createRequire(import.meta.url)` for inlined CJS deps, which crashes
   * browser-bundled consumers.
   */
  platform?: UserConfig['platform']
  /**
   * The working directory of the build — forwarded to tsdown's own `cwd` option, and also used
   * for the package-manager detection that decides the pnpm-gated `devExports` default of the
   * {@link PackageOptions.exports | `exports`} option (instead of `process.cwd()`).
   *
   * Config files can leave it unset; set it when driving builds programmatically for a package
   * in another directory, e.g. from a monorepo script or a tool composing this config (like
   * `@sanity/pkg-utils`).
   * @defaultValue `process.cwd()`
   */
  cwd?: UserConfig['cwd']
  /**
   * Clean directories before each build. Prefer an array of folders over a separate `"clean"`
   * script in `package.json` (e.g. `rimraf dist coverage`) — tsdown removes them as part of
   * `tsdown` / `pnpm build`, so packages don't need `rimraf`, a `clean` script, or
   * `prebuild`/`run-s clean build` wiring.
   *
   * - `true` (tsdown's default when left undefined) cleans `outDir` (`'dist'` by default)
   * - `false` skips cleaning
   * - a `string[]` replaces that default with the listed paths/globs — include `outDir` (e.g.
   *   `'dist'`) when you still want it cleaned alongside other folders
   *
   * @defaultValue true
   * @example
   * ```ts
   * // Instead of `"clean": "rimraf dist coverage"` in package.json:
   * clean: ['dist', 'coverage']
   * ```
   */
  clean?: UserConfig['clean']
  /**
   * tsdown's `exports` option, with defaults suited for publishing Sanity libraries:
   * `enabled: true` generates the `exports` map on every build, whether `CI` is set or not
   * (GitHub Actions, Cursor Cloud, local shells, …). Relying on `'local-only'`/`'ci-only'`
   * surprised too many environments that set `CI=true` without meaning "don't rewrite
   * package.json". When pnpm is detected, `devExports: true` also keeps the local `exports`
   * map pointing at source files while `publishConfig.exports` receives the built files.
   *
   * Userland values apply with tsdown's `mergeConfig` semantics: an object deep-merges over
   * these defaults (so individual fields can be overridden), while any other value - `false`
   * to disable exports generation, or a bare CI condition (`'ci-only'`/`'local-only'`) -
   * replaces them entirely.
   *
   * The package-manager detection behind the `devExports` default reads from
   * {@link PackageOptions.cwd | `cwd`} and only runs when the default can still apply — it is
   * skipped when the value replaces the defaults (`false`, `true`, a bare CI condition) or
   * sets `devExports` explicitly.
   * @defaultValue `{enabled: true, devExports: true}` for pnpm projects;
   * `{enabled: true}` otherwise.
   */
  exports?: UserConfig['exports']
  /**
   * Whether to generate source map files. The same default as the `sourcemap` option in
   * `@sanity/pkg-utils` - tsdown itself defaults to `false` and does not read `sourceMap` from
   * the tsconfig.
   * @defaultValue true
   */
  sourcemap?: UserConfig['sourcemap']
  /**
   * tsdown's `deps` option. When `platform` is `'neutral'` (the default), `neverBundle` always
   * includes `/^node:/` and userland `neverBundle` entries are appended (tsdown's `mergeConfig`
   * would replace the array). Other `deps` fields pass through as-is.
   */
  deps?: UserConfig['deps']
  /**
   * tsdown's experimental [`css` option](https://tsdown.dev/options/css) (CSS modules,
   * preprocessors, Lightning CSS / PostCSS, inject, etc), with Sanity-flavored defaults and an
   * added `exports` option — requires
   * [`@tsdown/css`](https://www.npmjs.com/package/@tsdown/css) to be installed in the project.
   *
   * By default (`exports: {nodeCompat: true}`) the emitted CSS gets the same
   * conditional CSS export treatment as {@link PackageOptions.panda}: the
   * self-referential `import "<pkg>/style.css"`, a no-op `style-css.js` shim with its
   * `style-css.d.ts` declaration, and the conditional `"./style.css"` export written to
   * `package.json` — see {@link PackageCssOptions}.
   *
   * Safe to combine with {@link PackageOptions.panda}: Panda extracts into `bundle.css` by
   * default, while `@tsdown/css` merges other CSS (including `.module.css`)
   * into `style.css`, so the two pipelines do not collide.
   * @see https://tsdown.dev/reference/api/Interface.InlineConfig#css
   * @alpha
   */
  css?: PackageCssOptions
  /**
   * Enables Rolldown's experimental
   * [`bundleAnalyzerPlugin`](https://rolldown.rs/builtin-plugins/bundle-analyzer)
   * (`rolldown/experimental`) to emit a report of what the package itself bundles — chunks,
   * modules, dependency chains — next to the build output. Pass `true` to use the defaults,
   * or an object to customize.
   *
   * Unlike the plugin's own defaults (`format: 'json'`), `true` selects `format: 'md'`: an
   * LLM-friendly markdown report (`analyze-data.md` in `outDir`). Pass `{format: 'json'}`
   * for the structured data file visualizers consume. Analysis adds work to the build, so
   * this stays off by default — typical usage is an env-gated opt-in:
   *
   * ```ts
   * bundleAnalyzer: process.env.ENABLE_BUNDLE_ANALYZER === 'true'
   * ```
   *
   * The report is **not** a publishable artifact. Exclude it from `package.json` `files`
   * (e.g. `"!dist/analyze-data.md"` / `"!lib/analyze-data.md"`) so an accidental analyze
   * build cannot ship it.
   *
   * With {@link ReactCompilerOptions.reactServer | `reactCompiler.reactServer`}, only the
   * compiled (`default`) variant is analyzed — the `react-server` variant skips it so the
   * two builds don't overwrite one report.
   * @defaultValue false
   * @alpha This option wraps Rolldown's experimental analyzer, whose API may change.
   */
  bundleAnalyzer?: boolean | PackageBundleAnalyzerOptions
  /**
   * Experimental options, not covered by semver — see {@link PackageExperimentalOptions}.
   * @alpha
   */
  experimental?: PackageExperimentalOptions
  /**
   * Runs the React Compiler on the source files before they are bundled, so published
   * components are memoized automatically. Pass `true` to use the defaults, or an options
   * object (e.g. `{target: '18'}`). This is the same feature as the
   * `reactCompiler` option in `@sanity/pkg-utils`.
   *
   * `transform` picks the implementation — `'oxc'` (default, requires `oxc-transform-react`)
   * or `'babel'` (requires `babel-plugin-react-compiler`, `@rolldown/plugin-babel` and
   * `@babel/core`), see {@link ReactCompilerBabelOptions} — and `reactServer` adds the
   * `react-server` build, see {@link ReactCompilerConfigOptions.reactServer}.
   * @defaultValue false
   */
  reactCompiler?: boolean | ReactCompilerOptions
  /**
   * Applies the `styled-components` transform (`displayName`, `componentId`, CSS minification, etc)
   * with the same defaults as the `babel: {styledComponents: true}` option in `@sanity/pkg-utils`.
   * Unlike `@sanity/pkg-utils` it doesn't use `babel-plugin-styled-components`, but oxc's native port of it,
   * so there's no need to install babel dependencies.
   * @defaultValue false
   */
  styledComponents?: boolean | StyledComponentsOptions
  /**
   * Enables `@sanity/pandacss-tsdown-plugin`, the library-build companion of `@pandacss/vite`
   * for [Panda CSS](https://panda-css.com) packages: it loads `panda.config.ts`, rewrites the
   * statically resolvable `css()`/`cva()`/pattern/recipe calls of the sources the config covers
   * into class names (the others keep their runtime calls), and extracts the generated
   * stylesheet into a separate file, lowered with `lightningcss`. CSS is left unminified unless
   * `minify: true` is set, and the lowering targets resolve as described in
   * {@link PackagePandaOptions}. Pass `true` to use the defaults, or an object to customize.
   *
   * Install `@sanity/pandacss-tsdown-plugin`; like `@pandacss/vite`, it brings the Panda
   * compiler and transformer it runs as regular dependencies, while the package keeps its own
   * `@pandacss/dev` for `panda.config.ts` and the `panda` CLI. The plugin runs Panda's codegen
   * when the build starts (writing only the artifacts whose content changed), so the
   * `styled-system` directory matches the config the CSS is extracted with; keep the usual
   * `"prepare": "panda codegen"` script so it also exists for the type checker before a build.
   *
   * By default (`inject: true` with `exports: {nodeCompat: true}`) the plugin also injects the
   * self-referential `import "<pkg>/bundle.css"`, emits a `bundle-css.js` shim, and writes the
   * conditional `"./bundle.css"` export to `package.json`, like {@link PackageOptions.css}
   * does for `style.css`.
   * @alpha
   */
  panda?: boolean | PackagePandaOptions
  /**
   * Runs `@microsoft/api-extractor` after the build (via tsdown's `build:done` hook) to check
   * that TSDoc tags are valid and release tags are correct. Useful for packages consumed by
   * TSDoc-based tooling. Off by default — set `tsdoc: true` to enable, or pass an options
   * object to customize rules and custom tags.
   * @defaultValue false
   */
  tsdoc?: boolean | PackageTsdocOptions
  /**
   * Writes `package.json#sideEffects` after the build from the files the build actually
   * produced: CSS assets, vanilla-extract-style `.css.js` chunks, and every JS file whose
   * emitted code imports a stylesheet (including the self-referential
   * `import "<pkg>/style.css"` this config injects). When nothing is side-effectful the field
   * is set to `false`. Exact paths replace hand-maintained globs like `"*.css"`, so a removed
   * file can never linger in the allowlist the way it did in sanity-io/sanity#16513.
   *
   * On by default. Set `sideEffects: false` to leave `package.json#sideEffects` untouched —
   * for packages that need a hand-maintained allowlist beyond what the CSS pipelines produce
   * (e.g. entry points whose only job is a polyfill side effect).
   *
   * Either way the field describes the published files only. Rolldown would also apply it to
   * the package's own sources (it reads the nearest `package.json#sideEffects` for every
   * module it bundles), so the field one build writes would change the output of the next;
   * this config bundles the sources as if the field were absent instead, and an explicit
   * `treeshake.moduleSideEffects` still decides for every module.
   *
   * Skipped when `outDir` is outside the package directory (e.g. a test that calls `build()`
   * with a temporary `outDir`), since those files are never published.
   *
   * Skipped in watch mode: rewriting `package.json` would re-trigger the watcher. The
   * `react-server` variant of a dual React Server Components build also skips it; the compiled
   * `default` variant owns the write, like it owns `exports` generation.
   * @defaultValue true
   */
  sideEffects?: boolean
  /**
   * tsdown's `suppressWarnings` option: strings (matched with `includes`), regular expressions
   * (matched with `test`), or a predicate that drop build warnings before they're printed — and
   * before `failOnWarn` turns them into errors.
   *
   * Userland values are **added to** the built-in suppression instead of replacing it (which
   * `mergeConfig` would do, since it replaces functions): per-package suppressions can't
   * accidentally undo the declaration-only circular-dependency filter that this config pairs
   * with its `checks.circularDependency` default. This config always suppresses
   * `CIRCULAR_DEPENDENCY` warnings whose entire cycle consists of declaration files
   * (`.d.ts`/`.d.mts`/`.d.cts`) — those come from the declaration bundling pass, where every
   * import is type-only and erased at runtime, so the cycles are harmless and unavoidable for
   * mutually referencing public types (e.g. the schema definition types in `@sanity/types`).
   * Cycles involving a runtime module still warn.
   *
   * To drop the built-in suppression instead of adding to it, merge over the returned config —
   * `mergeConfig(await defineConfig(), {suppressWarnings: () => false})` restores every
   * warning, including the declaration-only cycles.
   * @defaultValue undefined — only the built-in declaration-only cycle suppression applies
   */
  suppressWarnings?: UserConfig['suppressWarnings']
}

/**
 * With `reactCompiler.reactServer` the config resolves to two tsdown configs: the compiled
 * `default` variant and the `react-server` variant.
 * @public
 */
export function defineConfig(
  options: PackageOptions & {reactCompiler: ReactCompilerOptions & {reactServer: true}},
): Promise<UserConfig[]>
/**
 * Without `reactCompiler.reactServer` the config resolves to a single tsdown config.
 * @public
 */
export function defineConfig(
  options: PackageOptions & {reactCompiler: ReactCompilerOptions & {reactServer?: false}},
): Promise<UserConfig>
/**
 * When TypeScript can't tell whether `reactCompiler.reactServer` is set (a widened `boolean`,
 * e.g. through a `ReactCompilerOptions`-typed variable), the config resolves to either shape —
 * check `Array.isArray` on the result.
 * @public
 */
export function defineConfig(
  options: PackageOptions & {reactCompiler: ReactCompilerOptions},
): Promise<UserConfig | UserConfig[]>
/**
 * @public
 */
export function defineConfig(options?: PackageOptions): Promise<UserConfig>
/**
 * @public
 */
export async function defineConfig(
  options: PackageOptions = {},
): Promise<UserConfig | UserConfig[]> {
  if ('vanillaExtract' in options) {
    throw new Error(
      'The `vanillaExtract` option was removed from @sanity/tsdown-config. Append the vanilla-extract bundler plugin to the `plugins` of the returned config instead, see https://github.com/sanity-io/pkg-utils/tree/main/packages/@sanity/tsdown-config#vanilla-extract',
    )
  }
  const reactCompiler = options.reactCompiler ?? false
  if (usesSsrTransform(reactCompiler)) {
    if (reactCompiler.reactServer !== true) {
      throw new Error(
        '`reactCompiler.experimentalSsrTransform` only applies to the `react-server` build, so it needs `reactCompiler: {reactServer: true}`.',
      )
    }
    // JS configs bypass the types. The stable babel plugin ignores `outputMode`, and would emit
    // client output that throws in the `react-server` environment.
    if ((reactCompiler.transform as string | undefined) === 'babel') {
      throw new Error(
        '`reactCompiler.experimentalSsrTransform` is not supported with `transform: "babel"`. Use the default `transform: "oxc"` instead.',
      )
    }
  }
  // `reactCompiler.reactServer` opts into the dual React Server Components build: the same
  // config twice, where the only difference is that React Compiler auto-memoization is applied
  // to the non-`react-server` variant (which `experimentalSsrTransform` compiles for SSR). Both variants build in one `tsdown` run — tsdown builds
  // the configs in parallel, cleans the shared `outDir` once before either variant emits, and
  // runs `exports` generation and `publint` per `package.json` only after every build for that
  // package has finished (so the `react-server` files exist by the time they're validated).
  if (typeof reactCompiler === 'object' && reactCompiler.reactServer === true) {
    return Promise.all([
      resolvePackageConfig(options, 'default'),
      resolvePackageConfig(options, 'react-server'),
    ])
  }
  return resolvePackageConfig(options, 'standalone')
}

/**
 * The build variants {@link defineConfig} produces: the classic single build
 * (`'standalone'`), or — with `reactCompiler.reactServer` — the compiled `'default'` variant
 * and the `'react-server'` variant of the dual React Server Components build.
 */
type PackageConfigVariant = 'standalone' | 'default' | 'react-server'

async function resolvePackageConfig(
  options: PackageOptions,
  variant: PackageConfigVariant,
): Promise<UserConfig> {
  // `tsconfig`, `entry`, `dts`, `define`, `target`, `outDir`, `clean`, `css` and `cwd` are
  // passed through to tsdown as-is. When left undefined, tsdown keeps its default behavior
  // (`tsconfig` is auto-detected from the project, `dts` from `package.json`, `define`
  // replaces nothing, `target` applies no syntax downleveling, `outDir` defaults to `'dist'`,
  // `clean` defaults to `true` — cleaning `outDir` before each build — `css` stays off
  // unless `@tsdown/css` is installed and the option is set, and `cwd` defaults to
  // `process.cwd()`).
  const {entry, tsconfig, define, target, outDir, cwd} = options
  const isReactServer = variant === 'react-server'
  // The `react-server` variant skips d.ts generation (the compiled variant's declarations
  // serve both entries — a `types` condition specified before `react-server` points every
  // resolution mode at them), never cleans (tsdown collects the clean paths of all configs
  // and cleans once, before either variant emits, so the compiled variant's `clean` already
  // covers the run), and skips `publint` (it runs once, from the compiled variant, after
  // both builds finish).
  const dts = isReactServer ? false : options.dts
  const clean = isReactServer ? false : options.clean
  const publint = !isReactServer
  const platform = options.platform ?? 'neutral'
  const sourcemap = options.sourcemap ?? true
  // The React Compiler's client output is what the `react-server` variant exists to avoid: it
  // loads `react/compiler-runtime`, which throws in the `react-server` environment. The SSR
  // output doesn't.
  const reactCompiler =
    isReactServer && !usesSsrTransform(options.reactCompiler)
      ? false
      : (options.reactCompiler ?? false)
  const styledComponents = options.styledComponents ?? false
  // The `react-server` variant skips the analyzer so the two parallel builds don't race on
  // one `analyze-data.md` in the shared `outDir`. The compiled variant is the published
  // client bundle — that's the report worth reading.
  const bundleAnalyzer = isReactServer ? false : (options.bundleAnalyzer ?? false)
  // The `react-server` variant skips TSDoc checking (it emits no `.d.ts` files — the compiled
  // variant's declarations serve both entries), matching how it skips `publint`.
  const tsdoc = isReactServer ? false : (options.tsdoc ?? false)
  // Both dual-build variants rewrite `sideEffects`. tsdown's per-package `done` barrier
  // waits until every format of every variant has emitted before any `build:done` runs, so
  // the outDir scan sees compiled and `.react-server` barrels alike; the write is idempotent.
  const sideEffects = options.sideEffects ?? true
  const report = {gzip: false} as const satisfies UserConfig['report']
  const format = options.format ?? 'esm'
  // When `platform` is `'neutral'`, restore the conventional `module`/`main` fallback that
  // rolldown's strict neutral defaults drop - needed for inlined deps without an `exports` map.
  const inputOptions = {
    // https://github.com/rolldown/rolldown/blob/main/packages/rolldown/src/options/docs/preserve-entry-signatures.md#strict
    preserveEntrySignatures: 'strict',
    experimental: {attachDebugInfo: 'none'},
    ...(platform === 'neutral' && {
      resolve: {mainFields: ['module', 'main']},
    }),
    ...(styledComponents !== false && {
      transform: {
        plugins: {
          styledComponents: {
            // The same defaults as `babel: {styledComponents: true}` in `@sanity/pkg-utils`:
            // `fileName` is unnecessary, as the way we use styled-components in Sanity is usually by wrapping
            // `@sanity/ui` primitives, not declaring new ones like "const Button = styled.button``"
            fileName: false,
            // Native template literals take less space than this transpilation, and unlike
            // `babel-plugin-styled-components`, oxc doesn't add a `@__PURE__` annotation to the
            // transpiled call expression either, so enabling it wouldn't improve tree-shaking
            transpileTemplateLiterals: false,
            // Helps dead code elimination and tree-shaking, although oxc only annotates plain call
            // expressions so far, not tagged template expressions (https://github.com/rollup/rollup/issues/4035)
            pure: true,
            // Disabled, as tsdown tends to be used for npm publishing, while other tooling,
            // like `sanity dev`, `next dev`, etc are used for testing
            cssProp: false,
            ...(typeof styledComponents === 'object' ? styledComponents : {}),
          },
        },
      },
    }),
  } satisfies UserConfig['inputOptions']

  // `neverBundle` is concatenated (not `mergeConfig`'d) so per-package externals add to the
  // `/^node:/` default for `platform: 'neutral'` instead of replacing it. Rolldown's
  // `ExternalOption` array form is `Array<string | RegExp>` only; a function override is composed.
  const userNeverBundle = options.deps?.neverBundle
  const nodeBuiltinExternal = platform === 'neutral' ? /^node:/ : undefined
  const neverBundle: NonNullable<UserConfig['deps']>['neverBundle'] =
    userNeverBundle == null
      ? nodeBuiltinExternal && [nodeBuiltinExternal]
      : nodeBuiltinExternal == null || userNeverBundle === true
        ? userNeverBundle
        : typeof userNeverBundle === 'function'
          ? (id, importer, isResolved) =>
              nodeBuiltinExternal.test(id) || userNeverBundle(id, importer, isResolved)
          : Array.isArray(userNeverBundle)
            ? [nodeBuiltinExternal, ...userNeverBundle]
            : [nodeBuiltinExternal, userNeverBundle]
  const deps: UserConfig['deps'] = {
    resolveDepSubpath: true,
    ...options.deps,
    ...(neverBundle === undefined ? {} : {neverBundle}),
  }

  // `outputOptions` is left to tsdown's defaults - notably chunk filenames keep tsdown's hashed
  // default (unless userland sets `hash`), which prevents chunk/entry filename collisions
  // (https://github.com/sanity-io/ui/issues/2262).
  const plugins: Rolldown.Plugin[] = [
    // The package's own `package.json#sideEffects` (which this config writes from the output,
    // see `createBuildDoneHooks`) must not change how its sources bundle, or the build after
    // the one that wrote the field produces different output.
    sourceSideEffectsPlugin({cwd: cwd ?? process.cwd()}),
  ]
  if (reactCompiler !== false) {
    // Lazy loaded so the toolchain is only paid for when enabled. The compiler package itself
    // (`oxc-transform-react` / `babel-plugin-react-compiler`, per `transform`) resolves from
    // the consumer package — everything babel-flavored is an optional peer dependency.
    const reactCompilerOptions: ReactCompilerOptions = reactCompiler === true ? {} : reactCompiler
    if (reactCompilerOptions.transform === 'babel') {
      // The opt-in reference implementation follows the official tsdown recipe for the React
      // Compiler: https://tsdown.dev/recipes/react-support#enabling-react-compiler
      // The compiler leaves TypeScript and JSX in place for rolldown's own transform.
      const [{default: pluginBabel}, {reactCompilerPreset}] = await Promise.all([
        import('@rolldown/plugin-babel').catch((cause: unknown) => {
          throw new Error(
            '`reactCompiler: {transform: "babel"}` needs `pnpm add -D @rolldown/plugin-babel @babel/core babel-plugin-react-compiler`.',
            {cause},
          )
        }),
        import('@vitejs/plugin-react'),
      ])
      const {
        reactServer: _reactServer,
        transform: _transform,
        ...compilerOptions
      } = reactCompilerOptions
      plugins.push(
        await pluginBabel({
          presets: [reactCompilerPreset(compilerOptions)],
        }),
      )
    } else {
      // The default: `@vitejs/plugin-react`'s `compiler` option — `oxc-transform-react`
      // compiles, strips TypeScript and lowers JSX in one native pass. Only the
      // `vite:react-compiler` plugin is cherry-picked — the rest of the array is Vite-only
      // (Fast Refresh wrapper, dev config). Outside Vite its defaults are what a library
      // build wants: production JSX, sourcemaps, no Fast Refresh. `transform`/`reactServer`
      // are this config's — drop before forwarding.
      const {
        reactServer: _reactServer,
        transform: _transform,
        experimentalSsrTransform: _experimentalSsrTransform,
        ...compilerOptions
      } = reactCompilerOptions
      const {default: pluginReact} = await import('@vitejs/plugin-react')
      const createCompilerPlugin = (experimentalSsrTransform: boolean): Rolldown.Plugin => {
        const compilerPlugin = pluginReact({
          compiler: {...compilerOptions, experimentalSsrTransform},
          // Keep the one-pass transform away from rolldown-plugin-dts' generated `.d.ts` modules
          // (the default include matches them) — it would strip every type, collapsing the
          // bundled declarations to `export {}`. node_modules is restated because a userland
          // `exclude` replaces the plugin's default — with both separators, since plain rolldown
          // (unlike Vite) does not normalize Windows ids to POSIX.
          exclude: [/[\\/]node_modules[\\/]/, RE_DTS_FILE],
        }).find((plugin) => plugin.name === 'vite:react-compiler')
        if (!compilerPlugin) {
          throw new Error(
            '`@vitejs/plugin-react` returned no `vite:react-compiler` plugin — the installed version does not support the default `oxc` implementation of the `reactCompiler` option.',
          )
        }
        // Vite pins its own rolldown minor and types plugin hooks with a required
        // `this.environment`; the compiler plugin only reads it optionally, so it runs as-is
        // under tsdown's rolldown.
        // oxlint-disable-next-line no-unsafe-type-assertion
        return compilerPlugin as Rolldown.Plugin
      }
      plugins.push(
        isReactServer
          ? reactCompilerSsrPlugin({cwd: cwd ?? process.cwd(), createCompilerPlugin})
          : createCompilerPlugin(false),
      )
    }
  }
  if (options.panda) {
    const panda = options.panda === true ? {} : options.panda
    // Each CSS pipeline emits its own stylesheet and claims its export subpath; two pipelines
    // writing the same file would overwrite each other's CSS (neither merges the other's), so
    // a shared effective file name is a configuration error rather than a silent loss. Names
    // are compared as paths, so `./bundle.css` and `bundle.css` are the same file.
    const pandaFileName = normalizeCssFileName(panda.fileName ?? 'bundle.css')
    // With `css.splitting`, `@tsdown/css` names its stylesheets after the chunks instead
    if (
      options.css &&
      !options.css.splitting &&
      normalizeCssFileName(options.css.fileName ?? 'style.css') === pandaFileName
    ) {
      throw new Error(
        `\`panda\` and \`css\` both write their CSS to "${pandaFileName}", so one would overwrite the other's stylesheet and \`./${pandaFileName}\` export. Give one of them a distinct file name, e.g. \`panda: {fileName: 'panda.css'}\`.`,
      )
    }

    // Lazy loaded, like `reactCompiler`, so Panda's toolchain (the `@pandacss/compiler` node
    // driver, `@pandacss/transformer` and the native `lightningcss` binary) is only paid for when the
    // option is enabled. The plugin's `inject`/`exports` options follow `css.inject` in
    // `@tsdown/css` (disabled by default), so this config supplies the default most Sanity
    // libraries want: the conditional CSS export pattern, written through this config's
    // `exports` option (which the plugin's `tsdownConfig` hook composes into).
    const [pluginModule, {resolveCssLoweringTargets}] = await Promise.all([
      // An optional peer dependency: only the packages that use Panda install it
      import('@sanity/pandacss-tsdown-plugin').catch((cause: unknown) => {
        throw new Error('`panda` needs `pnpm add -D @sanity/pandacss-tsdown-plugin`.', {cause})
      }),
      import('./cssLoweringTargets.ts'),
    ])
    const {pandacssPlugin} = pluginModule
    // The peer range accepts any version of the plugin, and `PackagePandaOptions` mirrors the
    // options of the one this package was written against: an option the installed version
    // doesn't have would otherwise reach a plugin that ignores it, silently (`cascadeLayers`
    // would leave the layers in). The plugin names its options since 0.2.0; before that, the
    // options were the ones of 0.1, and the plugin ignored the rest.
    const supportedOptions: ReadonlySet<string> =
      (pluginModule as Partial<typeof pluginModule>).PANDACSS_PLUGIN_OPTION_NAMES ??
      PANDACSS_PLUGIN_0_1_OPTION_NAMES
    for (const [name, value] of Object.entries(panda)) {
      if (value !== undefined && !supportedOptions.has(name)) {
        throw new Error(
          `\`panda.${name}\` needs a newer \`@sanity/pandacss-tsdown-plugin\`: the installed version has no \`${name}\` option, and would ignore it. Upgrade it with \`pnpm add -D @sanity/pandacss-tsdown-plugin@latest\`.`,
        )
      }
    }

    // The automatic targets depend on the final config's `target`, which a config composed
    // after this one (`mergeConfig()`) may still override, and which tsdown resolves (from
    // `engines.node` when it is unset, with its aliases expanded). So they are resolved once
    // tsdown resolved the config, into the `lightningcss` options the plugin reads when it
    // emits the stylesheet (every published version of the plugin does). They are only set
    // where the effective target names no browsers (or is a query or alias), so an explicit
    // `panda.target`, or the final `target` when it names browsers, still decides otherwise.
    const lightningcss = {...panda.lightningcss}
    let targetDisabled = false
    const pandaTargetsPlugin: TsdownPlugin = {
      name: 'sanity:panda-css-targets',
      tsdownConfig(config) {
        // tsdown resolves `target: false` to no target at all, which would read as unset
        targetDisabled = config.target === false
      },
      async tsdownConfigResolved(config) {
        const resolved = await resolveCssLoweringTargets({
          cssTarget: panda.target,
          target: targetDisabled ? false : config.target,
          lightningcss: panda.lightningcss,
        })
        // Reset on every resolution: a plugin instance can outlive one (repeated `build()`s)
        if (resolved?.targets) lightningcss.targets = resolved.targets
        else delete lightningcss.targets
      },
    }
    plugins.push(
      pandacssPlugin({inject: true, exports: {nodeCompat: true}, ...panda, lightningcss}),
      pandaTargetsPlugin,
    )
  }

  // `@tsdown/css` compiles CSS but has no node-shim concept, so the `exports` option (and the
  // plugin implementing it) lives here. Its `exports` key is not a `@tsdown/css` option, so it
  // is stripped before the rest is handed to tsdown.
  let css: UserConfig['css']
  if (options.css) {
    const {exports: cssExports, ...cssOptions} = options.css
    const {resolveCssLoweringTargets} = await import('./cssLoweringTargets.ts')
    const lightningcss = await resolveCssLoweringTargets({
      cssTarget: cssOptions.target,
      target,
      lightningcss: cssOptions.lightningcss,
    })
    css = {...cssOptions, lightningcss}

    const {cssNodeCompatPlugin} = await import('./cssNodeCompatPlugin.ts')
    plugins.push(
      cssNodeCompatPlugin({
        fileName: css.fileName,
        splitting: css.splitting,
        // `@tsdown/css`'s own `inject` emits a relative import, which throws in runtimes that
        // cannot load `.css` files; the plugin below injects the self-referential specifier of
        // the conditional CSS export instead.
        inject: css.inject ?? true,
        exports: cssExports ?? {nodeCompat: true},
      }),
    )
    css = {...css, inject: false}
  }

  // Before the side-effects debug plugin, so that it sees the hoisted layout
  if (options.experimental?.hoistCssImportsToEntry) {
    plugins.push(cssHoistPlugin())
  }

  if (sideEffects && debugSideEffects.enabled) plugins.push(sideEffectsDebugPlugin())

  if (bundleAnalyzer !== false) {
    // Lazy loaded, like `reactCompiler`, so `rolldown/experimental` is
    // only paid for when the option is enabled. `true` selects markdown — Rolldown's own
    // default is JSON, which is worse for humans and coding agents.
    const {bundleAnalyzerPlugin} = await importTsdownRolldownExperimental()
    plugins.push(
      bundleAnalyzerPlugin({
        format: 'md',
        ...(typeof bundleAnalyzer === 'object' ? bundleAnalyzer : {}),
      }),
    )
  }

  // The `react-server` variant does not participate in `exports` generation: its files are
  // wired in through the compiled variant's `react-server` conditions instead of becoming
  // export subpaths of their own.
  let exports: UserConfig['exports'] = false
  if (!isReactServer) {
    const userExports = options.exports
    // Package-manager detection exists solely to decide the pnpm-gated `devExports: true`
    // default, so it only runs when that default can still apply. `false`, `true`, and bare
    // CI-condition strings replace the defaults entirely (mergeConfig semantics), and an
    // explicit `devExports` value overrides it — those configs skip the filesystem probing
    // and behave identically across package managers. Programmatic hosts composing this
    // config (e.g. `@sanity/pkg-utils` passing `{devExports: 'source'}`) never trigger it.
    const devExportsDefaultApplies =
      userExports === undefined ||
      (typeof userExports === 'object' && userExports.devExports === undefined)
    const packageManager = devExportsDefaultApplies
      ? await detect({cwd: cwd ?? process.cwd()})
      : undefined
    // tsdown's `exports` feature is enabled with Sanity-flavored defaults, and userland values
    // apply with tsdown's own `mergeConfig` semantics: an object deep-merges over the defaults,
    // anything else (`false`, a CI condition) replaces them.
    ;({exports} = mergeConfig(
      {
        exports: {
          // Always on: `'local-only'`/`'ci-only'` surprise environments that set `CI=true`
          // (Cursor Cloud, etc.) without intending to skip package.json rewrites. Keep the
          // object shape so mergeConfig never swaps between a scalar `true` and `{devExports}`.
          enabled: true,
          // Only opt in by default when pnpm is detected: support for replacing package fields
          // from `publishConfig` is not reliable across package managers.
          ...(packageManager?.name === 'pnpm' && {devExports: true}),
        },
      },
      {exports: userExports},
    ))
    if (variant === 'default' && exports) {
      // The compiled variant owns `exports` generation for the dual build, so the
      // `react-server` conditions are composed into its `customExports`: every entry export
      // gains a `react-server` condition pointing at the `.react-server.` sibling that the
      // `react-server` variant emits.
      exports = withReactServerExports(exports)
    }
  }

  return defineTsdownConfig({
    // Rolldown defaults `circularDependency` to `false`; enable it so Sanity library builds
    // surface import cycles (bigger bundles / execution-order hazards) as warnings. The
    // declaration bundling pass gets the same check, where cycles are type-only and harmless,
    // so `suppressWarnings` filters those out below.
    // Override via `mergeConfig(..., {checks: {circularDependency: false}})`.
    // https://rolldown.rs/reference/InputOptions.checks#circulardependency
    checks: {circularDependency: true},
    // Drops the `CIRCULAR_DEPENDENCY` warnings of the declaration bundling pass (userland
    // patterns are OR'd in, never replacing the built-in filter).
    suppressWarnings: resolveSuppressWarnings(options.suppressWarnings),
    clean,
    css,
    cwd,
    define,
    deps,
    dts,
    entry,
    exports,
    format,
    // When `sideEffects` and/or `tsdoc` are enabled, register `build:done` hooks. The function
    // form registers via hookable so a later `mergeConfig` that also uses the function form
    // can compose — an object-form `hooks: {'build:done': …}` override still replaces this
    // (tsdown's `mergeConfig` replaces functions).
    ...(sideEffects || tsdoc !== false
      ? {
          hooks: createBuildDoneHooks({
            sideEffects,
            tsdoc:
              tsdoc === false
                ? false
                : {
                    tsdoc: tsdoc === true ? {} : tsdoc,
                    tsconfig,
                    outDir,
                    deps,
                  },
          }),
        }
      : {}),
    inputOptions,
    outDir,
    // The `react-server` variant writes its files next to the compiled ones, with `.react-server`
    // inserted before tsdown's default extension (`index.js` ↔ `index.react-server.js`). Hashed
    // chunk filenames get the suffix too, so the two variants' chunks never collide in the
    // shared `outDir`.
    outExtensions: isReactServer ? reactServerOutExtensions : undefined,
    platform,
    plugins,
    publint,
    report,
    sourcemap,
    target,
    tsconfig,
    // Compress the output (constant folding, dead code elimination) without mangling
    // identifiers or stripping whitespace: consumers' production builds minify `node_modules`
    // again anyway, so full minification here would only hurt debuggability, not final app
    // bundle sizes. `keepNames` preserves the function and class names the compress pass
    // would otherwise strip as unreferenced - e.g. the inner name in
    // `forwardRef(function Button(…) {…})`, which React DevTools reads via `Function.name`.
    // That name is the tree-shakeable alternative to a top-level `Button.displayName = '…'`
    // assignment (a side effect that pins unused components into consumer bundles, see
    // https://github.com/sanity-io/ui/pull/2435), and names stripped at publish time are
    // unrecoverable in userland.
    minify: {
      compress: {keepNames: {function: true, class: true}},
      codegen: false,
      mangle: false,
    },
  })
}

/** Whether the `react-server` variant is compiled with the React Compiler's SSR output. */
function usesSsrTransform(
  reactCompiler: PackageOptions['reactCompiler'],
): reactCompiler is ReactCompilerOxcOptions {
  return (
    typeof reactCompiler === 'object' &&
    reactCompiler !== null &&
    'experimentalSsrTransform' in reactCompiler &&
    reactCompiler.experimentalSsrTransform === true
  )
}

/**
 * Matches the declaration file extensions tsdown emits next to `es`/`cjs` chunks — the same
 * extensions `rolldown-plugin-dts` gives the modules of the declaration bundling pass.
 */
const RE_DTS_FILE = /\.d\.(ts|mts|cts)$/

/**
 * The options of `@sanity/pandacss-tsdown-plugin` 0.1: the releases that don't export
 * `PANDACSS_PLUGIN_OPTION_NAMES`, and ignore the options they don't have.
 */
const PANDACSS_PLUGIN_0_1_OPTION_NAMES: ReadonlySet<string> = new Set([
  'cwd',
  'configPath',
  'codegen',
  'outdir',
  'transform',
  'polyfill',
  'fileName',
  'minify',
  'target',
  'lightningcss',
  'inject',
  'exports',
])

/** Strips the SGR color codes rolldown formats warning messages with. */
// oxlint-disable-next-line eslint/no-control-regex -- matching the ESC of a CSI sequence
const RE_ANSI_COLOR = /\u001B\[\d*(?:;\d+)*m/g

/** The `CircularDependency` diagnostic of rolldown, ahead of the cycle's ` -> `-joined modules. */
const CIRCULAR_DEPENDENCY_PREFIX = 'Circular dependency: '

/**
 * Whether a warning is a `CIRCULAR_DEPENDENCY` warning whose entire cycle consists of
 * declaration files, e.g.
 * `Circular dependency: src/exports/index.d.ts -> src/exports/nodes.d.ts -> src/exports/index.d.ts.`
 *
 * Those come from the declaration bundling pass: every import between `.d.ts` modules is
 * type-only and erased at runtime, so the cycle has none of the consequences the check exists
 * to catch (execution-order hazards, bigger bundles), and it's unavoidable for mutually
 * referencing public types — see https://github.com/sanity-io/sanity/pull/13753, where 109 of
 * 136 cycle warnings were declaration-only. A cycle that includes even one runtime module is
 * left alone.
 */
/** A CSS pipeline's `fileName` as a path in the output directory, for comparing two of them. */
function normalizeCssFileName(fileName: string): string {
  return path.posix.normalize(fileName.replaceAll('\\', '/'))
}

function isDtsCircularDependencyWarning(message: string): boolean {
  // The message arrives pre-formatted, with a color-coded `[CIRCULAR_DEPENDENCY] ` code prefix
  // and a trailing newline
  const plain = message.replace(RE_ANSI_COLOR, '').trim()
  const cycleStart = plain.indexOf(CIRCULAR_DEPENDENCY_PREFIX)
  if (cycleStart === -1) return false
  const modules = plain
    .slice(cycleStart + CIRCULAR_DEPENDENCY_PREFIX.length)
    // The trailing period of the diagnostic, never part of a `.d.ts` extension
    .replace(/\.$/, '')
    .split(' -> ')
  return modules.length > 1 && modules.every((module) => RE_DTS_FILE.test(module))
}

/**
 * Composes the userland `suppressWarnings` value with {@link isDtsCircularDependencyWarning}:
 * the two are OR'd, so adding a per-package suppression never drops the declaration-only
 * cycle filter that pairs with this config's `checks.circularDependency` default.
 *
 * The string/`RegExp` matching mirrors tsdown's own — `includes` and `test`, against the
 * message exactly as tsdown would see it, so a pattern behaves the same whether it goes
 * through this option or straight into tsdown's `suppressWarnings`. `lastIndex` is reset for
 * `/g` and `/y` patterns, which carry it between `test` calls and would otherwise skip
 * messages (a no-op for other patterns, whose `lastIndex` `test` ignores).
 */
function resolveSuppressWarnings(
  suppressWarnings: UserConfig['suppressWarnings'],
): (message: string) => boolean {
  if (suppressWarnings === undefined) return isDtsCircularDependencyWarning
  const matchesUserPattern =
    typeof suppressWarnings === 'function'
      ? suppressWarnings
      : (message: string): boolean =>
          (Array.isArray(suppressWarnings) ? suppressWarnings : [suppressWarnings]).some(
            (pattern) => {
              if (typeof pattern === 'string') return message.includes(pattern)
              if (pattern.global || pattern.sticky) pattern.lastIndex = 0
              return pattern.test(message)
            },
          )
  return (message) => isDtsCircularDependencyWarning(message) || matchesUserPattern(message)
}

/**
 * Registers the `build:done` hooks that rewrite `package.json#sideEffects` and/or run
 * `checkTsdoc`. The TSDoc checker is loaded from `./tsdoc` only when that hook runs, so
 * importing `defineConfig` never pulls in API Extractor.
 *
 * Dual-format builds fire `build:done` once per format after exports generation; the write is
 * idempotent, so a second format that sees the already-updated field is a no-op.
 */
function createBuildDoneHooks(options: {
  sideEffects: boolean
  tsdoc:
    | false
    | {
        tsdoc: PackageTsdocOptions
        tsconfig: UserConfig['tsconfig']
        outDir: UserConfig['outDir']
        deps: UserConfig['deps']
      }
}): NonNullable<UserConfig['hooks']> {
  const {sideEffects: writeSideEffects, tsdoc: tsdocOptions} = options

  let tsconfigPath: string | undefined
  let bundledPackages: string[] | undefined
  if (tsdocOptions) {
    // `tsconfig: false` means "don't use a tsconfig"; fall back to the conventional name so
    // API Extractor still has a project root. A string path is forwarded as-is.
    tsconfigPath =
      typeof tsdocOptions.tsconfig === 'string' ? tsdocOptions.tsconfig : 'tsconfig.json'
    const {tsdoc, deps} = tsdocOptions
    bundledPackages =
      tsdoc.bundledPackages ??
      (Array.isArray(deps?.alwaysBundle)
        ? deps.alwaysBundle.filter((entry): entry is string => typeof entry === 'string')
        : typeof deps?.alwaysBundle === 'string'
          ? [deps.alwaysBundle]
          : undefined)
  }

  return (hooks) => {
    if (writeSideEffects) {
      hooks.hook('build:done', async ({chunks, options: resolved}) => {
        // Watch rebuilds must not touch package.json: the watcher also watches it, and a
        // rewrite would loop. Exports generation is disabled the same way in pkg watch.
        if (resolved.watch) return
        const packageJsonPath = resolved.pkg?.packageJsonPath
        if (!packageJsonPath) return

        // An `outDir` outside the package (e.g. a test that builds into `os.tmpdir()`) holds
        // files that are never published, so they can't describe this package's side effects.
        const packageRoot = path.dirname(packageJsonPath)
        const outDirFromRoot = path.relative(packageRoot, resolved.outDir)
        if (
          outDirFromRoot === '..' ||
          outDirFromRoot.startsWith(`..${path.sep}`) ||
          path.isAbsolute(outDirFromRoot)
        ) {
          return
        }

        const reasons = debugSideEffects.enabled ? new Map<string, SideEffectReason>() : undefined
        const sideEffects = collectSideEffects({
          cwd: packageRoot,
          outDir: resolved.outDir,
          chunks,
          reasons,
        })
        if (reasons) {
          reportSideEffects({packageJsonPath, packageName: resolved.pkg?.name, reasons})
        }
        const changed = writePackageSideEffects({packageJsonPath, sideEffects})
        if (changed) {
          const summary =
            sideEffects === false
              ? 'false'
              : `[${sideEffects.map((entry) => JSON.stringify(entry)).join(', ')}]`
          resolved.logger.info(`sideEffects: ${summary}`)
        }
      })
    }

    if (tsdocOptions) {
      const {tsdoc, outDir} = tsdocOptions
      hooks.hook('build:done', async ({chunks, options: resolved}) => {
        const entryDtsFiles = entryDtsFilesFromChunks(chunks)
        if (entryDtsFiles.length === 0) return

        // Lazy-load the `/tsdoc` entry so `@microsoft/api-extractor` and friends stay out of
        // the root module graph until a build with `tsdoc` enabled actually finishes.
        const {checkTsdoc} = await import('./tsdoc/index.ts')
        await checkTsdoc({
          cwd: resolved.cwd,
          entryDtsFiles,
          tsconfig: tsconfigPath!,
          outDir: outDir ?? resolved.outDir,
          bundledPackages,
          customTags: tsdoc.customTags,
          rules: tsdoc.rules,
          logger: {
            log: (...args) => {
              resolved.logger.info(...args.map(String))
            },
            warn: (...args) => {
              resolved.logger.warn(...args.map(String))
            },
            error: (...args) => {
              resolved.logger.error(...args.map(String))
            },
          },
        })
      })
    }
  }
}

/** Absolute paths of entry declaration chunks emitted by the build. */
function entryDtsFilesFromChunks(chunks: RolldownChunk[]): string[] {
  const files: string[] = []
  for (const chunk of chunks) {
    if (chunk.type !== 'chunk' || !chunk.isEntry || !RE_DTS_FILE.test(chunk.fileName)) continue
    files.push(path.resolve(chunk.outDir, chunk.fileName))
  }
  return files
}

/**
 * The `outExtensions` of the `react-server` variant: tsdown's default extension for the
 * format and package type (see `resolveJsOutputExtension` in tsdown), with `.react-server` inserted
 * so the variant's entries sit next to the compiled ones (`index.js` ↔ `index.react-server.js`,
 * `index.cjs` ↔ `index.react-server.cjs`, and `.mjs` accordingly for CommonJS packages).
 */
const reactServerOutExtensions: NonNullable<UserConfig['outExtensions']> = ({format, pkgType}) => ({
  js:
    format === 'cjs'
      ? pkgType === 'module'
        ? '.react-server.cjs'
        : '.react-server.js'
      : pkgType === 'module'
        ? '.react-server.js'
        : '.react-server.mjs',
})

type ExportsOptions = Extract<NonNullable<UserConfig['exports']>, object>
type CustomExportsFunction = Extract<
  NonNullable<ExportsOptions['customExports']>,
  (...args: never[]) => unknown
>
type ExportsMap = Parameters<CustomExportsFunction>[0]
/**
 * Wires the `react-server` conditions into tsdown's `exports` feature by composing into
 * `exports.customExports` (the same composition `@sanity/pandacss-tsdown-plugin` uses
 * for its conditional CSS export): a pre-existing `customExports` applies first — both its
 * function and record forms, mirroring how tsdown itself applies them — and the
 * `react-server` conditions are inserted into the result. The composed function runs for both
 * the local `exports` map and `publishConfig.exports`; with `devExports` the local map points
 * at source files, which the entry-file matching leaves untouched (source resolves for every
 * condition in development, which is correct — uncompiled source is exactly what the
 * `react-server` condition ships).
 */
function withReactServerExports(
  exportsOption: Exclude<NonNullable<UserConfig['exports']>, false>,
): ExportsOptions {
  // Normalize the `boolean | CIOption | object` forms of the `exports` option into the
  // object form, preserving the enabled-ness (`true` and bare CI conditions mean enabled)
  const exportsOptions: ExportsOptions =
    exportsOption === true
      ? {}
      : typeof exportsOption === 'string'
        ? {enabled: exportsOption}
        : exportsOption
  const previousCustomExports = exportsOptions.customExports
  exportsOptions.customExports = async (exportsMap, context) => {
    // Apply a pre-existing `customExports` first (both its function and record forms,
    // mirroring how tsdown itself applies them), then insert the `react-server` conditions
    const base =
      typeof previousCustomExports === 'function'
        ? await previousCustomExports(exportsMap, context)
        : previousCustomExports
          ? {...exportsMap, ...previousCustomExports}
          : exportsMap
    return addReactServerConditions(base, context)
  }
  return exportsOptions
}

/** Matches the JS output extensions tsdown emits for `es`/`cjs` chunks. */
const RE_JS_FILE = /\.(m?js|cjs)$/

/** The conditions tsdown generates that resolve at runtime, in contrast to `types` etc. */
const RUNTIME_CONDITIONS = new Set(['import', 'require', 'default'])

/**
 * Inserts a `react-server` condition into every entry export of an `exports`-shaped map,
 * pointing at the `.react-server.` sibling emitted by the `react-server` variant — e.g.
 * `"./dist/index.js"` becomes
 * `{"types": "./dist/index.d.ts", "react-server": "./dist/index.react-server.js", "default": "./dist/index.js"}`.
 *
 * The `react-server` variant emits no `.d.ts` siblings, so TypeScript's adjacent-file lookup
 * cannot resolve types for `./dist/index.react-server.js` — a `types` condition pointing at
 * the compiled variant's declarations is specified before `react-server` instead (conditions
 * match in order, so it covers every resolution mode). It's only added when the declarations
 * actually exist among the compiled variant's chunks, and an already-present `types`
 * condition is left in place.
 *
 * Entries are recognized by comparing export targets against the compiled variant's entry
 * chunks — reconstructed in the exact `./<outDir relative to the package root>/<fileName>`
 * form tsdown writes into the exports map, so entries that share a leaf name (`index.js` vs
 * `features/index.js`) can never shadow each other, and non-entry exports (`./package.json`,
 * the conditional `./bundle.css` export of `panda`, `devExports` source paths like
 * `./src/index.ts`) pass through untouched. The `react-server` files themselves never enter
 * the map — the `react-server` variant builds with `exports: false` — so they don't become
 * export subpaths of their own.
 */
function addReactServerConditions(
  exportsMap: ExportsMap,
  context: Parameters<CustomExportsFunction>[1],
): ExportsMap {
  // tsdown always resolves the package with its path here: its own exports generation reads
  // `packageJsonPath` unconditionally from the same object it passes to `customExports` -
  // only the declared context type is the plain `PackageJson` shape.
  const pkg: Partial<PackageJsonWithPath> = context.pkg
  const pkgRoot = path.dirname(pkg.packageJsonPath ?? 'package.json')
  // Export targets of the compiled variant's entry JS and declaration chunks; the
  // `react-server` variant's files sit next to the entries with `.react-server` inserted
  // before the extension
  const entryFiles = new Set<string>()
  const dtsFiles = new Set<string>()
  for (const [format, formatChunks] of Object.entries(context.chunks)) {
    // Only `es` and `cjs` chunks become package exports (mirroring tsdown's own generation)
    if (format !== 'es' && format !== 'cjs') continue
    for (const chunk of formatChunks) {
      if (chunk.type !== 'chunk') continue
      const target = exportTarget(pkgRoot, chunk.outDir, chunk.fileName)
      if (chunk.isEntry && RE_JS_FILE.test(chunk.fileName)) {
        entryFiles.add(target)
      } else if (RE_DTS_FILE.test(chunk.fileName)) {
        dtsFiles.add(target)
      }
    }
  }
  const isEntryFile = (value: unknown): value is string =>
    typeof value === 'string' && entryFiles.has(value)
  // The `types` file for an entry export target, when the compiled variant emitted it
  const dtsFor = (value: string): string | undefined => {
    const dtsFile = toDtsFile(value)
    return dtsFiles.has(dtsFile) ? dtsFile : undefined
  }

  const result: ExportsMap = {}
  for (const [key, value] of Object.entries(exportsMap as Record<string, unknown>)) {
    result[key] = withReactServerCondition(value, isEntryFile, dtsFor)
  }
  return result
}

/**
 * Mirrors tsdown's own `join` for exports targets:
 * `./<outDir relative to the package root>/<fileName>`, with POSIX separators.
 */
function exportTarget(pkgRoot: string, outDir: string, fileName: string): string {
  const outDirRelative = path.relative(pkgRoot, outDir).replaceAll('\\', '/')
  return `${outDirRelative ? `./${outDirRelative}` : '.'}/${fileName.replaceAll('\\', '/')}`
}

function withReactServerCondition(
  value: unknown,
  isEntryFile: (value: unknown) => value is string,
  dtsFor: (value: string) => string | undefined,
): unknown {
  // A bare-string entry export (e.g. the pure-ESM publish shape `".": "./dist/index.js"`)
  // becomes a conditional export, with `types` specified before `react-server` so type
  // resolution never reaches the declaration-less `.react-server.` file
  if (isEntryFile(value)) {
    const types = dtsFor(value)
    return {
      ...(types === undefined ? {} : {types}),
      'react-server': toServerFile(value),
      'default': value,
    }
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return value
  const conditions = Object.entries(value)
  const matched = conditions.filter(
    (entry): entry is [string, string] => RUNTIME_CONDITIONS.has(entry[0]) && isEntryFile(entry[1]),
  )
  const [firstMatch] = matched
  if (!firstMatch) return value
  const hasTypes = conditions.some(([condition]) => condition === 'types')
  // A single runtime file maps to a plain path (with a `types` condition inserted ahead of
  // `react-server` below, unless one is already specified). A dual-format entry nests its
  // `import` and `require` files under the `react-server` condition, each with its own
  // format-matched `types` — a single top-level `types` file cannot serve both resolution
  // modes, which is also why tsdown's own dual-format output relies on adjacent-file lookup.
  const missingTypes = hasTypes ? undefined : dtsFor(firstMatch[1])
  const serverTarget =
    matched.length === 1
      ? toServerFile(firstMatch[1])
      : Object.fromEntries(
          matched.map(([condition, target]) => {
            const types = hasTypes ? undefined : dtsFor(target)
            return [
              condition,
              types === undefined ? toServerFile(target) : {types, default: toServerFile(target)},
            ]
          }),
        )
  // Conditions match in order, so `react-server` is inserted right before the first runtime
  // condition (`import`/`require`/`default`), keeping `types` and custom development
  // conditions (`devExports`) ahead of it
  const next: Record<string, unknown> = {}
  let inserted = false
  for (const [condition, target] of conditions) {
    if (!inserted && RUNTIME_CONDITIONS.has(condition)) {
      if (matched.length === 1 && missingTypes !== undefined) {
        next['types'] = missingTypes
      }
      next['react-server'] = serverTarget
      inserted = true
    }
    next[condition] = target
  }
  if (!inserted) {
    next['react-server'] = serverTarget
  }
  return next
}

/** `./dist/index.js` → `./dist/index.react-server.js` (and `.mjs`/`.cjs` accordingly). */
function toServerFile(file: string): string {
  return file.replace(RE_JS_FILE, '.react-server.$1')
}

/** `./dist/index.js` → `./dist/index.d.ts` (`.mjs` → `.d.mts`, `.cjs` → `.d.cts`). */
function toDtsFile(file: string): string {
  return file.replace(RE_JS_FILE, (extension) =>
    extension === '.mjs' ? '.d.mts' : extension === '.cjs' ? '.d.cts' : '.d.ts',
  )
}

/**
 * `rolldown/experimental` from the rolldown that tsdown builds with: a builtin plugin created by
 * another rolldown copy is silently ignored, and tsdown can pin a different rolldown range than
 * this package's own dependency.
 */
async function importTsdownRolldownExperimental(): Promise<typeof RolldownExperimental> {
  const tsdownRequire = createRequire(import.meta.resolve('tsdown'))
  const {href} = pathToFileURL(tsdownRequire.resolve('rolldown/experimental'))
  const rolldownExperimental: typeof RolldownExperimental = await import(href)
  return rolldownExperimental
}
