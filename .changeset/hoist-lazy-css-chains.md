---
"@sanity/tsdown-config": patch
---

fix: with `experimental.hoistCssImportsToEntry`, the order of lazy CSS no longer treats a stylesheet that has already run on the way to a lazy chunk, or an `import()` in a chunk that has already run, as something that runs later. Before, that could put lazy stylesheets an entry loads up front in the wrong order, or keep lazy CSS in its chunk when another entry imports that entry. Lazy stylesheets that lazy chunks run in opposite orders now also stay after every stylesheet that any of them runs after. Working out that order also takes far less time and memory with long chains of lazy chunks or many entries.
