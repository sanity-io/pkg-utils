# @sanity/tsdown-config

## 0.36.1

### Patch Changes

- [#3990](https://github.com/sanity-io/pkg-utils/pull/3990) [`79a4867`](https://github.com/sanity-io/pkg-utils/commit/79a486765a9a2d617ae60796e7c6e2ba87d2cfc3) Thanks [@stipsan](https://github.com/stipsan)! - fix(deps): update `tsdown` to ^0.23.13, `rolldown` to ~1.6.0, `tsx` to ^4.23.18, `@microsoft/api-extractor` to ^7.61.3 and `package-manager-detector` to ^1.11.0

## 0.36.0

### Minor Changes

- [#3970](https://github.com/sanity-io/pkg-utils/pull/3970) [`3fa3032`](https://github.com/sanity-io/pkg-utils/commit/3fa30326b0f3ea51a4f9a862395b3db69fc136ea) Thanks [@stipsan](https://github.com/stipsan)! - feat: experimental `reactCompiler.experimentalSsrTransform` option

  With `reactServer: true`, it compiles the `react-server` build with the React Compiler's `outputMode: 'ssr'` instead of leaving it uncompiled. `useMemo` calls and `useState` calls with a literal initial value are inlined, effects, refs and DOM event handlers are removed, and `react/compiler-runtime` is never loaded. The `default` build is unchanged.

  ```ts
  export default defineConfig({
    reactCompiler: {target: '19', reactServer: true, experimentalSsrTransform: true},
  })
  ```

  It is off by default and requires the default `transform: 'oxc'`. `'use client'` modules are left uncompiled, and the build fails if a `'use client'` entry includes other modules that the transform changed.

### Patch Changes

- [#3911](https://github.com/sanity-io/pkg-utils/pull/3911) [`2532948`](https://github.com/sanity-io/pkg-utils/commit/25329481cee9ddcafc2ea9c9d961ba760e238f3b) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency @microsoft/api-extractor to ^7.61.1

- [#3928](https://github.com/sanity-io/pkg-utils/pull/3928) [`9d7d9f8`](https://github.com/sanity-io/pkg-utils/commit/9d7d9f881d2ef7c3243b60b5f8ab1fadb4359c39) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency @babel/core to ^7.29.21

- [#3955](https://github.com/sanity-io/pkg-utils/pull/3955) [`95a876f`](https://github.com/sanity-io/pkg-utils/commit/95a876fd8fc1a5beaded40e35e484aad092a2b6d) Thanks [@stipsan](https://github.com/stipsan)! - fix(deps): update tsdown

- [#3968](https://github.com/sanity-io/pkg-utils/pull/3968) [`cc08b89`](https://github.com/sanity-io/pkg-utils/commit/cc08b89e9e3f97e001890e492e210e826beb8e3c) Thanks [@stipsan](https://github.com/stipsan)! - fix(deps): update dependency @vitejs/plugin-react to ^6.4.0

- [#3968](https://github.com/sanity-io/pkg-utils/pull/3968) [`cc08b89`](https://github.com/sanity-io/pkg-utils/commit/cc08b89e9e3f97e001890e492e210e826beb8e3c) Thanks [@stipsan](https://github.com/stipsan)! - fix(deps): update dependency @microsoft/api-extractor to ^7.61.2

- [#3968](https://github.com/sanity-io/pkg-utils/pull/3968) [`cc08b89`](https://github.com/sanity-io/pkg-utils/commit/cc08b89e9e3f97e001890e492e210e826beb8e3c) Thanks [@stipsan](https://github.com/stipsan)! - fix(deps): update dependency browserslist to ^4.30.0

## 0.35.6

### Patch Changes

- [#3899](https://github.com/sanity-io/pkg-utils/pull/3899) [`a9a732e`](https://github.com/sanity-io/pkg-utils/commit/a9a732e24553628533a0a4fa4fc30e95a95f66f5) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update tsdown to ^0.23.9

## 0.35.5

### Patch Changes

- [#3886](https://github.com/sanity-io/pkg-utils/pull/3886) [`21fe384`](https://github.com/sanity-io/pkg-utils/commit/21fe3843c446d22c4325567562f97e80ae8e369d) Thanks [@stipsan](https://github.com/stipsan)! - fix(deps): update tsdown to ^0.23.8 and rolldown to ~1.4.0

  `bundleAnalyzer` now loads Rolldown's analyzer plugin from the rolldown that tsdown builds with, so the report is still written when tsdown pins a different rolldown version than `@sanity/tsdown-config`.

## 0.35.4

### Patch Changes

- [#3861](https://github.com/sanity-io/pkg-utils/pull/3861) [`19ea3ea`](https://github.com/sanity-io/pkg-utils/commit/19ea3ea4ee2bddfd932f8eb84f6c1675214abb2c) Thanks [@stipsan](https://github.com/stipsan)! - fix: with `experimental.hoistCssImportsToEntry`, the order of lazy CSS no longer treats a stylesheet that has already run on the way to a lazy chunk, or an `import()` in a chunk that has already run, as something that runs later. Before, that could put lazy stylesheets an entry loads up front in the wrong order, or keep lazy CSS in its chunk when another entry imports that entry. Lazy stylesheets that lazy chunks run in opposite orders now also stay after every stylesheet that any of them runs after. Working out that order also takes far less time and memory with long chains of lazy chunks or many entries.

## 0.35.3

### Patch Changes

- [#3859](https://github.com/sanity-io/pkg-utils/pull/3859) [`8b0fb56`](https://github.com/sanity-io/pkg-utils/commit/8b0fb564a47823b93113d8c9bdb296cfa733b6a5) Thanks [@stipsan](https://github.com/stipsan)! - fix: with `experimental.hoistCssImportsToEntry`, an entry's lazy CSS now stays in its lazy chunk when another entry imports that entry and loads a chunk with `import()` that runs another stylesheet before it. The importing entry loads both up front instead, in the order that lazy chunk runs them.

- [#3859](https://github.com/sanity-io/pkg-utils/pull/3859) [`8b0fb56`](https://github.com/sanity-io/pkg-utils/commit/8b0fb564a47823b93113d8c9bdb296cfa733b6a5) Thanks [@stipsan](https://github.com/stipsan)! - fix: with `experimental.hoistCssImportsToEntry`, the lazy CSS an entry loads up front keeps the order the lazy chunks run it in. Before, a stylesheet that a nested lazy chunk runs first could land after one that the entry found earlier.

## 0.35.2

### Patch Changes

- [#3857](https://github.com/sanity-io/pkg-utils/pull/3857) [`c68e78a`](https://github.com/sanity-io/pkg-utils/commit/c68e78aeb0f537c6a2d24fd5b31b1c370533672e) Thanks [@stipsan](https://github.com/stipsan)! - fix: a CSS import with a hash, such as `./theme.css#dark`, now counts like one with a query. `sideEffects` lists the file that imports it, and `experimental.hoistCssImportsToEntry` hoists it.

- [#3857](https://github.com/sanity-io/pkg-utils/pull/3857) [`c68e78a`](https://github.com/sanity-io/pkg-utils/commit/c68e78aeb0f537c6a2d24fd5b31b1c370533672e) Thanks [@stipsan](https://github.com/stipsan)! - fix: with `experimental.hoistCssImportsToEntry`, CSS hoisted into an entry without imports of its own goes after its hashbang and directive prologue, such as `"use client"`, so the directive keeps applying and a hashbang stays on the first line.

- [#3857](https://github.com/sanity-io/pkg-utils/pull/3857) [`c68e78a`](https://github.com/sanity-io/pkg-utils/commit/c68e78aeb0f537c6a2d24fd5b31b1c370533672e) Thanks [@stipsan](https://github.com/stipsan)! - fix: with `experimental.hoistCssImportsToEntry`, a hoisted relative CSS import keeps its query or hash as written, such as `./theme.css?inline`, instead of having it normalized as part of the path.

- [#3857](https://github.com/sanity-io/pkg-utils/pull/3857) [`c68e78a`](https://github.com/sanity-io/pkg-utils/commit/c68e78aeb0f537c6a2d24fd5b31b1c370533672e) Thanks [@stipsan](https://github.com/stipsan)! - fix: with `experimental.hoistCssImportsToEntry`, the entries that can load a lazy chunk import its CSS up front, as Vite does with `cssCodeSplit: false`, so no stylesheet is left to load later. An entry also gets the CSS of another entry that it only loads through `import()`, and a lazy chunk that imports an entry before its own CSS no longer keeps that CSS. Lazy CSS at the end of an entry would run ahead of the stylesheets that an importing entry runs after it. Where that happens, the CSS stays in the lazy chunk, and the importing entry loads it up front after its own instead. `DEBUG=sanity:side-effects` says which hoists come from lazy chunks, and why a hashed chunk keeps a CSS import.

## 0.35.1

### Patch Changes

- [#3855](https://github.com/sanity-io/pkg-utils/pull/3855) [`f49c993`](https://github.com/sanity-io/pkg-utils/commit/f49c993d7ea4e86d854304c4bbe0297785e3036f) Thanks [@stipsan](https://github.com/stipsan)! - fix: `experimental.hoistCssImportsToEntry` leaves a CSS import in its chunk when the static import that reaches it comes before one of the entry's own CSS imports, instead of moving it after them, so stylesheets keep the order they run in. `PackageExperimentalOptions` is tagged `@alpha` only.

## 0.35.0

### Minor Changes

- [#3850](https://github.com/sanity-io/pkg-utils/pull/3850) [`02e0984`](https://github.com/sanity-io/pkg-utils/commit/02e0984e00238084ff5d9275f71b978d3ee614fd) Thanks [@stipsan](https://github.com/stipsan)! - feat: experimental `experimental: {hoistCssImportsToEntry: true}` option

  CSS imports that Rolldown leaves in content-hashed chunks (such as
  `import "@portabletext/plugin-table/ui/styles.css"`) move into the entry chunks that can load them,
  so those chunks stop being side-effectful and drop out of the generated `package.json#sideEffects`.
  The source keeps each CSS import next to its component; only the ESM output changes. Type-only
  imports don't count, a lazy chunk's CSS loads with the entries that can `import()` it, and hoisted
  imports go after the CSS imports an entry already has, such as `bundle.css`.
  `DEBUG=sanity:side-effects` reports where each import was hoisted from.

### Patch Changes

- [#3851](https://github.com/sanity-io/pkg-utils/pull/3851) [`47a2f46`](https://github.com/sanity-io/pkg-utils/commit/47a2f465dfdb3176380b23e8a1e2da8f5fba1869) Thanks [@stipsan](https://github.com/stipsan)! - fix: write the generated `sideEffects` list in code point order, the order oxfmt sorts `package.json` arrays in, instead of `localeCompare`, whose result depends on the machine's locale

## 0.34.2

### Patch Changes

- [#3845](https://github.com/sanity-io/pkg-utils/pull/3845) [`e12715a`](https://github.com/sanity-io/pkg-utils/commit/e12715aa9f5ef9c3a06a8e5faac201daa5d550e7) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency @babel/core to ^7.29.16

- [#3849](https://github.com/sanity-io/pkg-utils/pull/3849) [`d910e82`](https://github.com/sanity-io/pkg-utils/commit/d910e824614dcafb8a713785ac1387ff5c82a575) Thanks [@stipsan](https://github.com/stipsan)! - fix: the generated `sideEffects` no longer changes the next build

  Rolldown reads the nearest `package.json#sideEffects` for every module it bundles — the package's
  own sources included, not just dependencies. The field the build writes describes the emitted
  files (`./dist/style.css`, `./dist/index.js`, or `false`), so applied to the sources it marked
  every one of them side-effect free, and the build after the one that wrote the field dropped the
  side-effect-only modules (`import './register'`) the first build kept, changing the output down
  to the hashed chunk names. The sources are now bundled as if the field were absent, so building
  twice gives the same output whether or not the field is already committed. Dependencies keep
  their own `sideEffects` metadata, and an explicit `treeshake.moduleSideEffects` still decides.

## 0.34.1

### Patch Changes

- [#3834](https://github.com/sanity-io/pkg-utils/pull/3834) [`4566c40`](https://github.com/sanity-io/pkg-utils/commit/4566c403483140d7f98a6e5d71d33cf02f5aa2b9) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency @microsoft/api-extractor to ^7.60.2

- [#3839](https://github.com/sanity-io/pkg-utils/pull/3839) [`635e9d5`](https://github.com/sanity-io/pkg-utils/commit/635e9d5f0cd283c462074ee3d07cd276b873de7f) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency @rolldown/plugin-babel to ^0.3.2

- [#3840](https://github.com/sanity-io/pkg-utils/pull/3840) [`c1ed8c4`](https://github.com/sanity-io/pkg-utils/commit/c1ed8c44ea9a5788222e69ec1d8b1079843d0bf1) Thanks [@stipsan](https://github.com/stipsan)! - `DEBUG=sanity:side-effects` names shared chunks by their final hashed file names instead of
  rolldown's hash placeholders, traces each chain from the chunk's own entry through imports that
  survive in the output, and no longer labels a CSS import added by an injector that does not
  report why as "kept from the source".

## 0.34.0

### Minor Changes

- [#3833](https://github.com/sanity-io/pkg-utils/pull/3833) [`4aa99e6`](https://github.com/sanity-io/pkg-utils/commit/4aa99e6612cc2713db15d9da049951d765717fa7) Thanks [@stipsan](https://github.com/stipsan)! - feat: `DEBUG=sanity:side-effects` explains the generated `sideEffects`

  Set `DEBUG=sanity:side-effects` when running `tsdown` or `pkg build` to log why each file is
  listed in `package.json#sideEffects` (a CSS asset, a `.css.js` chunk, or a CSS import in its
  emitted code), and why each chunk got an injected `style.css` / `bundle.css` import. Each reason
  is traced to the module chain from an entry down to the CSS import, and shared content-hashed
  chunks are flagged. `@sanity/pandacss-tsdown-plugin` exposes the reasons for its injected imports
  on `api.cssInjections`.

### Patch Changes

- [#3824](https://github.com/sanity-io/pkg-utils/pull/3824) [`9182046`](https://github.com/sanity-io/pkg-utils/commit/9182046116c4756b7b6ca93ecbd19196eed4ddb1) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency rolldown to ~1.3.4

## 0.33.1

### Patch Changes

- [#3818](https://github.com/sanity-io/pkg-utils/pull/3818) [`350d18b`](https://github.com/sanity-io/pkg-utils/commit/350d18b05c549f0edd383045170c3283056b58c7) Thanks [@stipsan](https://github.com/stipsan)! - fix: don't rewrite `package.json#sideEffects` when `outDir` is outside the package

  Calling `build()` with an `outDir` outside the package directory (for example a test that builds into `os.tmpdir()`) wrote paths like `../../tmp/…/styles.css` into `sideEffects`, dropping the real `./dist/…` entries. Such builds now leave `sideEffects` untouched.

## 0.33.0

### Minor Changes

- [#3805](https://github.com/sanity-io/pkg-utils/pull/3805) [`f867d0e`](https://github.com/sanity-io/pkg-utils/commit/f867d0eaf7187793eb144f8b4971c9f944533d51) Thanks [@stipsan](https://github.com/stipsan)! - feat: auto-generate `package.json#sideEffects` from the build

  `@sanity/tsdown-config` now rewrites `sideEffects` after every build from the CSS assets,
  `.css.js` chunks, and JS files that import stylesheets the build produced. When nothing is
  side-effectful the field is set to `false`. Opt out with `sideEffects: false` to leave the
  field untouched. `@sanity/pkg-utils` forwards the same option from `package.config.ts`.

### Patch Changes

- [#3782](https://github.com/sanity-io/pkg-utils/pull/3782) [`c79915f`](https://github.com/sanity-io/pkg-utils/commit/c79915fc91f2261a3415d49e6adf5d5754567240) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency browserslist to ^4.29.6

## 0.32.0

### Minor Changes

- [#3780](https://github.com/sanity-io/pkg-utils/pull/3780) [`45cd20c`](https://github.com/sanity-io/pkg-utils/commit/45cd20c928ce15b1f5e597eb272420b7b0171dbd) Thanks [@stipsan](https://github.com/stipsan)! - Remove the `vanillaExtract` option.

  **BREAKING:** the `vanillaExtract` option and the `PackageVanillaExtractOptions` type are gone, and `@sanity/vanilla-extract-tsdown-plugin` is no longer a dependency. `defineConfig()` throws when `vanillaExtract` is set. To keep using vanilla-extract, append one of its own bundler plugins, for example `vanillaExtractPlugin()` from `@vanilla-extract/rollup-plugin`, to the `plugins` of the config `defineConfig()` returns (see the README), or move the styles to the `css` or `panda` options, which keep the conditional CSS export. `CssExportsOptions` is still exported.

## 0.31.6

### Patch Changes

- Updated dependencies []:
  - @sanity/vanilla-extract-tsdown-plugin@0.5.5

## 0.31.5

### Patch Changes

- [#3771](https://github.com/sanity-io/pkg-utils/pull/3771) [`7c0d36b`](https://github.com/sanity-io/pkg-utils/commit/7c0d36b53c247f95b268cf372af46748696c3a36) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency rolldown to ~1.3.3
- Updated dependencies [[`7c0d36b`](https://github.com/sanity-io/pkg-utils/commit/7c0d36b53c247f95b268cf372af46748696c3a36)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.5.4

## 0.31.4

### Patch Changes

- [#3746](https://github.com/sanity-io/pkg-utils/pull/3746) [`b62fa20`](https://github.com/sanity-io/pkg-utils/commit/b62fa20a7042b1f1480bd75d5f0e8bfaa6b49cc6) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency rolldown to ~1.3.2
- Updated dependencies [[`b62fa20`](https://github.com/sanity-io/pkg-utils/commit/b62fa20a7042b1f1480bd75d5f0e8bfaa6b49cc6)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.5.3

## 0.31.3

### Patch Changes

- [#3713](https://github.com/sanity-io/pkg-utils/pull/3713) [`ccf0d44`](https://github.com/sanity-io/pkg-utils/commit/ccf0d44571090d224f0ba559efb4f35c99ef8ead) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency browserslist to ^4.29.5

- [#3736](https://github.com/sanity-io/pkg-utils/pull/3736) [`34fbc5c`](https://github.com/sanity-io/pkg-utils/commit/34fbc5c4507e2e61d2592eea60be9764c2039e05) Thanks [@stipsan](https://github.com/stipsan)! - fix(deps): update dependency @microsoft/api-extractor to ^7.60.1

- [#3731](https://github.com/sanity-io/pkg-utils/pull/3731) [`0a83842`](https://github.com/sanity-io/pkg-utils/commit/0a838425afae4db31972920338082a3ecb1c50c4) Thanks [@stipsan](https://github.com/stipsan)! - fix(deps): update the rolldown/tsdown toolchain to latest (tsdown ^0.23.7, rolldown ~1.3.1, vite ^8.3.8, @vitejs/plugin-react ^6.3.0, @rolldown/plugin-babel ^0.3.1)

  - `@sanity/pkg-utils` passes `dts.tsc.newContext` and `dts.dtsOnly` instead of the options rolldown-plugin-dts 0.29/0.30 deprecated, and drops a leftover top-level `newContext` so the two levels cannot conflict. A declaration-only build that sets `dts.entry` applies that filter to the build inputs and omits `entry`, because rolldown-plugin-dts 0.30 rejects `entry` together with `dtsOnly`. A leading `./` on those patterns, as in `exports.source`, is ignored so the filter still matches.
  - `@sanity/tsdown-config`'s TSDoc check includes every `@types/*` package again when the tsconfig doesn't set `types`. API Extractor 7.60 bundles TypeScript 6, which defaults `types` to `[]`, so declarations that use an ambient global such as `React.JSX.Element` crashed the check with "Unable to follow symbol". The package now depends on API Extractor `^7.60.0`; 7.59 bundles TypeScript 5.9, which treats `types: ['*']` as a package name.
  - `PackageCssOptions` no longer includes tsdown's new `css: false` value.
  - Direct `tsdown` builds that keep the legacy `main`/`module` fields now get `"types": "./dist/index.d.cts"` instead of `./dist/index.d.ts`, matching `main`. tsdown always preferred the CJS declarations for this field; rolldown-plugin-dts 0.30 no longer hides them. `pkg build` writes the hand-written `types` value back after the canonical build, so packages built with `@sanity/pkg-utils` keep that field.

- Updated dependencies []:
  - @sanity/vanilla-extract-tsdown-plugin@0.5.2

## 0.31.2

### Patch Changes

- [#3658](https://github.com/sanity-io/pkg-utils/pull/3658) [`b4849ab`](https://github.com/sanity-io/pkg-utils/commit/b4849abd756bf4b55959630e182fd6f63c6a6d3b) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency browserslist to ^4.29.4

## 0.31.1

No changes in this release.

## 0.31.0

### Minor Changes

- [#3646](https://github.com/sanity-io/pkg-utils/pull/3646) [`95ad65a`](https://github.com/sanity-io/pkg-utils/commit/95ad65a64c67d632ba79cda5cbf6a5efc80f5b31) Thanks [@stipsan](https://github.com/stipsan)! - Add `panda.cascadeLayers`, passed through to `@sanity/pandacss-tsdown-plugin`. It defaults to `true`, so the Panda stylesheet keeps its cascade layers, as before; `panda: {cascadeLayers: false}` publishes it without them, so consumers can override its base styles without overriding its states. Switching the default to `false` is planned for a later release of its own, once `@sanity/ui` and `sanity` have adopted the option.

  A `panda` option the installed plugin doesn't have (`cascadeLayers` on a plugin before 0.2.0, say) now fails the config with the upgrade to make, instead of reaching a plugin that ignores it; the peer range still accepts every version of the plugin.

## 0.30.1

### Patch Changes

- [#3642](https://github.com/sanity-io/pkg-utils/pull/3642) [`158b317`](https://github.com/sanity-io/pkg-utils/commit/158b317bc5e6d2f395f828c47f75063fedd5b347) Thanks [@stipsan](https://github.com/stipsan)! - Fix how CSS targets and the `panda` option resolve:

  - `target: 'baseline-widely-available'` now transforms the CSS of `vanillaExtract`, `panda` and `css` for the browsers tsdown expands it to, instead of the `@sanity/browserslist-config` fallback. A browser you name next to the alias (`['chrome61', 'baseline-widely-available']`) keeps the lower of the two versions.
  - `panda` reads the top-level `target` from the final config, so a `target` you set with `mergeConfig()` after `defineConfig()` decides the browsers. An explicit `panda.target` or `panda.lightningcss.targets` still wins.
  - `panda` and `vanillaExtract` or `css` writing the same stylesheet is detected for `./`-prefixed names too, and a `css` option with `splitting` no longer counts as a conflict.
  - Enabling `panda` without `@sanity/pandacss-tsdown-plugin` installed explains how to install it.

  The target fixes apply with `@sanity/pandacss-tsdown-plugin` 0.1.0 as well.

## 0.30.0

### Minor Changes

- [#3639](https://github.com/sanity-io/pkg-utils/pull/3639) [`da36413`](https://github.com/sanity-io/pkg-utils/commit/da36413af1730826e4eccc17188cab022e186331) Thanks [@stipsan](https://github.com/stipsan)! - Add the `panda` option for packages styled with [Panda CSS](https://panda-css.com). Set `panda: true` to enable `@sanity/pandacss-tsdown-plugin` with the Sanity defaults, or pass an options object to customize it.

  By default:

  - the style calls that can be resolved statically are rewritten into class names, and the generated CSS is extracted into `dist/bundle.css`
  - the entry chunks that use Panda styles import the stylesheet
  - the stylesheet is published as a conditional `./bundle.css` export: the `browser` and `style` conditions select the CSS file, `node` and `default` a no-op JS shim, so the import also loads in Node.js

  The CSS syntax is transformed for the configured browsers — `panda.target`, falling back to the top-level `target`. When neither names browsers (for example `node20`), the browsers of `@sanity/browserslist-config` are used instead.

  Minification is opt-in:

  ```ts
  export default defineConfig({
    panda: {minify: true},
  })
  ```

  Setup: install `@sanity/pandacss-tsdown-plugin` as a dev dependency; it is an optional peer dependency of this package. `@pandacss/dev` is recommended — for the usual `"prepare": "panda codegen"` script and the `panda` CLI — but not required.

- [#3623](https://github.com/sanity-io/pkg-utils/pull/3623) [`04ff6bd`](https://github.com/sanity-io/pkg-utils/commit/04ff6bd13e6c2134749ecb2fbccfa53ec84ee0a0) Thanks [@stipsan](https://github.com/stipsan)! - `vanillaExtract.minify` and `css.minify` no longer default to `true`. CSS is left unminified unless `minify: true` is set. The CSS syntax-lowering `target` default is unchanged.

### Patch Changes

- [#3631](https://github.com/sanity-io/pkg-utils/pull/3631) [`648e64b`](https://github.com/sanity-io/pkg-utils/commit/648e64baeb8e8dd44933c46b7bcddca312ae6ec2) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency rolldown to ~1.2.14
- Updated dependencies [[`648e64b`](https://github.com/sanity-io/pkg-utils/commit/648e64baeb8e8dd44933c46b7bcddca312ae6ec2)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.5.1

## 0.29.0

### Minor Changes

- [#3618](https://github.com/sanity-io/pkg-utils/pull/3618) [`a5b59df`](https://github.com/sanity-io/pkg-utils/commit/a5b59dfe61b2ede3772488d7a669ace539feaef8) Thanks [@stipsan](https://github.com/stipsan)! - feat: add the opt-in `identifiers: 'safe'` option, keeping class names apart across package releases

  The default `'short'` identifiers hash only the package name and the file path, then append a counter of the identifiers generated in the file so far. So a release that reorders a file's styles reuses its class names for different rules: `._2mi48t0` is the Button loading overlay in `@sanity/ui` 4.4.2 and the Button root in 4.4.4, and pages that loaded the CSS of both releases styled the new Buttons with the old overlay rule.

  `identifiers: 'safe'` is `'short'` with the package version in the file-scope hash: `@emotion/hash(packageName + '@' + packageVersion + filePath)`, followed by the same base-36 counter, with the same `_` prefix when the name starts with a digit. The version is read from the same `package.json` as the package name. Every release gets its own class names, and the same release always builds the same ones. It is available in `@sanity/vanilla-extract-rolldown-plugin`, `@sanity/vanilla-extract-tsdown-plugin`, `@sanity/vanilla-extract-vite-plugin` (including `createCompiler`), and the `vanillaExtract` option of `@sanity/tsdown-config`:

  ```ts
  // tsdown.config.ts
  import {defineConfig} from '@sanity/tsdown-config'

  export default defineConfig({
    vanillaExtract: {identifiers: 'safe'},
  })
  ```

  The defaults are unchanged. `@sanity/vanilla-extract-integration` exports `resolveIdentifierOption()` and the `PluginIdentifierOption` type that implement the option, and `getPackageInfo()` now also returns the package `version`.

### Patch Changes

- Updated dependencies [[`a5b59df`](https://github.com/sanity-io/pkg-utils/commit/a5b59dfe61b2ede3772488d7a669ace539feaef8)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.5.0

## 0.28.9

### Patch Changes

- [#3616](https://github.com/sanity-io/pkg-utils/pull/3616) [`ad85626`](https://github.com/sanity-io/pkg-utils/commit/ad85626282f9fcc0a0c03cc7edeb0af96adaaaeb) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency oxc-transform-react to ^0.154.0

## 0.28.8

### Patch Changes

- [#3595](https://github.com/sanity-io/pkg-utils/pull/3595) [`dd545f3`](https://github.com/sanity-io/pkg-utils/commit/dd545f35be0805dc0e49d614d6b6341dc85e91cb) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update tsdown to ^0.23.1
- Updated dependencies [[`dd545f3`](https://github.com/sanity-io/pkg-utils/commit/dd545f35be0805dc0e49d614d6b6341dc85e91cb)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.4.8

## 0.28.7

### Patch Changes

- Updated dependencies []:
  - @sanity/vanilla-extract-tsdown-plugin@0.4.7

## 0.28.6

### Patch Changes

- [#3569](https://github.com/sanity-io/pkg-utils/pull/3569) [`5f50c99`](https://github.com/sanity-io/pkg-utils/commit/5f50c992bdcfb0e7da240ad0aedde8640c55e978) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency @microsoft/api-extractor to ^7.59.4

- [#3576](https://github.com/sanity-io/pkg-utils/pull/3576) [`a7d96e4`](https://github.com/sanity-io/pkg-utils/commit/a7d96e4bf4896b9633cfad130026ad9c24677fa6) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency rolldown to ~1.2.13
- Updated dependencies [[`a7d96e4`](https://github.com/sanity-io/pkg-utils/commit/a7d96e4bf4896b9633cfad130026ad9c24677fa6), [`d212bfa`](https://github.com/sanity-io/pkg-utils/commit/d212bfab59f5ae503e50eeb2b26b1a403ae55013)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.4.6

## 0.28.5

### Patch Changes

- [#3559](https://github.com/sanity-io/pkg-utils/pull/3559) [`54a7663`](https://github.com/sanity-io/pkg-utils/commit/54a7663931444aec329308470e82dd43ba247e6f) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency @vitejs/plugin-react to ^6.1.2

- [#3561](https://github.com/sanity-io/pkg-utils/pull/3561) [`809af9a`](https://github.com/sanity-io/pkg-utils/commit/809af9a945776d0e20aead6e4486dc5f513c54de) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency package-manager-detector to ^1.9.0
- Updated dependencies []:
  - @sanity/vanilla-extract-tsdown-plugin@0.4.5

## 0.28.4

### Patch Changes

- [#3534](https://github.com/sanity-io/pkg-utils/pull/3534) [`847e9c3`](https://github.com/sanity-io/pkg-utils/commit/847e9c326f728ad50625f7f22429c94b86037213) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency rolldown to ~1.2.12

- [#3541](https://github.com/sanity-io/pkg-utils/pull/3541) [`ea9ea1c`](https://github.com/sanity-io/pkg-utils/commit/ea9ea1cbf28aca0bfa37b3d1059e42f9acda2078) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency publint to ^0.3.25

- [#3546](https://github.com/sanity-io/pkg-utils/pull/3546) [`733c107`](https://github.com/sanity-io/pkg-utils/commit/733c107495828d0422d8de9458af07db6aa344cf) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency @microsoft/api-extractor to ^7.59.3

- [#3547](https://github.com/sanity-io/pkg-utils/pull/3547) [`db47390`](https://github.com/sanity-io/pkg-utils/commit/db473906e3581cca4de309882de54260d28fc16b) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency @microsoft/tsdoc-config to ^0.18.3

- [#3548](https://github.com/sanity-io/pkg-utils/pull/3548) [`3cc7ff8`](https://github.com/sanity-io/pkg-utils/commit/3cc7ff8e92ee1d4da77021b362fce3d5d849f168) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency browserslist to ^4.29.3
- Updated dependencies [[`847e9c3`](https://github.com/sanity-io/pkg-utils/commit/847e9c326f728ad50625f7f22429c94b86037213)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.4.4

## 0.28.3

### Patch Changes

- Updated dependencies []:
  - @sanity/vanilla-extract-tsdown-plugin@0.4.3

## 0.28.2

### Patch Changes

- [#3488](https://github.com/sanity-io/pkg-utils/pull/3488) [`76c7488`](https://github.com/sanity-io/pkg-utils/commit/76c7488ec1c047235a700541620219957aea9d39) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency @microsoft/api-extractor to ^7.59.2

- [#3504](https://github.com/sanity-io/pkg-utils/pull/3504) [`a709c9e`](https://github.com/sanity-io/pkg-utils/commit/a709c9e7ae7da1ff8e4c3e4c5e5f0c50c4a914e7) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency browserslist to ^4.29.1

- [#3513](https://github.com/sanity-io/pkg-utils/pull/3513) [`9f1d9fa`](https://github.com/sanity-io/pkg-utils/commit/9f1d9fae2654b9bc053dc90c5320b01d83617a0e) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency rolldown to ~1.2.11
- Updated dependencies [[`9f1d9fa`](https://github.com/sanity-io/pkg-utils/commit/9f1d9fae2654b9bc053dc90c5320b01d83617a0e)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.4.2

## 0.28.1

### Patch Changes

- [#3424](https://github.com/sanity-io/pkg-utils/pull/3424) [`232d6ea`](https://github.com/sanity-io/pkg-utils/commit/232d6ea8a088b0202db3085b9141ff9d4b124d3f) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency @microsoft/api-extractor to ^7.59.1

- [#3440](https://github.com/sanity-io/pkg-utils/pull/3440) [`4c451e1`](https://github.com/sanity-io/pkg-utils/commit/4c451e1de65fba02b3cc0860c128a4b5deec43ba) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency browserslist to ^4.29.0

- [#3441](https://github.com/sanity-io/pkg-utils/pull/3441) [`7bbcee4`](https://github.com/sanity-io/pkg-utils/commit/7bbcee4954f966d5aa1f8801d5658f37ac269f77) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency rolldown to ~1.2.9

- [#3449](https://github.com/sanity-io/pkg-utils/pull/3449) [`857c2dd`](https://github.com/sanity-io/pkg-utils/commit/857c2dd27ad9786f1d3c8e6a4cfeddce54b300d8) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency @microsoft/tsdoc-config to ^0.18.2
- Updated dependencies [[`7bbcee4`](https://github.com/sanity-io/pkg-utils/commit/7bbcee4954f966d5aa1f8801d5658f37ac269f77)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.4.1

## 0.28.0

### Minor Changes

- [#3406](https://github.com/sanity-io/pkg-utils/pull/3406) [`5372ae6`](https://github.com/sanity-io/pkg-utils/commit/5372ae63601ad17ddebf5478160330c66f764a29) Thanks [@stipsan](https://github.com/stipsan)! - Upgrade tsdown and `@tsdown/css` to 0.23.

  **BREAKING:** the `@sanity/tsdown-config` and `@sanity/vanilla-extract-tsdown-plugin`
  `tsdown` peer range is now `^0.23.0`; tsdown 0.22 is no longer supported. Node.js 25
  can no longer run either package or `pkg build`. Use Node `^22.18.0`, `^24.11.0`, or
  `>=26.0.0`.

  tsdown 0.23 removes deprecated config options. Replace `dts.tsgo: true` and
  `dts.oxc: true` with `dts.generator: 'tsgo'` and `dts.generator: 'oxc'`.
  Replace `dts.oxc: false` with `dts.generator: 'tsc'`. Remove `dts.cjsReexport`.
  Replace `dts.volarPlugins` with `dts.customLanguages` and rename each language's
  `create` hook to `createVolarPlugins`.
  Under `deps`, replace `skipNodeModulesBundle: true` with `neverBundle: true`
  and `onlyAllowBundle` with `onlyBundle`.

  `deps.resolveDepSubpath: true` preserves the old dependency-specifier behavior.
  `pkg watch` now closes tsdown's native watch handle, including its Rolldown watchers
  and keyboard-shortcut resources, and sets `ignoreWatch` on `package.json` and
  `tsconfig.json` so tsdown does not restart itself and orphan a watcher that abort
  cannot close. CSS builds now need `@tsdown/css@0.23.0`, the exact version tsdown 0.23
  pins.

  tsdown 0.23 also emits declarations with inline `export declare` modifiers instead of
  a trailing export list. A `.d.ts` with no export statement is an export context, so a
  type that the source left unexported becomes part of the published API. Export the
  types you mean to publish and tag them `@public`.

### Patch Changes

- [#3388](https://github.com/sanity-io/pkg-utils/pull/3388) [`7edcb76`](https://github.com/sanity-io/pkg-utils/commit/7edcb769b9598b1981bd8546b4939148fdbedefa) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency rolldown to ~1.2.7
- Updated dependencies [[`7edcb76`](https://github.com/sanity-io/pkg-utils/commit/7edcb769b9598b1981bd8546b4939148fdbedefa), [`5372ae6`](https://github.com/sanity-io/pkg-utils/commit/5372ae63601ad17ddebf5478160330c66f764a29)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.4.0

## 0.27.1

### Patch Changes

- [#3348](https://github.com/sanity-io/pkg-utils/pull/3348) [`4abbbe4`](https://github.com/sanity-io/pkg-utils/commit/4abbbe40e5c1cfd57f5afdcdc82533a62f51f08d) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency rolldown to ~1.2.6

- [#3361](https://github.com/sanity-io/pkg-utils/pull/3361) [`b7ca997`](https://github.com/sanity-io/pkg-utils/commit/b7ca997401cda4e370d8eddbdfcf7fdea46e4ae6) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency @vitejs/plugin-react to ^6.1.1
- Updated dependencies [[`4abbbe4`](https://github.com/sanity-io/pkg-utils/commit/4abbbe40e5c1cfd57f5afdcdc82533a62f51f08d)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.3.6

## 0.27.0

### Minor Changes

- [#3320](https://github.com/sanity-io/pkg-utils/pull/3320) [`8d15fe5`](https://github.com/sanity-io/pkg-utils/commit/8d15fe5f622624755059b86dc12385011e7b55ac) Thanks [@stipsan](https://github.com/stipsan)! - **Breaking:** the babel pipeline is opt-in. `reactCompiler` defaults to `transform: 'oxc'`, and `@rolldown/plugin-babel` + `@babel/core` are optional peer dependencies instead of dependencies. To stay on babel: set `transform: 'babel'` and `pnpm add -D @rolldown/plugin-babel @babel/core babel-plugin-react-compiler`.

### Patch Changes

- Updated dependencies []:
  - @sanity/vanilla-extract-tsdown-plugin@0.3.5

## 0.26.2

### Patch Changes

- [#3317](https://github.com/sanity-io/pkg-utils/pull/3317) [`dd6510f`](https://github.com/sanity-io/pkg-utils/commit/dd6510f1277d9cd37254b40d48bf1bb60d75e367) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency rolldown to ~1.2.5

- Updated dependencies [[`dd6510f`](https://github.com/sanity-io/pkg-utils/commit/dd6510f1277d9cd37254b40d48bf1bb60d75e367)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.3.4

## 0.26.1

### Patch Changes

- [#3332](https://github.com/sanity-io/pkg-utils/pull/3332) [`39567ea`](https://github.com/sanity-io/pkg-utils/commit/39567ea66d624c81013aee38310d6e00fc02579c) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency @microsoft/api-extractor to ^7.58.13

- [#3334](https://github.com/sanity-io/pkg-utils/pull/3334) [`8aa45df`](https://github.com/sanity-io/pkg-utils/commit/8aa45df1f26b970dc0fcf9965e5dcb58f9684526) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency publint to ^0.3.24

- [#3338](https://github.com/sanity-io/pkg-utils/pull/3338) [`c22bbd1`](https://github.com/sanity-io/pkg-utils/commit/c22bbd1665562dda2b4de6e7b435d4832d256410) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency @microsoft/api-extractor to ^7.59.0

- [#3319](https://github.com/sanity-io/pkg-utils/pull/3319) [`f4ce0f7`](https://github.com/sanity-io/pkg-utils/commit/f4ce0f7e1e02fd7843267d7302d3ecfd7ebfb23c) Thanks [@stipsan](https://github.com/stipsan)! - Installing only one of the optional React Compiler packages no longer breaks `defineConfig()`'s types. The missing package's typings used to degrade to `any` and collapse the `ReactCompilerOptions` union, so every `reactCompiler` config resolved to the `reactServer: true` overload (`Promise<UserConfig[]>`) unless consumers stubbed the missing module. Now the uninstalled branch degrades to just `transform`/`reactServer` while the installed one keeps its real typings — stubs like sanity-io/ui's `typings/babel-plugin-react-compiler.d.ts` can be deleted.

- Updated dependencies [[`8aa45df`](https://github.com/sanity-io/pkg-utils/commit/8aa45df1f26b970dc0fcf9965e5dcb58f9684526)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.3.3

## 0.26.0

### Minor Changes

- [#3312](https://github.com/sanity-io/pkg-utils/pull/3312) [`24bfc3f`](https://github.com/sanity-io/pkg-utils/commit/24bfc3f7304f7362553622ce770bc32a9fdd38e8) Thanks [@stipsan](https://github.com/stipsan)! - Add `reactCompiler.transform` to pick the React Compiler implementation: `'babel'` (the default, runs `babel-plugin-react-compiler`) or the experimental `'oxc'` (runs `oxc-transform-react`, the Rust port — one native pass for React Compiler + TypeScript/JSX). Both compilers are optional peer dependencies.

## 0.25.0

### Minor Changes

- [#3310](https://github.com/sanity-io/pkg-utils/pull/3310) [`171251e`](https://github.com/sanity-io/pkg-utils/commit/171251ee840ea66a133fcb8c5aa72a19e609d235) Thanks [@stipsan](https://github.com/stipsan)! - Add a `bundleAnalyzer` option that wires Rolldown's experimental markdown bundle analyzer.

  `true` selects `format: 'md'` (an LLM-friendly `analyze-data.md` in `outDir`) rather than the plugin's own JSON default, so an env-gated opt-in is enough:

  ```ts
  bundleAnalyzer: process.env.ENABLE_BUNDLE_ANALYZER === 'true'
  ```

  Pass an object to customize `format` / `fileName`. The report is not a publishable artifact — exclude it from `package.json` `files` (e.g. `"!dist/analyze-data.md"`). `@sanity/pkg-utils` forwards the same option from `package.config.ts`.

## 0.24.2

### Patch Changes

- [#3297](https://github.com/sanity-io/pkg-utils/pull/3297) [`5496b49`](https://github.com/sanity-io/pkg-utils/commit/5496b49a8ce776af68a9c4f71715c52270b398b6) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency rolldown to ~1.2.4

- [#3288](https://github.com/sanity-io/pkg-utils/pull/3288) [`5bfa760`](https://github.com/sanity-io/pkg-utils/commit/5bfa76059aaf49793cc537b5c78b41a9466f858b) Thanks [@stipsan](https://github.com/stipsan)! - Stop flagging the synthesized namespace wrappers of the declaration bundler with `ae-missing-release-tag`.

  Namespace re-exports (`export * as ns from './module'`, or `import * as ns` + `export {ns}`) make the declaration bundling pass synthesize a `declare namespace <module>_d_exports {…}` wrapper that drops the doc comment of the re-export statement, so the wrapper could never carry a release tag and there was no userland fix short of downgrading the rule for the whole package. The TSDoc check now recognizes those wrappers (the interop naming, declared as a namespace in the entry or a shared chunk, a body that only re-exports sibling declarations, and re-exported under an alias) and exempts them from `ae-missing-release-tag`, like API Extractor's own rollups never checked the equivalent namespace. Everything else, including user namespaces that merely resemble the interop naming, stays checked: a namespace that declares members of its own is yours to tag, even when the bundler's deconflicting hands it a wrapper-shaped name.

- Updated dependencies [[`5496b49`](https://github.com/sanity-io/pkg-utils/commit/5496b49a8ce776af68a9c4f71715c52270b398b6)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.3.2

## 0.24.1

### Patch Changes

- [#3214](https://github.com/sanity-io/pkg-utils/pull/3214) [`23788f8`](https://github.com/sanity-io/pkg-utils/commit/23788f85919c8d4b511110e5f93494d41506a4e0) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency rolldown to ~1.2.3

- [#3271](https://github.com/sanity-io/pkg-utils/pull/3271) [`f489697`](https://github.com/sanity-io/pkg-utils/commit/f489697576bf97a259e0a9a63162b66b5439f1ff) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency browserslist to ^4.28.8

- Updated dependencies [[`23788f8`](https://github.com/sanity-io/pkg-utils/commit/23788f85919c8d4b511110e5f93494d41506a4e0)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.3.1

## 0.24.0

### Minor Changes

- [#3250](https://github.com/sanity-io/pkg-utils/pull/3250) [`33e7b93`](https://github.com/sanity-io/pkg-utils/commit/33e7b932ea5d30787667c30fdbf6901c087c092b) Thanks [@stipsan](https://github.com/stipsan)! - Move the conditional CSS export from `inject.nodeCompat` to `exports.nodeCompat`, and give `@tsdown/css` output the same treatment.

  `nodeCompat` configures how the CSS file is published, not how the import is injected, so it moves to a dedicated `exports` option. `inject` and `exports` are now independent: `inject` prepends an import of the CSS to entry chunks, while `exports` publishes it as the `./<fileName>` export subpath (which also makes any injected import self-referential). `exports: true` declares a plain string export for browser-only packages; `exports: {nodeCompat: true}` declares the conditional export and emits the no-op JS shim plus its `.d.ts`. `inject: {nodeCompat: true}` keeps working, normalized to `{inject: true, exports: {nodeCompat: true}}` with a deprecation warning; an explicit `exports` wins over it.

  `@sanity/tsdown-config` gains a `css.exports` option implementing the same pattern on top of `@tsdown/css` (an optional peer dependency), which compiles CSS but has no node-shim concept of its own — its `inject` emits a relative import that throws in runtimes that cannot load `.css` files.

  `@sanity/pkg-utils` gains a `css` option, and builds a `.css` export subpath that declares a `source`:

  ```json
  "./ui/styles.css": {"source": "./src/ui/styles.css"}
  ```

  `pkg build` compiles it to `dist/ui/styles.css` with the same minify and lowering settings `vanillaExtract` gets, emits the shim, and fills in the `types`/`browser`/`style`/`node`/`default` conditions. `@sanity/parse-package-json` exposes the new `parseCssExports` for reading those subpaths, and `parseExports` no longer returns them as JS entries.

- [#3253](https://github.com/sanity-io/pkg-utils/pull/3253) [`bc16006`](https://github.com/sanity-io/pkg-utils/commit/bc1600690343a7c3bdedd94928cb77b40f7b93b2) Thanks [@stipsan](https://github.com/stipsan)! - Suppress `CIRCULAR_DEPENDENCY` warnings from the declaration bundling pass by default, and add a `suppressWarnings` option.

  `defineConfig` enables Rolldown's `checks.circularDependency`, which also reports cycles between the emitted `.d.ts` modules. Those imports are type-only and erased at runtime, so the cycles carry none of the hazards the check exists to surface, and they're unavoidable for mutually referencing public types — in [sanity-io/sanity#13753](https://github.com/sanity-io/sanity/pull/13753) 109 of 136 cycle warnings were declaration-only, drowning out the 27 real ones. The config now sets tsdown's `suppressWarnings` to drop warnings whose **entire** cycle consists of declaration files (`.d.ts`/`.d.mts`/`.d.cts`); a cycle that includes even one runtime module still warns. Consumers that filtered these out themselves (like `@repo/tsdown.config` in `sanity-io/sanity`) can drop their own predicate.

  The new `suppressWarnings` option takes tsdown's own value shapes (strings matched with `includes`, regular expressions matched with `test`, or a predicate) and is OR'd with the built-in suppression, so per-package suppressions can't silently undo it. Merging `suppressWarnings` over the returned config still replaces the default entirely (`mergeConfig` replaces functions), which is the escape hatch for restoring every warning: `mergeConfig(await defineConfig(), {suppressWarnings: () => false})`.

  tsdown added `suppressWarnings` in `0.22.7`, so the `tsdown` peer range is raised from `^0.22.5` to `^0.22.7`. On `0.22.5`/`0.22.6` the option is silently ignored (the cycle warnings keep appearing) and the `UserConfig['suppressWarnings']` indexed access in the published declarations does not resolve.

- [#3246](https://github.com/sanity-io/pkg-utils/pull/3246) [`c1106f1`](https://github.com/sanity-io/pkg-utils/commit/c1106f18091be74fcd4b2d989fb848c3b5a00445) Thanks [@stipsan](https://github.com/stipsan)! - Move the `tsdoc` feature (API Extractor TSDoc/release-tag checking) from `@sanity/pkg-utils` into `@sanity/tsdown-config`.

  In `@sanity/tsdown-config` the option is `false` by default; set `tsdoc: true` (or an options object) to run the check after the build via tsdown's `build:done` hook. The checker lives at `@sanity/tsdown-config/tsdoc` and is lazy-loaded from the root config, so API Extractor is not part of the default entry's module graph. `@sanity/pkg-utils` continues enabling it by default (`tsdoc: true`) when composing the config, and still runs it during `pkg check` via `checkTsdoc` from `@sanity/tsdown-config/tsdoc`.

### Patch Changes

- [#3252](https://github.com/sanity-io/pkg-utils/pull/3252) [`d952984`](https://github.com/sanity-io/pkg-utils/commit/d95298486a2af3f4c26408108cce4efe3a5d4af2) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency publint to ^0.3.23

- Updated dependencies [[`33e7b93`](https://github.com/sanity-io/pkg-utils/commit/33e7b932ea5d30787667c30fdbf6901c087c092b), [`d952984`](https://github.com/sanity-io/pkg-utils/commit/d95298486a2af3f4c26408108cce4efe3a5d4af2)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.3.0

## 0.23.0

### Minor Changes

- [#3238](https://github.com/sanity-io/pkg-utils/pull/3238) [`e19e63e`](https://github.com/sanity-io/pkg-utils/commit/e19e63eb41532c544f0759725bd8526b6acae013) Thanks [@stipsan](https://github.com/stipsan)! - Default `exports.enabled` to `true` instead of `'local-only'`.

  Gating on `CI` via `'local-only'`/`'ci-only'` surprised environments that set `CI=true` without meaning "don't rewrite package.json" (notably Cursor Cloud and GitHub Copilot)

### Patch Changes

- Updated dependencies []:
  - @sanity/vanilla-extract-tsdown-plugin@0.2.13

## 0.22.0

### Minor Changes

- [#3221](https://github.com/sanity-io/pkg-utils/pull/3221) [`125080f`](https://github.com/sanity-io/pkg-utils/commit/125080f8b0fb748150422bc4a464f487d804f4db) Thanks [@stipsan](https://github.com/stipsan)! - Make `defineConfig` a composable base for programmatic hosts (like the upcoming tsdown-powered `@sanity/pkg-utils`):

  - New `cwd` option: forwarded to tsdown's own `cwd`, and used for the package-manager detection behind the `devExports` default instead of `process.cwd()` — so builds driven programmatically for a package in another directory resolve the right defaults.
  - Package-manager detection only runs when it can affect the outcome: it exists solely to decide the pnpm-gated `devExports: true` default, so it is skipped when the userland `exports` value replaces the defaults (`false`, `true`, a bare CI condition) or sets `devExports` explicitly. Explicit configs behave identically across package managers, with no filesystem probing.
  - The composition contract is now documented and covered by tests: `defineConfig()` output is a `mergeConfig`-safe base — `plugins` append (never clobbering the React Compiler / vanilla-extract plugins this config sets up), plain objects deep-merge, and scalars/non-plugin arrays replace.
  - **Node 20 support is dropped**: `engines.node` is now `^22.18.0 || >=24.11.0`, matching tsdown's own requirement. The previous `>=20.19 <22` range was unachievable in practice — this package only executes inside tsdown's process, which already requires Node `^22.18.0`.

### Patch Changes

- Updated dependencies []:
  - @sanity/vanilla-extract-tsdown-plugin@0.2.12

## 0.21.3

### Patch Changes

- [#3205](https://github.com/sanity-io/pkg-utils/pull/3205) [`6b1d707`](https://github.com/sanity-io/pkg-utils/commit/6b1d7074e1bc277b9e0a54f941c91c8980ddacec) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency @vitejs/plugin-react to ^6.0.5

## 0.21.2

### Patch Changes

- Updated dependencies [[`17cfcbe`](https://github.com/sanity-io/pkg-utils/commit/17cfcbe73a4e9f972e74baeb4e8d7a4bb0a960b3)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.2.11

## 0.21.1

### Patch Changes

- [#3132](https://github.com/sanity-io/pkg-utils/pull/3132) [`e400791`](https://github.com/sanity-io/pkg-utils/commit/e400791579aaf1fe04f81ee8ff79b5d6218a0ea8) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency browserslist to ^4.28.7

- [#3133](https://github.com/sanity-io/pkg-utils/pull/3133) [`d60da06`](https://github.com/sanity-io/pkg-utils/commit/d60da06b34a3634fd35740f6e4cead5b2a6a0c31) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency publint to ^0.3.22

- [#3158](https://github.com/sanity-io/pkg-utils/pull/3158) [`eaa211f`](https://github.com/sanity-io/pkg-utils/commit/eaa211fdac3dfd3abb749bae796e5f2213003294) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency package-manager-detector to ^1.8.0

- [#3154](https://github.com/sanity-io/pkg-utils/pull/3154) [`523fb8c`](https://github.com/sanity-io/pkg-utils/commit/523fb8c21c5a9800084886985d53ef6d3b7e1538) Thanks [@stipsan](https://github.com/stipsan)! - fix(deps): update dependency tsdown to ^0.22.14

- Updated dependencies [[`d60da06`](https://github.com/sanity-io/pkg-utils/commit/d60da06b34a3634fd35740f6e4cead5b2a6a0c31), [`523fb8c`](https://github.com/sanity-io/pkg-utils/commit/523fb8c21c5a9800084886985d53ef6d3b7e1538)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.2.10

## 0.21.0

### Minor Changes

- [#3143](https://github.com/sanity-io/pkg-utils/pull/3143) [`4a7b12d`](https://github.com/sanity-io/pkg-utils/commit/4a7b12d98bd9de1b0c7d497fe17150fdfad2acc0) Thanks [@stipsan](https://github.com/stipsan)! - Add `reactServer` to the `reactCompiler` options, for libraries that render in React Server Components. It's experimental (`@alpha`) and not covered by semver: it can change behavior or be removed entirely in a minor version.

  ```ts
  import {defineConfig} from '@sanity/tsdown-config'

  export default defineConfig({
    tsconfig: 'tsconfig.dist.json',
    reactCompiler: {target: '19', reactServer: true},
  })
  ```

  React Server Components refuse to load React Compiler output (`react/compiler-runtime` throws in the `react-server` environment), so libraries that ship compiled code are expected to [publish two entrypoints](https://github.com/facebook/react/issues/31702). `reactServer: true` bakes that pattern in: every entry is built twice from the same source, and the only difference is that React Compiler auto-memoization is applied to the non-`react-server` output. The uncompiled build lands next to the compiled one (`dist/index.js` ↔ `dist/index.react-server.js`), and when the `exports` feature is enabled every entry export gains a `react-server` condition:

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

  Nothing is stripped from either output, so pair it with deleting manual `useMemo`/`useCallback` calls from the source: server components stop paying for memoization that cannot pay off (they render exactly once), and client components get the compiler's finer-grained auto-memoization instead.

### Patch Changes

- [#3131](https://github.com/sanity-io/pkg-utils/pull/3131) [`3dcad6c`](https://github.com/sanity-io/pkg-utils/commit/3dcad6c7c26da677a87fe5875f9feb43e0af975e) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency @vitejs/plugin-react to ^6.0.4

## 0.20.0

### Minor Changes

- [#3122](https://github.com/sanity-io/pkg-utils/pull/3122) [`4d1d32f`](https://github.com/sanity-io/pkg-utils/commit/4d1d32f0bd57a3a23008b477c2407ca9eb215c9b) Thanks [@stipsan](https://github.com/stipsan)! - The default `minify` compress pass now preserves function and class names
  (`compress: {keepNames: {function: true, class: true}}`, previously `compress: true`).

  The compress pass strips otherwise-unreferenced names - most notably the inner name
  in `forwardRef(function Button(…) {…})`, which React DevTools reads via `Function.name`. That
  name is the tree-shakeable alternative to a top-level `Button.displayName = '…'` assignment (a
  side effect that pins unused components into consumer bundles, see
  [sanity-io/ui#2435](https://github.com/sanity-io/ui/pull/2435)), and once stripped at publish
  time it is unrecoverable in userland. Keeping the names costs a fraction of a kilobyte in the
  published dist and nothing in final app bundles - consumers' production builds minify
  `node_modules` again anyway (and can opt into their own `keepNames`/`keep_fnames` for readable
  production profiling, which only works if the library kept the names in the first place).

  Packages that already apply this override on top of `defineConfig` (like `@sanity/ui`) can
  remove it. To restore the previous behavior, merge over the returned config:

  ```ts
  import {defineConfig} from '@sanity/tsdown-config'
  import {mergeConfig} from 'tsdown'

  export default mergeConfig(await defineConfig(), {minify: {compress: true}})
  ```

### Patch Changes

- [#3113](https://github.com/sanity-io/pkg-utils/pull/3113) [`dceee04`](https://github.com/sanity-io/pkg-utils/commit/dceee045e2115f89784ba01acd8a6861ec8da579) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency tsdown to ^0.22.13

- Updated dependencies [[`dceee04`](https://github.com/sanity-io/pkg-utils/commit/dceee045e2115f89784ba01acd8a6861ec8da579)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.2.9

## 0.19.6

### Patch Changes

- [#3106](https://github.com/sanity-io/pkg-utils/pull/3106) [`f180e02`](https://github.com/sanity-io/pkg-utils/commit/f180e022908ad555756e013b20cb589a34703954) Thanks [@copilot-swe-agent](https://github.com/apps/copilot-swe-agent)! - Update `lightningcss` to `^1.33.0` and `yuku-parser` to `^0.7.0`.

- Updated dependencies []:
  - @sanity/vanilla-extract-tsdown-plugin@0.2.8

## 0.19.5

### Patch Changes

- [#3096](https://github.com/sanity-io/pkg-utils/pull/3096) [`aac3364`](https://github.com/sanity-io/pkg-utils/commit/aac3364216b6c0f3d361d4068da0224c3335ab0f) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency tsdown to ^0.22.12

- Updated dependencies [[`aac3364`](https://github.com/sanity-io/pkg-utils/commit/aac3364216b6c0f3d361d4068da0224c3335ab0f)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.2.7

## 0.19.4

### Patch Changes

- [#3089](https://github.com/sanity-io/pkg-utils/pull/3089) [`412881b`](https://github.com/sanity-io/pkg-utils/commit/412881b552f8c5315c12d961da903b4836581646) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency tsdown to ^0.22.11

- [#3086](https://github.com/sanity-io/pkg-utils/pull/3086) [`b900be5`](https://github.com/sanity-io/pkg-utils/commit/b900be54f65dcfb4fabe2636b4a0380b01330209) Thanks [@stipsan](https://github.com/stipsan)! - Stop emitting a redundant `bundle.css.d.ts` alongside the vanilla-extract CSS shim.

  The conditional `./bundle.css` export already has an explicit `types` condition pointing at `bundle-css.d.ts`, so TypeScript never needs a sibling declaration for the CSS file itself. Compat mode now emits only that one declaration (plus `bundle-css.js` and `bundle.css`).

  `cssFileDtsFileName` is no longer exported from `@sanity/vanilla-extract-rolldown-plugin` (0.x breaking API change → minor).

- Updated dependencies [[`412881b`](https://github.com/sanity-io/pkg-utils/commit/412881b552f8c5315c12d961da903b4836581646), [`b900be5`](https://github.com/sanity-io/pkg-utils/commit/b900be54f65dcfb4fabe2636b4a0380b01330209)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.2.6

## 0.19.3

### Patch Changes

- Updated dependencies []:
  - @sanity/vanilla-extract-tsdown-plugin@0.2.5

## 0.19.2

### Patch Changes

- [#3077](https://github.com/sanity-io/pkg-utils/pull/3077) [`9ec6ff3`](https://github.com/sanity-io/pkg-utils/commit/9ec6ff3c27fb26da8265cbd3733a0260ee833baa) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency tsdown to ^0.22.9

- Updated dependencies [[`9ec6ff3`](https://github.com/sanity-io/pkg-utils/commit/9ec6ff3c27fb26da8265cbd3733a0260ee833baa)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.2.4

## 0.19.1

### Patch Changes

- [#3058](https://github.com/sanity-io/pkg-utils/pull/3058) [`685f9c6`](https://github.com/sanity-io/pkg-utils/commit/685f9c6015ba69c9efcb201745a395bf663088b4) Thanks [@stipsan](https://github.com/stipsan)! - Align every rolldown copy on the version vite 8 pins (`1.1.5`, via a pnpm override and `~1.1.5`/`1.1.5` ranges) so vite, tsdown, rolldown-plugin-dts, and the workspace packages all share one copy — and one `Plugin` type, making the cross-version `@ts-expect-error` suppressions from [#3051](https://github.com/sanity-io/pkg-utils/issues/3051) unnecessary. To be bumped when vite updates its pinned rolldown.

- [#3045](https://github.com/sanity-io/pkg-utils/pull/3045) [`3020923`](https://github.com/sanity-io/pkg-utils/commit/30209234b7b8ce6bbb5a3895747d1522d5ee2605) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency rolldown to v1.2.0

- Updated dependencies [[`685f9c6`](https://github.com/sanity-io/pkg-utils/commit/685f9c6015ba69c9efcb201745a395bf663088b4), [`3020923`](https://github.com/sanity-io/pkg-utils/commit/30209234b7b8ce6bbb5a3895747d1522d5ee2605)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.2.3

## 0.19.0

### Minor Changes

- [#3059](https://github.com/sanity-io/pkg-utils/pull/3059) [`b328999`](https://github.com/sanity-io/pkg-utils/commit/b328999836df27ac878c1db8214163b70840cf9a) Thanks [@stipsan](https://github.com/stipsan)! - Enable Rolldown's `checks.circularDependency` warning by default (Rolldown itself defaults it to `false`), so import cycles surface during Sanity library builds. Override with `mergeConfig(..., {checks: {circularDependency: false}})` if needed.

- [#3050](https://github.com/sanity-io/pkg-utils/pull/3050) [`8aa451c`](https://github.com/sanity-io/pkg-utils/commit/8aa451c84675e9c57dc7238525449f48fc7dcf05) Thanks [@stipsan](https://github.com/stipsan)! - Expose tsdown's experimental `css` option on `PackageOptions` and forward it as-is (requires `@tsdown/css` in the project — this package does not depend on it). Safe to combine with `vanillaExtract` for packages that use both vanilla-extract and CSS modules; the pipelines write to `bundle.css` and `style.css` by default and do not collide.

## 0.18.0

### Minor Changes

- [#3048](https://github.com/sanity-io/pkg-utils/pull/3048) [`6824773`](https://github.com/sanity-io/pkg-utils/commit/682477382fd700b791210fe2b4feb0a151d7652c) Thanks [@stipsan](https://github.com/stipsan)! - Expose tsdown's `clean` option on `PackageOptions` so packages can clean folders before build (prefer `clean: ['dist', …]` over a separate `package.json` `"clean"` script) without `mergeConfig`

## 0.17.2

### Patch Changes

- Updated dependencies [[`bfd86fa`](https://github.com/sanity-io/pkg-utils/commit/bfd86fa8bcd52ed01bfc0cd5302376f5ae09088d)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.2.2

## 0.17.1

### Patch Changes

- [#3043](https://github.com/sanity-io/pkg-utils/pull/3043) [`f076033`](https://github.com/sanity-io/pkg-utils/commit/f076033a19737ed8e7d0a0e8395721e4a3d04f24) Thanks [@stipsan](https://github.com/stipsan)! - Rename the vanilla-extract node/SSR CSS shim from `bundle.css.js` to `bundle-css.js`, and add an explicit `types` condition to the conditional `./bundle.css` export.

  `bundle.css.js` matches vanilla-extract's `cssFileFilter` (`/\.css\.(js|…)$/`), so Vite plugins (notably `@sanity/vanilla-extract-vite-plugin` via Vite's `ModuleRunner`) would try to evaluate the empty shim as `.css.ts` output and throw. The public `./bundle.css` export subpath is unchanged; only the on-disk shim (and its `node`/`default` export targets) move to `bundle-css.js`, with matching `bundle-css.d.ts` / `bundle.css.d.ts` companions for both export targets.

  Since the shim's basename no longer matches the CSS file's basename, TypeScript's extension-substitution fallback (stripping `.js` to find a sibling `.d.ts`) would now resolve a different file than before - and that fallback is being deprecated in TypeScript itself (microsoft/TypeScript#50762). The conditional export now points a `types` condition directly at the shim's declaration file instead of relying on it:

  ```json
  "./bundle.css": {
    "types": "./dist/bundle-css.d.ts",
    "browser": "./dist/bundle.css",
    "style": "./dist/bundle.css",
    "node": "./dist/bundle-css.js",
    "default": "./dist/bundle-css.js"
  }
  ```

  Rebuilding a package with compat mode on rewrites `package.json` automatically.

- Updated dependencies [[`f076033`](https://github.com/sanity-io/pkg-utils/commit/f076033a19737ed8e7d0a0e8395721e4a3d04f24)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.2.1

## 0.17.0

### Minor Changes

- [#3032](https://github.com/sanity-io/pkg-utils/pull/3032) [`229154b`](https://github.com/sanity-io/pkg-utils/commit/229154b8959194d564667e16940b62b367a85c2a) Thanks [@stipsan](https://github.com/stipsan)! - feat: CSS syntax lowering and minification now follow the `css` defaults of `@tsdown/css` exactly, and the `@sanity/browserslist-config` opinion moved up into `@sanity/tsdown-config`:

  - `@sanity/vanilla-extract-rolldown-plugin` (and the tsdown plugin wrapping it) no longer depends on `browserslist`/`@sanity/browserslist-config`. Like `css.target` in `@tsdown/css`, syntax lowering is skipped when no `target` is configured anywhere (the option, or the host-resolved top-level `target` — e.g. derived from `engines.node`), or when the configured targets name no browsers (e.g. `'node20'`); `target: false` stays the explicit off switch.
  - `minify` now defaults to `false`, matching `css.minify` in `@tsdown/css` (extracted CSS was previously minified by default).
  - New `lightningcss` option, like `css.lightningcss` in `@tsdown/css`: options passed through to lightningcss's `transform()`, where `lightningcss.targets` takes precedence over the esbuild-style `target` and the plugin-managed fields (`minify`, `cssModules`) win over their lightningcss counterparts. `esbuildTargetToLightningCSS` is exported for hosts that need to convert or inspect esbuild-style targets.
  - `@sanity/tsdown-config` preserves the Sanity-flavored defaults at its level (and now owns the `browserslist`, `@sanity/browserslist-config`, and `lightningcss` dependencies): when the effective CSS target (`vanillaExtract.target`, falling back to the top-level `target`) is undefined or names no browsers, the lowering targets are resolved from `@sanity/browserslist-config` and passed through `lightningcss.targets`. `target: false` (at either level) disables lowering entirely, and a user-provided `lightningcss.targets` wins over the fallback. `vanillaExtract.minify` keeps defaulting to `true` there — published Sanity libraries ship minified CSS, unlike the bare plugins — so nothing changes for `@sanity/tsdown-config` users.

### Patch Changes

- [#3032](https://github.com/sanity-io/pkg-utils/pull/3032) [`229154b`](https://github.com/sanity-io/pkg-utils/commit/229154b8959194d564667e16940b62b367a85c2a) Thanks [@stipsan](https://github.com/stipsan)! - fix: use a literal `@` instead of the percent-encoded `%40` in the `homepage` links to the `packages/@sanity/*` directories, so the URLs read cleanly in the npm UI (GitHub resolves both forms)

- Updated dependencies [[`229154b`](https://github.com/sanity-io/pkg-utils/commit/229154b8959194d564667e16940b62b367a85c2a), [`229154b`](https://github.com/sanity-io/pkg-utils/commit/229154b8959194d564667e16940b62b367a85c2a)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.2.0

## 0.16.0

### Minor Changes

- [#3038](https://github.com/sanity-io/pkg-utils/pull/3038) [`97c95bc`](https://github.com/sanity-io/pkg-utils/commit/97c95bca88a0e2248896590beaad7af73547309a) Thanks [@stipsan](https://github.com/stipsan)! - Expose tsdown's `outDir` option on `PackageOptions` so packages can write to a non-`dist` directory without `mergeConfig`

## 0.15.0

### Minor Changes

- [#3031](https://github.com/sanity-io/pkg-utils/pull/3031) [`944ae4d`](https://github.com/sanity-io/pkg-utils/commit/944ae4d95d1cea3a64aeea1cb794bc5984befeed) Thanks [@stipsan](https://github.com/stipsan)! - Expose tsdown's `sourcemap` and `deps` options on `PackageOptions`, default `sourcemap` to `true` (matching `@sanity/pkg-utils`), and when `platform` is `'neutral'` mark `node:` built-ins external and restore `module`/`main` resolve fallbacks so monorepo wrappers no longer need `mergeConfig` for those

### Patch Changes

- [#3034](https://github.com/sanity-io/pkg-utils/pull/3034) [`86402fa`](https://github.com/sanity-io/pkg-utils/commit/86402fab7fe41dbc955cde8f47588cc9426a513c) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency tsdown to ^0.22.8

- Updated dependencies [[`fb9ba79`](https://github.com/sanity-io/pkg-utils/commit/fb9ba79dfe6a2ef57d65758ed9d8167e419a3350), [`86402fa`](https://github.com/sanity-io/pkg-utils/commit/86402fab7fe41dbc955cde8f47588cc9426a513c)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.1.2

## 0.14.2

### Patch Changes

- [#3026](https://github.com/sanity-io/pkg-utils/pull/3026) [`04a6206`](https://github.com/sanity-io/pkg-utils/commit/04a62060a553e40d5d336b1b89e75f44d44bcf79) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency tsdown to ^0.22.7

- Updated dependencies [[`04a6206`](https://github.com/sanity-io/pkg-utils/commit/04a62060a553e40d5d336b1b89e75f44d44bcf79)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.1.1

## 0.14.1

### Patch Changes

- [#3029](https://github.com/sanity-io/pkg-utils/pull/3029) [`b50944c`](https://github.com/sanity-io/pkg-utils/commit/b50944c3550fb8286f04a0e3b58c0f389f041d0f) Thanks [@stipsan](https://github.com/stipsan)! - Relax the `tsdown` peer dependency from an exact pin (`0.22.5`) to a range (`^0.22.5`), so newer `tsdown` patch releases like `0.22.7` no longer trigger unresolved peer dependency warnings on install.

- [#3027](https://github.com/sanity-io/pkg-utils/pull/3027) [`a16513b`](https://github.com/sanity-io/pkg-utils/commit/a16513b5f55839502a7585bfd6e0f141b22d8366) Thanks [@stipsan](https://github.com/stipsan)! - Only enable `devExports: true` by default when the project package manager is detected as pnpm, preventing npm and other package managers from publishing source-only exports.

## 0.14.0

### Minor Changes

- [#3017](https://github.com/sanity-io/pkg-utils/pull/3017) [`e73018a`](https://github.com/sanity-io/pkg-utils/commit/e73018a313d69ce1d82cef63f650052a1a646f5b) Thanks [@stipsan](https://github.com/stipsan)! - feat: expose tsdown's top-level `target` option, passed through as-is like `format`, `dts` and `define`. It downlevels JS syntax for the given runtimes and doubles as the default CSS syntax lowering target when `vanillaExtract` is enabled

- [#3017](https://github.com/sanity-io/pkg-utils/pull/3017) [`e73018a`](https://github.com/sanity-io/pkg-utils/commit/e73018a313d69ce1d82cef63f650052a1a646f5b) Thanks [@stipsan](https://github.com/stipsan)! - feat: the `vanillaExtract` option is now powered by `@sanity/vanilla-extract-tsdown-plugin` instead of `@vanilla-extract/rollup-plugin`, so enabling it no longer pulls `rollup` (a peer dependency of the rollup plugin) into tsdown projects. The alpha `vanillaExtract` options are now modeled after the `css` options of `@tsdown/css`: `extract.name` is now `fileName`, `browserslist` is now the esbuild-style `target` (defaulting to tsdown's top-level `target` when it includes browsers, then `@sanity/browserslist-config`), `extract.compatMode` is now `inject: {nodeCompat: true}` (the default here - `inject: true` injects a plain relative CSS import instead), and CSS sourcemaps (`extract.sourcemap`) are no longer emitted, aligned with `@tsdown/css`. The `cwd`, `esbuildOptions` and `unstable_injectFilescopes` options have been removed

- [#3017](https://github.com/sanity-io/pkg-utils/pull/3017) [`e73018a`](https://github.com/sanity-io/pkg-utils/commit/e73018a313d69ce1d82cef63f650052a1a646f5b) Thanks [@stipsan](https://github.com/stipsan)! - feat: forward tsdown's `exports` option with the Sanity defaults documented on `PackageOptions` (`enabled: 'local-only'` and `devExports: true`), applied with tsdown's `mergeConfig` semantics: an object deep-merges over the defaults, while any other value (`false`, a bare CI condition) replaces them. The `tsconfig` option no longer defaults to `'tsconfig.json'` and is forwarded as-is, since tsdown auto-detects the project tsconfig. Options that aren't exposed on `PackageOptions` can be customized by merging over the returned config with tsdown's `mergeConfig`, now documented in the README

- [#3021](https://github.com/sanity-io/pkg-utils/pull/3021) [`acf844f`](https://github.com/sanity-io/pkg-utils/commit/acf844ff5787cfcf8e3238118f26dd910c728b1a) Thanks [@stipsan](https://github.com/stipsan)! - Rely on tsdown's default hashed chunk filenames (`[name]-[hash].<ext>`) instead of setting `hash: false` and emitting shared chunks into `_chunks-es`, `_chunks-cjs` and `_chunks-dts` folders.

  The hash suffix keeps a shared (non-entry) chunk from ever taking an entry's filename, which is what the `_chunks-*` folders were guarding against: code shared between two entries forms a chunk that rolldown may name after one of the entries (e.g. `theme`), and without the hash the d.ts output could hand the entry's `theme.d.ts` filename to the chunk - which exports everything under minified aliases - breaking every named import from that entry with `TS2460` (see [sanity-io/ui#2262](https://github.com/sanity-io/ui/issues/2262)). Entries keep their stable, unhashed filenames, so public import paths are unaffected; only the internal chunk filenames change (e.g. `_chunks-es/theme.js` becomes `theme-CYP9-xTb.js`).

  Opting out of the hashing is possible by merging `{hash: false}` over the returned config with tsdown's `mergeConfig` (at the risk of reintroducing the filename collision on multi-entry packages, unless `outputOptions.chunkFileNames` keeps chunks away from the entries).

### Patch Changes

- [#3018](https://github.com/sanity-io/pkg-utils/pull/3018) [`99bd418`](https://github.com/sanity-io/pkg-utils/commit/99bd41811995bb1ac94254f50f11eec80db2cbe7) Thanks [@stipsan](https://github.com/stipsan)! - Remove `outputOptions.hoistTransitiveImports: false`, the option is not implemented in rolldown and has no effect

- Updated dependencies [[`e73018a`](https://github.com/sanity-io/pkg-utils/commit/e73018a313d69ce1d82cef63f650052a1a646f5b)]:
  - @sanity/vanilla-extract-tsdown-plugin@0.1.0

## 0.13.1

### Patch Changes

- [#3008](https://github.com/sanity-io/pkg-utils/pull/3008) [`abd8c07`](https://github.com/sanity-io/pkg-utils/commit/abd8c0792cfbe7a021bc861bb3dfb2cfb2de9cf9) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency @vanilla-extract/rollup-plugin to ^1.5.4

- [#3015](https://github.com/sanity-io/pkg-utils/pull/3015) [`d619032`](https://github.com/sanity-io/pkg-utils/commit/d6190327863a4c101f857f5825f41113c8a3f8c3) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency tsdown to v0.22.5

## 0.13.0

### Minor Changes

- [#2978](https://github.com/sanity-io/pkg-utils/pull/2978) [`9caf824`](https://github.com/sanity-io/pkg-utils/commit/9caf8244a299e5fc04a9928d64a939c08d599c04) Thanks [@stipsan](https://github.com/stipsan)! - feat: support TypeScript 7 (the Go-native compiler), require TypeScript 6 or later

  **BREAKING**: the `typescript` peer dependency range is now `6.x || 7.x` — TypeScript 5.x is no longer supported. TypeScript 7 is not required yet, but 6.0 is the new minimum.

  - The classic JS compiler API (used for parsing `tsconfig.json` and the `api-extractor` dts pipeline) is now always loaded from the official [`@typescript/typescript6`](https://www.npmjs.com/package/@typescript/typescript6) compat package (a regular dependency), since TypeScript 7 no longer ships it. The installed `typescript` peer no longer affects that pipeline.
  - `dts: 'rolldown'` upgrades to `rolldown-plugin-dts` 0.27.x: with `typescript` v7 installed, type generation automatically uses the Go-native compiler (`tsgo`) from the `typescript` package itself, without needing `@typescript/native-preview`. With v6, the previous behavior is unchanged (`tsgo` is opt-in via the `tsgo` option or `@typescript/native-preview` in `devDependencies`, and `tsgo: false` still opts out).

## 0.12.1

### Patch Changes

- [#2979](https://github.com/sanity-io/pkg-utils/pull/2979) [`cc771d2`](https://github.com/sanity-io/pkg-utils/commit/cc771d2386471ca64cc513c33dadd944f04f0755) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency vitest to ^4.1.10

- [#2987](https://github.com/sanity-io/pkg-utils/pull/2987) [`9fe5a25`](https://github.com/sanity-io/pkg-utils/commit/9fe5a255824f1900af60e34d3008469bd3d8b264) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency tsdown to v0.22.3

- [#2990](https://github.com/sanity-io/pkg-utils/pull/2990) [`f067d9a`](https://github.com/sanity-io/pkg-utils/commit/f067d9a19db5501c98ec2bc7896586c35122436f) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency browserslist to ^4.28.5

## 0.12.0

### Minor Changes

- [#2967](https://github.com/sanity-io/pkg-utils/pull/2967) [`b5d524e`](https://github.com/sanity-io/pkg-utils/commit/b5d524e130cf66c845e183d6c7b70ef36461610e) Thanks [@stipsan](https://github.com/stipsan)! - Emit shared (non-entry) chunks into `_chunks-es`, `_chunks-cjs` and `_chunks-dts` folders, following the same naming convention as `@sanity/pkg-utils`, instead of placing them at the root of `dist` next to the entries.

  A chunk could otherwise take an entry's filename: code shared between two entries forms a chunk that rolldown may name after one of the entries (e.g. `theme`). The JS output deduplicates such filename collisions in favor of the entry, but the d.ts output could resolve them the other way around, handing the entry's `.d.ts` filename to the chunk - which exports everything under minified aliases like `buildTheme as x` - so every named import from that entry failed to type-check with `TS2460` (see [sanity-io/ui#2262](https://github.com/sanity-io/ui/issues/2262)). With chunks emitted into their own folders they can never collide with entry filenames.

## 0.11.0

### Minor Changes

- [#2961](https://github.com/sanity-io/pkg-utils/pull/2961) [`c32c11d`](https://github.com/sanity-io/pkg-utils/commit/c32c11d7c28e9a2bb7ae138874e1c5b0f96dcbe1) Thanks [@stipsan](https://github.com/stipsan)! - Add `dts` and `define` options, passed through to `tsdown` as-is.

  The `dts` option customizes how `.d.ts` files are generated, for example to use `tsgo` for type generation (the same feature as the `tsgo` option in `@sanity/pkg-utils`, requires `@typescript/native-preview` to be installed):

  ```ts
  import {defineConfig} from '@sanity/tsdown-config'

  export default defineConfig({
    tsconfig: 'tsconfig.dist.json',
    dts: {tsgo: true},
  })
  ```

  The `define` option replaces global identifiers with constant expressions at build time (the same feature as the `define` option in `@sanity/pkg-utils`):

  ```ts
  import {defineConfig} from '@sanity/tsdown-config'

  export default defineConfig({
    tsconfig: 'tsconfig.dist.json',
    define: {'process.env.NODE_ENV': JSON.stringify('production')},
  })
  ```

## 0.10.0

### Minor Changes

- [#2937](https://github.com/sanity-io/pkg-utils/pull/2937) [`cfa9845`](https://github.com/sanity-io/pkg-utils/commit/cfa984514d196dff447413997b2b76b615f44656) Thanks [@stipsan](https://github.com/stipsan)! - feat: add the `vanillaExtract` option known from `@sanity/pkg-utils`

  Enables `@vanilla-extract/rollup-plugin` to extract CSS from `.css.ts` files into a separate file that is optimized with `lightningcss`. Like in `@sanity/pkg-utils`, the compat mode (on by default) automatically injects the self-referential `import "<pkg>/bundle.css"` into the entry chunk, emits a no-op `bundle.css.js` shim (plus `bundle.css.d.ts`) for runtimes that cannot import `.css` files, and writes the conditional `"./bundle.css"` export (`browser`/`style` → the real CSS, `node`/`default` → the shim) to `package.json`.

  The feature is fully opt-in: neither `@vanilla-extract/rollup-plugin` nor the CSS toolchain (`lightningcss`, `browserslist`) is loaded unless `vanillaExtract` is enabled.

## 0.9.0

### Minor Changes

- [#2954](https://github.com/sanity-io/pkg-utils/pull/2954) [`ec35d61`](https://github.com/sanity-io/pkg-utils/commit/ec35d6199b6833378cd9ecfe3a696811128132b9) Thanks [@stipsan](https://github.com/stipsan)! - Add `reactCompiler` option, the same feature as `babel: {reactCompiler: true}` in `@sanity/pkg-utils`.

  ```ts
  import {defineConfig} from '@sanity/tsdown-config'

  export default defineConfig({
    tsconfig: 'tsconfig.dist.json',
    reactCompiler: true,
  })
  ```

  It runs `babel-plugin-react-compiler` on the source files before they are bundled, so published components are memoized automatically. Pass an object instead of `true` to configure the compiler with the same options as `babel-plugin-react-compiler` (e.g. `reactCompiler: {target: '18'}`). Requires `babel-plugin-react-compiler` to be installed.

## 0.8.0

### Minor Changes

- [#2953](https://github.com/sanity-io/pkg-utils/pull/2953) [`fd85068`](https://github.com/sanity-io/pkg-utils/commit/fd85068fa452f8c246156701a64466f4fd93f59c) Thanks [@stipsan](https://github.com/stipsan)! - Add `styledComponents` option, the same feature as `babel: {styledComponents: true}` in `@sanity/pkg-utils`.

  ```ts
  import {defineConfig} from '@sanity/tsdown-config'

  export default defineConfig({
    tsconfig: 'tsconfig.dist.json',
    styledComponents: true,
  })
  ```

  It applies the `styled-components` transform (adding `displayName` for better debugging, `componentId` to avoid SSR hydration mismatches, and minifying the CSS in tagged template literals) with the same defaults as `@sanity/pkg-utils`. Unlike `@sanity/pkg-utils` it doesn't require installing `babel-plugin-styled-components`, as it uses oxc's native port of the babel plugin. Pass an object instead of `true` to customize the transform with the same options as `babel-plugin-styled-components`.

## 0.7.3

### Patch Changes

- [#2934](https://github.com/sanity-io/pkg-utils/pull/2934) [`d6cfe32`](https://github.com/sanity-io/pkg-utils/commit/d6cfe325c12623e63d0039a1ce76c41c53d86dfd) Thanks [@stipsan](https://github.com/stipsan)! - fix: preserve side-effect-only imports of external packages

  Tree-shaking no longer sets the equivalent of `moduleSideEffects: 'no-external'` and instead relies on the bundler's default (`moduleSideEffects: true`). Previously, binding-less side-effect imports of external package subpaths — e.g. `import 'react-time-ago/locale/en'` — were stripped from the output, breaking consumers that depended on those side effects. `package.json` `sideEffects` fields are still honored for bundled modules, so dead-code elimination is unaffected.

## 0.7.2

### Patch Changes

- [#2828](https://github.com/sanity-io/pkg-utils/pull/2828) [`66b1028`](https://github.com/sanity-io/pkg-utils/commit/66b10281b75cb3ab0bfd8801bd52c71ec94a885b) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to v0.22.2

- Updated dependencies [[`66b1028`](https://github.com/sanity-io/pkg-utils/commit/66b10281b75cb3ab0bfd8801bd52c71ec94a885b)]:
  - @sanity/parse-package-json@2.1.7

## 0.7.1

### Patch Changes

- [#2810](https://github.com/sanity-io/pkg-utils/pull/2810) [`370f616`](https://github.com/sanity-io/pkg-utils/commit/370f616431326e2311f261636e37d53915ee57ec) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to v0.22.1

- Updated dependencies [[`370f616`](https://github.com/sanity-io/pkg-utils/commit/370f616431326e2311f261636e37d53915ee57ec)]:
  - @sanity/parse-package-json@2.1.6

## 0.7.0

### Minor Changes

- [#2790](https://github.com/sanity-io/pkg-utils/pull/2790) [`92c6121`](https://github.com/sanity-io/pkg-utils/commit/92c6121630681f0fe67262a4fac7de94bdf8743b) Thanks [@copilot-swe-agent](https://github.com/apps/copilot-swe-agent)! - feat(deps): Upgrade tsdown peer dependency to 0.22.x

### Patch Changes

- Updated dependencies [[`60f10ad`](https://github.com/sanity-io/pkg-utils/commit/60f10ad058aa49b2f400e3208e0fe109d80000aa)]:
  - @sanity/parse-package-json@2.1.5

## 0.6.1

### Patch Changes

- [#2755](https://github.com/sanity-io/pkg-utils/pull/2755) [`a2246f5`](https://github.com/sanity-io/pkg-utils/commit/a2246f51ce9cd11e56c0a671d81a7593f6f6fe32) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to v0.21.10

- Updated dependencies [[`a2246f5`](https://github.com/sanity-io/pkg-utils/commit/a2246f51ce9cd11e56c0a671d81a7593f6f6fe32)]:
  - @sanity/parse-package-json@2.1.4

## 0.6.0

### Minor Changes

- [#2737](https://github.com/sanity-io/pkg-utils/pull/2737) [`a630af5`](https://github.com/sanity-io/pkg-utils/commit/a630af50ab2b1cbb7730232cf7677200249e8b54) Thanks [@copilot-swe-agent](https://github.com/apps/copilot-swe-agent)! - Upgrade `tsdown` peer dependency from `0.20.x` to `0.21.x`

### Patch Changes

- Updated dependencies []:
  - @sanity/parse-package-json@2.1.3

## 0.5.8

### Patch Changes

- [#2512](https://github.com/sanity-io/pkg-utils/pull/2512) [`8652e7e`](https://github.com/sanity-io/pkg-utils/commit/8652e7e2448e265b3bb2c54ad9a7c506682d1f85) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to v0.20.1

- Updated dependencies [[`8652e7e`](https://github.com/sanity-io/pkg-utils/commit/8652e7e2448e265b3bb2c54ad9a7c506682d1f85), [`3277895`](https://github.com/sanity-io/pkg-utils/commit/3277895f328ad26d3e37c7cf30f60f75f7bd37b2)]:
  - @sanity/parse-package-json@2.1.3

## 0.5.7

### Patch Changes

- [#2481](https://github.com/sanity-io/pkg-utils/pull/2481) [`d722c3c`](https://github.com/sanity-io/pkg-utils/commit/d722c3cc2546501c815a522fe978ac35f5415178) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to v0.19.0

- Updated dependencies [[`d722c3c`](https://github.com/sanity-io/pkg-utils/commit/d722c3cc2546501c815a522fe978ac35f5415178)]:
  - @sanity/parse-package-json@2.1.2

## 0.5.6

### Patch Changes

- [#2448](https://github.com/sanity-io/pkg-utils/pull/2448) [`b5b113f`](https://github.com/sanity-io/pkg-utils/commit/b5b113f2d9f9bbe29cea56a877f3b50bf32d7584) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to v0.18.4

- Updated dependencies [[`b5b113f`](https://github.com/sanity-io/pkg-utils/commit/b5b113f2d9f9bbe29cea56a877f3b50bf32d7584)]:
  - @sanity/parse-package-json@2.1.1

## 0.5.5

### Patch Changes

- Updated dependencies [[`9c8fad8`](https://github.com/sanity-io/pkg-utils/commit/9c8fad8c58bfd4cd7c98f5a32aa30cfee9c12b7e), [`d05d1b9`](https://github.com/sanity-io/pkg-utils/commit/d05d1b936d07d32901f1748f15c245ec6af7e95c)]:
  - @sanity/parse-package-json@2.1.0

## 0.5.4

### Patch Changes

- Updated dependencies [[`5537cfc`](https://github.com/sanity-io/pkg-utils/commit/5537cfc0fe66bf1265978d7d4cf7bd9e76cbee1b)]:
  - @sanity/parse-package-json@2.0.5

## 0.5.3

### Patch Changes

- [#2440](https://github.com/sanity-io/pkg-utils/pull/2440) [`f50f6f1`](https://github.com/sanity-io/pkg-utils/commit/f50f6f1e45b5e4811d6e25621b4333f44c0ea0d9) Thanks [@stipsan](https://github.com/stipsan)! - Update LICENSE year to 2026

- Updated dependencies [[`f50f6f1`](https://github.com/sanity-io/pkg-utils/commit/f50f6f1e45b5e4811d6e25621b4333f44c0ea0d9)]:
  - @sanity/parse-package-json@2.0.4

## 0.5.2

### Patch Changes

- [#2427](https://github.com/sanity-io/pkg-utils/pull/2427) [`405355c`](https://github.com/sanity-io/pkg-utils/commit/405355c627e66ea95afa085ac23d010b6de9c7eb) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to ^0.18.3

- Updated dependencies [[`405355c`](https://github.com/sanity-io/pkg-utils/commit/405355c627e66ea95afa085ac23d010b6de9c7eb)]:
  - @sanity/parse-package-json@2.0.3

## 0.5.1

### Patch Changes

- Updated dependencies [[`0963ad2`](https://github.com/sanity-io/pkg-utils/commit/0963ad27a3ac388fc7fc3981a7f77319325edb67)]:
  - @sanity/parse-package-json@2.0.2

## 0.5.0

### Minor Changes

- [#2392](https://github.com/sanity-io/pkg-utils/pull/2392) [`9dd0d4d`](https://github.com/sanity-io/pkg-utils/commit/9dd0d4d2f1ac17999cea6402d1a9bb1100aaebbf) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to ^0.18.0

### Patch Changes

- Updated dependencies [[`9dd0d4d`](https://github.com/sanity-io/pkg-utils/commit/9dd0d4d2f1ac17999cea6402d1a9bb1100aaebbf), [`d8678ee`](https://github.com/sanity-io/pkg-utils/commit/d8678eea4e693f0f4a545be0bfcd79dd248d4e37)]:
  - @sanity/parse-package-json@2.0.1

## 0.4.2

### Patch Changes

- Updated dependencies [[`b3858a0`](https://github.com/sanity-io/pkg-utils/commit/b3858a0fe43f2a91c20ba19f95fc8d2586e87e87)]:
  - @sanity/parse-package-json@2.0.0

## 0.4.1

### Patch Changes

- [`e99bfd1`](https://github.com/sanity-io/pkg-utils/commit/e99bfd18048de04c12c433bd7d8bf39ba7cc9f7e) Thanks [@stipsan](https://github.com/stipsan)! - Forward the `entry` option correctly

- [#2361](https://github.com/sanity-io/pkg-utils/pull/2361) [`7b12b38`](https://github.com/sanity-io/pkg-utils/commit/7b12b38a567e35e74eb36d7aa83b92fba5195011) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to ^0.17.2

- Updated dependencies [[`7b12b38`](https://github.com/sanity-io/pkg-utils/commit/7b12b38a567e35e74eb36d7aa83b92fba5195011), [`1521aab`](https://github.com/sanity-io/pkg-utils/commit/1521aab75d660fe15377337fe22542619e779f4a), [`e99bfd1`](https://github.com/sanity-io/pkg-utils/commit/e99bfd18048de04c12c433bd7d8bf39ba7cc9f7e)]:
  - @sanity/parse-package-json@1.1.0

## 0.4.0

### Minor Changes

- [#2353](https://github.com/sanity-io/pkg-utils/pull/2353) [`82b99cd`](https://github.com/sanity-io/pkg-utils/commit/82b99cdc6350e4963366ebfcdeba37e2988711e2) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to ^0.17.0

### Patch Changes

- Updated dependencies [[`82b99cd`](https://github.com/sanity-io/pkg-utils/commit/82b99cdc6350e4963366ebfcdeba37e2988711e2)]:
  - @sanity/parse-package-json@1.0.1

## 0.3.0

### Minor Changes

- [#2344](https://github.com/sanity-io/pkg-utils/pull/2344) [`7f3d821`](https://github.com/sanity-io/pkg-utils/commit/7f3d821055918a2ffdeb4a1fdf5b9be741558e34) Thanks [@stipsan](https://github.com/stipsan)! - Add `outputOptions.hoistTransitiveImports: false`

- [#2344](https://github.com/sanity-io/pkg-utils/pull/2344) [`7f3d821`](https://github.com/sanity-io/pkg-utils/commit/7f3d821055918a2ffdeb4a1fdf5b9be741558e34) Thanks [@stipsan](https://github.com/stipsan)! - Add `inputOptions.preserveEntrySignatures: 'strict'`

- [#2344](https://github.com/sanity-io/pkg-utils/pull/2344) [`7f3d821`](https://github.com/sanity-io/pkg-utils/commit/7f3d821055918a2ffdeb4a1fdf5b9be741558e34) Thanks [@stipsan](https://github.com/stipsan)! - Set `hash: false`

- [#2344](https://github.com/sanity-io/pkg-utils/pull/2344) [`7f3d821`](https://github.com/sanity-io/pkg-utils/commit/7f3d821055918a2ffdeb4a1fdf5b9be741558e34) Thanks [@stipsan](https://github.com/stipsan)! - Set devExports to `true` instead of `'source'`

- [#2344](https://github.com/sanity-io/pkg-utils/pull/2344) [`7f3d821`](https://github.com/sanity-io/pkg-utils/commit/7f3d821055918a2ffdeb4a1fdf5b9be741558e34) Thanks [@stipsan](https://github.com/stipsan)! - Add `treeshake` options

- [#2344](https://github.com/sanity-io/pkg-utils/pull/2344) [`7f3d821`](https://github.com/sanity-io/pkg-utils/commit/7f3d821055918a2ffdeb4a1fdf5b9be741558e34) Thanks [@stipsan](https://github.com/stipsan)! - Add `minify: {compress: true}`

### Patch Changes

- Updated dependencies []:
  - @sanity/parse-package-json@1.0.0

## 0.2.0

### Minor Changes

- [#2337](https://github.com/sanity-io/pkg-utils/pull/2337) [`04f3675`](https://github.com/sanity-io/pkg-utils/commit/04f36755337e4a09de6e6d890834b45645edb03c) Thanks [@stipsan](https://github.com/stipsan)! - Allow setting `platform`

## 0.1.0

### Minor Changes

- [#2331](https://github.com/sanity-io/pkg-utils/pull/2331) [`ae7b51c`](https://github.com/sanity-io/pkg-utils/commit/ae7b51c31deeac4af706520d39b94b22cd6112f0) Thanks [@stipsan](https://github.com/stipsan)! - Add `declarationMap: true` to tsconfig preset

## 0.0.2

### Patch Changes

- [#2322](https://github.com/sanity-io/pkg-utils/pull/2322) [`b8f42f3`](https://github.com/sanity-io/pkg-utils/commit/b8f42f36c98a14329c3465bb54c3ea07ac8d2dc6) Thanks [@stipsan](https://github.com/stipsan)! - Initial test release
