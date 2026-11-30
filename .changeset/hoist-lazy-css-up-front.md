---
"@sanity/tsdown-config": patch
---

fix: with `experimental.hoistCssImportsToEntry`, the entries that can load a lazy chunk import its CSS up front, as Vite does with `cssCodeSplit: false`, so no stylesheet is left to load later. An entry also gets the CSS of another entry that it only loads through `import()`, and a lazy chunk that imports an entry before its own CSS no longer keeps that CSS. Lazy CSS at the end of an entry would run ahead of the stylesheets that an importing entry runs after it. Where that happens, the CSS stays in the lazy chunk, and the importing entry loads it up front after its own instead. `DEBUG=sanity:side-effects` says which hoists come from lazy chunks, and why a hashed chunk keeps a CSS import.
