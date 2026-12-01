---
"@sanity/tsdown-config": patch
---

fix: with `experimental.hoistCssImportsToEntry`, the lazy CSS an entry loads up front keeps the order the lazy chunks run it in. Before, a stylesheet that a nested lazy chunk runs first could land after one that the entry found earlier.
