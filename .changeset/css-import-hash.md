---
"@sanity/tsdown-config": patch
---

fix: a CSS import with a hash, such as `./theme.css#dark`, now counts like one with a query. `sideEffects` lists the file that imports it, and `experimental.hoistCssImportsToEntry` hoists it.
