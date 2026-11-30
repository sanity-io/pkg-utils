---
"@sanity/tsdown-config": minor
"@sanity/pkg-utils": minor
---

feat: experimental `experimental: {hoistCssImportsToEntry: true}` option

CSS imports that Rolldown leaves in content-hashed chunks (such as
`import "@portabletext/plugin-table/ui/styles.css"`) move into the entry chunks that can load them,
so those chunks stop being side-effectful and drop out of the generated `package.json#sideEffects`.
The source keeps each CSS import next to its component; only the ESM output changes. Type-only
imports don't count, a lazy chunk's CSS loads with the entries that can `import()` it, and hoisted
imports go after the CSS imports an entry already has, such as `bundle.css`.
`DEBUG=sanity:side-effects` reports where each import was hoisted from.
