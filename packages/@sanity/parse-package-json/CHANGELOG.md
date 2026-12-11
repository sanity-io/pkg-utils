# @sanity/parse-package-json

## 2.3.8

### Patch Changes

- [#3899](https://github.com/sanity-io/pkg-utils/pull/3899) [`a9a732e`](https://github.com/sanity-io/pkg-utils/commit/a9a732e24553628533a0a4fa4fc30e95a95f66f5) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update tsdown to ^0.23.9

## 2.3.7

### Patch Changes

- [#3611](https://github.com/sanity-io/pkg-utils/pull/3611) [`373c9bf`](https://github.com/sanity-io/pkg-utils/commit/373c9bf4ffcfc6fd502897774e4506ce8773c886) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency zod to ^4.6.7

## 2.3.6

### Patch Changes

- [#3595](https://github.com/sanity-io/pkg-utils/pull/3595) [`dd545f3`](https://github.com/sanity-io/pkg-utils/commit/dd545f35be0805dc0e49d614d6b6341dc85e91cb) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update tsdown to ^0.23.1

- [#3606](https://github.com/sanity-io/pkg-utils/pull/3606) [`304bc15`](https://github.com/sanity-io/pkg-utils/commit/304bc15af1d6d9c5352c6375e5ba8c0c04dcb2dd) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency zod to ^4.6.6

## 2.3.5

### Patch Changes

- [#3437](https://github.com/sanity-io/pkg-utils/pull/3437) [`667fbd1`](https://github.com/sanity-io/pkg-utils/commit/667fbd1fda149770f5087afaa1bd9be15bd0e1c7) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency zod to ^4.6.5

## 2.3.4

### Patch Changes

- [#3374](https://github.com/sanity-io/pkg-utils/pull/3374) [`943a2b2`](https://github.com/sanity-io/pkg-utils/commit/943a2b236394139f58e80b3784bf37d2668edfca) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency zod to ^4.5.4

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

## 2.3.3

### Patch Changes

- [#3334](https://github.com/sanity-io/pkg-utils/pull/3334) [`8aa45df`](https://github.com/sanity-io/pkg-utils/commit/8aa45df1f26b970dc0fcf9965e5dcb58f9684526) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency publint to ^0.3.24

## 2.3.2

### Patch Changes

- [#3290](https://github.com/sanity-io/pkg-utils/pull/3290) [`32ecd1c`](https://github.com/sanity-io/pkg-utils/commit/32ecd1cefccbb51358b1b2125a6978c0a71f0f20) Thanks [@rexxars](https://github.com/rexxars)! - Accept a runtime condition condensed to a plain string in `publishConfig.exports`
  (`"node": "./dist/index.node.js"` resolves identically to
  `"node": {"default": "./dist/index.node.js"}`), which is what is left of a `{source, default}`
  condition once `source` is stripped for publishing. Validating an export subpath now also picks the
  expected shape from the subpath itself, so a malformed entry is reported against the condition that
  is wrong instead of as `A conditional CSS export must resolve to at least one ".css" file`, and a
  `package.json` validation error that carries its own message is printed as a message rather than as
  a raw issue object.

## 2.3.1

### Patch Changes

- [#3282](https://github.com/sanity-io/pkg-utils/pull/3282) [`ef26786`](https://github.com/sanity-io/pkg-utils/commit/ef2678694602bc6054ff8c9317a8c0eb9eeb8d16) Thanks [@stipsan](https://github.com/stipsan)! - Keep a `default` fallback inside generated `browser` and `node` export conditions so resolvers
  cannot backtrack to the platform-neutral build when their module-format condition is inactive.
  Allow these nested fallbacks in the public package export types.

## 2.3.0

### Minor Changes

- [#3250](https://github.com/sanity-io/pkg-utils/pull/3250) [`33e7b93`](https://github.com/sanity-io/pkg-utils/commit/33e7b932ea5d30787667c30fdbf6901c087c092b) Thanks [@stipsan](https://github.com/stipsan)! - Move the conditional CSS export from `inject.nodeCompat` to `exports.nodeCompat`, and give `@tsdown/css` output the same treatment.

  `nodeCompat` configures how the CSS file is published, not how the import is injected, so it moves to a dedicated `exports` option. `inject` and `exports` are now independent: `inject` prepends an import of the CSS to entry chunks, while `exports` publishes it as the `./<fileName>` export subpath (which also makes any injected import self-referential). `exports: true` declares a plain string export for browser-only packages; `exports: {nodeCompat: true}` declares the conditional export and emits the no-op JS shim plus its `.d.ts`. `inject: {nodeCompat: true}` keeps working, normalized to `{inject: true, exports: {nodeCompat: true}}` with a deprecation warning; an explicit `exports` wins over it.

  `@sanity/tsdown-config` gains a `css.exports` option implementing the same pattern on top of `@tsdown/css` (an optional peer dependency), which compiles CSS but has no node-shim concept of its own — its `inject` emits a relative import that throws in runtimes that cannot load `.css` files.

  `@sanity/pkg-utils` gains a `css` option, and builds a `.css` export subpath that declares a `source`:

  ```json
  "./ui/styles.css": {"source": "./src/ui/styles.css"}
  ```

  `pkg build` compiles it to `dist/ui/styles.css` with the same minify and lowering settings `vanillaExtract` gets, emits the shim, and fills in the `types`/`browser`/`style`/`node`/`default` conditions. `@sanity/parse-package-json` exposes the new `parseCssExports` for reading those subpaths, and `parseExports` no longer returns them as JS entries.

### Patch Changes

- [#3252](https://github.com/sanity-io/pkg-utils/pull/3252) [`d952984`](https://github.com/sanity-io/pkg-utils/commit/d95298486a2af3f4c26408108cce4efe3a5d4af2) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency publint to ^0.3.23

## 2.2.11

### Patch Changes

- [#3133](https://github.com/sanity-io/pkg-utils/pull/3133) [`d60da06`](https://github.com/sanity-io/pkg-utils/commit/d60da06b34a3634fd35740f6e4cead5b2a6a0c31) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency publint to ^0.3.22

- [#3154](https://github.com/sanity-io/pkg-utils/pull/3154) [`523fb8c`](https://github.com/sanity-io/pkg-utils/commit/523fb8c21c5a9800084886985d53ef6d3b7e1538) Thanks [@stipsan](https://github.com/stipsan)! - fix(deps): update dependency tsdown to ^0.22.14

## 2.2.10

### Patch Changes

- [#3113](https://github.com/sanity-io/pkg-utils/pull/3113) [`dceee04`](https://github.com/sanity-io/pkg-utils/commit/dceee045e2115f89784ba01acd8a6861ec8da579) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency tsdown to ^0.22.13

## 2.2.9

### Patch Changes

- [#3096](https://github.com/sanity-io/pkg-utils/pull/3096) [`aac3364`](https://github.com/sanity-io/pkg-utils/commit/aac3364216b6c0f3d361d4068da0224c3335ab0f) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency tsdown to ^0.22.12

## 2.2.8

### Patch Changes

- [#3089](https://github.com/sanity-io/pkg-utils/pull/3089) [`412881b`](https://github.com/sanity-io/pkg-utils/commit/412881b552f8c5315c12d961da903b4836581646) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency tsdown to ^0.22.11

## 2.2.7

### Patch Changes

- [#3077](https://github.com/sanity-io/pkg-utils/pull/3077) [`9ec6ff3`](https://github.com/sanity-io/pkg-utils/commit/9ec6ff3c27fb26da8265cbd3733a0260ee833baa) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency tsdown to ^0.22.9

## 2.2.6

### Patch Changes

- [#3032](https://github.com/sanity-io/pkg-utils/pull/3032) [`229154b`](https://github.com/sanity-io/pkg-utils/commit/229154b8959194d564667e16940b62b367a85c2a) Thanks [@stipsan](https://github.com/stipsan)! - fix: use a literal `@` instead of the percent-encoded `%40` in the `homepage` links to the `packages/@sanity/*` directories, so the URLs read cleanly in the npm UI (GitHub resolves both forms)

## 2.2.5

### Patch Changes

- [#3034](https://github.com/sanity-io/pkg-utils/pull/3034) [`86402fa`](https://github.com/sanity-io/pkg-utils/commit/86402fab7fe41dbc955cde8f47588cc9426a513c) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency tsdown to ^0.22.8

## 2.2.4

### Patch Changes

- [#3026](https://github.com/sanity-io/pkg-utils/pull/3026) [`04a6206`](https://github.com/sanity-io/pkg-utils/commit/04a62060a553e40d5d336b1b89e75f44d44bcf79) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency tsdown to ^0.22.7

## 2.2.3

### Patch Changes

- [#3015](https://github.com/sanity-io/pkg-utils/pull/3015) [`d619032`](https://github.com/sanity-io/pkg-utils/commit/d6190327863a4c101f857f5825f41113c8a3f8c3) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency tsdown to v0.22.5

## 2.2.2

### Patch Changes

- [#2979](https://github.com/sanity-io/pkg-utils/pull/2979) [`cc771d2`](https://github.com/sanity-io/pkg-utils/commit/cc771d2386471ca64cc513c33dadd944f04f0755) Thanks [@squiggler-app](https://github.com/apps/squiggler-app)! - fix(deps): update dependency vitest to ^4.1.10

## 2.2.1

### Patch Changes

- [#2890](https://github.com/sanity-io/pkg-utils/pull/2890) [`c219497`](https://github.com/sanity-io/pkg-utils/commit/c219497fb7e354c9e9d518184ccf141fc40cd111) Thanks [@stipsan](https://github.com/stipsan)! - fix: allow conditional CSS exports in `publishConfig.exports`

  Conditional CSS exports (e.g. the `bundle.css` browser/node/default map) are now accepted in `publishConfig.exports`, matching the support already present for the top-level `exports` field. Previously declaring one there threw a validation error (`Expected object, received string`).

## 2.2.0

### Minor Changes

- [#2887](https://github.com/sanity-io/pkg-utils/pull/2887) [`a6adaa1`](https://github.com/sanity-io/pkg-utils/commit/a6adaa193a82dd09ce5213ecab2588b9d1b20361) Thanks [@stipsan](https://github.com/stipsan)! - feat: support conditional `exports` for CSS files

  CSS subpath exports may now be declared as a conditional object (a flat map of condition name to path) instead of only a plain string. This enables re-adding a `import "<pkg>/bundle.css"` statement that resolves to the real CSS file in bundler/browser environments, while resolving to a no-op JS shim in runtimes (like Node) that cannot import `.css` files directly:

  ```json
  {
    "exports": {
      "./bundle.css": {
        "browser": "./dist/bundle.css",
        "style": "./dist/bundle.css",
        "node": "./dist/bundle.css.js",
        "default": "./dist/bundle.css.js"
      }
    }
  }
  ```

## 2.1.7

### Patch Changes

- [#2828](https://github.com/sanity-io/pkg-utils/pull/2828) [`66b1028`](https://github.com/sanity-io/pkg-utils/commit/66b10281b75cb3ab0bfd8801bd52c71ec94a885b) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to v0.22.2

## 2.1.6

### Patch Changes

- [#2810](https://github.com/sanity-io/pkg-utils/pull/2810) [`370f616`](https://github.com/sanity-io/pkg-utils/commit/370f616431326e2311f261636e37d53915ee57ec) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to v0.22.1

## 2.1.5

### Patch Changes

- [#2769](https://github.com/sanity-io/pkg-utils/pull/2769) [`60f10ad`](https://github.com/sanity-io/pkg-utils/commit/60f10ad058aa49b2f400e3208e0fe109d80000aa) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): Update dependency zod to ^4.4.3

## 2.1.4

### Patch Changes

- [#2755](https://github.com/sanity-io/pkg-utils/pull/2755) [`a2246f5`](https://github.com/sanity-io/pkg-utils/commit/a2246f51ce9cd11e56c0a671d81a7593f6f6fe32) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to v0.21.10

## 2.1.3

### Patch Changes

- [#2512](https://github.com/sanity-io/pkg-utils/pull/2512) [`8652e7e`](https://github.com/sanity-io/pkg-utils/commit/8652e7e2448e265b3bb2c54ad9a7c506682d1f85) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to v0.20.1

- [#2521](https://github.com/sanity-io/pkg-utils/pull/2521) [`3277895`](https://github.com/sanity-io/pkg-utils/commit/3277895f328ad26d3e37c7cf30f60f75f7bd37b2) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): Update dependency zod to ^4.3.6

## 2.1.2

### Patch Changes

- [#2481](https://github.com/sanity-io/pkg-utils/pull/2481) [`d722c3c`](https://github.com/sanity-io/pkg-utils/commit/d722c3cc2546501c815a522fe978ac35f5415178) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to v0.19.0

## 2.1.1

### Patch Changes

- [#2448](https://github.com/sanity-io/pkg-utils/pull/2448) [`b5b113f`](https://github.com/sanity-io/pkg-utils/commit/b5b113f2d9f9bbe29cea56a877f3b50bf32d7584) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to v0.18.4

## 2.1.0

### Minor Changes

- [#2465](https://github.com/sanity-io/pkg-utils/pull/2465) [`d05d1b9`](https://github.com/sanity-io/pkg-utils/commit/d05d1b936d07d32901f1748f15c245ec6af7e95c) Thanks [@copilot-swe-agent](https://github.com/apps/copilot-swe-agent)! - Add support for `monorepo` export condition alongside `development` and `source` conditions

### Patch Changes

- [#2459](https://github.com/sanity-io/pkg-utils/pull/2459) [`9c8fad8`](https://github.com/sanity-io/pkg-utils/commit/9c8fad8c58bfd4cd7c98f5a32aa30cfee9c12b7e) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): Update dependency zod to ^4.3.5

## 2.0.5

### Patch Changes

- [#2451](https://github.com/sanity-io/pkg-utils/pull/2451) [`5537cfc`](https://github.com/sanity-io/pkg-utils/commit/5537cfc0fe66bf1265978d7d4cf7bd9e76cbee1b) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): Update dependency zod to ^4.3.4

## 2.0.4

### Patch Changes

- [#2440](https://github.com/sanity-io/pkg-utils/pull/2440) [`f50f6f1`](https://github.com/sanity-io/pkg-utils/commit/f50f6f1e45b5e4811d6e25621b4333f44c0ea0d9) Thanks [@stipsan](https://github.com/stipsan)! - Update LICENSE year to 2026

## 2.0.3

### Patch Changes

- [#2427](https://github.com/sanity-io/pkg-utils/pull/2427) [`405355c`](https://github.com/sanity-io/pkg-utils/commit/405355c627e66ea95afa085ac23d010b6de9c7eb) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to ^0.18.3

## 2.0.2

### Patch Changes

- [#2422](https://github.com/sanity-io/pkg-utils/pull/2422) [`0963ad2`](https://github.com/sanity-io/pkg-utils/commit/0963ad27a3ac388fc7fc3981a7f77319325edb67) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): Update dependency zod to ^4.2.1

## 2.0.1

### Patch Changes

- [#2392](https://github.com/sanity-io/pkg-utils/pull/2392) [`9dd0d4d`](https://github.com/sanity-io/pkg-utils/commit/9dd0d4d2f1ac17999cea6402d1a9bb1100aaebbf) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to ^0.18.0

- [#2413](https://github.com/sanity-io/pkg-utils/pull/2413) [`d8678ee`](https://github.com/sanity-io/pkg-utils/commit/d8678eea4e693f0f4a545be0bfcd79dd248d4e37) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): Update dependency zod to ^4.2.0

## 2.0.0

### Major Changes

- [#2385](https://github.com/sanity-io/pkg-utils/pull/2385) [`b3858a0`](https://github.com/sanity-io/pkg-utils/commit/b3858a0fe43f2a91c20ba19f95fc8d2586e87e87) Thanks [@copilot-swe-agent](https://github.com/apps/copilot-swe-agent)! - Add stricter publishConfig.exports validation to ensure values match exports

## 1.1.0

### Minor Changes

- [#2383](https://github.com/sanity-io/pkg-utils/pull/2383) [`1521aab`](https://github.com/sanity-io/pkg-utils/commit/1521aab75d660fe15377337fe22542619e779f4a) Thanks [@copilot-swe-agent](https://github.com/apps/copilot-swe-agent)! - Add support for `development` export condition and `publishConfig.exports` validation

  Implements tsdown's conditional dev exports pattern to enable TypeScript language servers and HMR without build steps or resolve.alias hacks during local development.
  - Added validation that `development` must equal `source` when both are present
  - Added new strict check `noPublishConfigExports` (default: warn) that flags missing `publishConfig.exports` when dev conditions are used
  - Added comprehensive validation for `publishConfig.exports` structure
  - Supports condensed string format when only `default` remains after removing `source`/`development`

- [`e99bfd1`](https://github.com/sanity-io/pkg-utils/commit/e99bfd18048de04c12c433bd7d8bf39ba7cc9f7e) Thanks [@stipsan](https://github.com/stipsan)! - - Added `development` condition to export types and schema
  - Added `publishConfig` support with `exports`, `access`, `registry`, `tag`, and passthrough for arbitrary npm config

### Patch Changes

- [#2361](https://github.com/sanity-io/pkg-utils/pull/2361) [`7b12b38`](https://github.com/sanity-io/pkg-utils/commit/7b12b38a567e35e74eb36d7aa83b92fba5195011) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to ^0.17.2

## 1.0.1

### Patch Changes

- [#2353](https://github.com/sanity-io/pkg-utils/pull/2353) [`82b99cd`](https://github.com/sanity-io/pkg-utils/commit/82b99cdc6350e4963366ebfcdeba37e2988711e2) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency tsdown to ^0.17.0

## 1.0.0

### Major Changes

- [#2337](https://github.com/sanity-io/pkg-utils/pull/2337) [`04f3675`](https://github.com/sanity-io/pkg-utils/commit/04f36755337e4a09de6e6d890834b45645edb03c) Thanks [@stipsan](https://github.com/stipsan)! - Initial release
