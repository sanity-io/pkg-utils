---
"@sanity/tsdown-config": patch
---

fix: with `experimental.hoistCssImportsToEntry`, CSS hoisted into an entry without imports of its own goes after its hashbang and directive prologue, such as `"use client"`, so the directive keeps applying and a hashbang stays on the first line.
