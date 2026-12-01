---
"@sanity/tsdown-config": patch
---

fix: with `experimental.hoistCssImportsToEntry`, an entry's lazy CSS now stays in its lazy chunk when another entry imports that entry and loads a chunk with `import()` that runs another stylesheet before it. The importing entry loads both up front instead, in the order that lazy chunk runs them.
