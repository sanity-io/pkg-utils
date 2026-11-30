---
'@sanity/tsdown-config': patch
'@sanity/pkg-utils': patch
---

fix: the generated `sideEffects` no longer changes the next build

Rolldown reads the nearest `package.json#sideEffects` for every module it bundles — the package's
own sources included, not just dependencies. The field the build writes describes the emitted
files (`./dist/style.css`, `./dist/index.js`, or `false`), so applied to the sources it marked
every one of them side-effect free, and the build after the one that wrote the field dropped the
side-effect-only modules (`import './register'`) the first build kept, changing the output down
to the hashed chunk names. The sources are now bundled as if the field were absent, so building
twice gives the same output whether or not the field is already committed. Dependencies keep
their own `sideEffects` metadata, and an explicit `treeshake.moduleSideEffects` still decides.

The list is now written in code point order — the order oxfmt's `sortPackageJson` uses for the
`package.json` arrays it sorts — instead of `localeCompare`, whose result depends on the ICU data
and locale of the Node build, and a `sideEffects` key the file did not have yet is added where
oxfmt sorts it to rather than at the end. Running the formatter after a build changes nothing.
