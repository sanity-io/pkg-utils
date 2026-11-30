---
"@sanity/tsdown-config": minor
"@sanity/pkg-utils": minor
---

`package.json#sideEffects` now lists a JS chunk that isn't an entry only when a bundler could drop it while its CSS import is still needed: when an importer imports it without bindings (`import "./chunk.js"`), or when it holds the CSS import of a module that renders no exports. A chunk that is only imported for its exports brings its CSS imports along whenever that code is used, so listing it only kept bundlers from tree-shaking it. Entries that import CSS stay listed. The `DEBUG=sanity:side-effects` report gives the reason a chunk is listed and lists the chunks that import CSS without being listed.
