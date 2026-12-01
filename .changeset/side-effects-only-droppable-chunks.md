---
"@sanity/tsdown-config": minor
"@sanity/pkg-utils": minor
---

A JS file whose emitted code still contains a CSS import stays in `package.json#sideEffects`, including a hashed chunk that other files import only for its exports. A bundler that treats that chunk as side-effect-free could drop the import. A chunk is left out only when its emitted code carries no CSS import. `DEBUG=sanity:side-effects` explains why a chunk that still holds a CSS import stays listed.
