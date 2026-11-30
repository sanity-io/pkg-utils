---
"@sanity/tsdown-config": patch
---

fix: with `experimental.hoistCssImportsToEntry`, no stylesheet is left to load later with a lazy chunk: all CSS is imported up front by the entries, as Vite does with `cssCodeSplit: false`. An entry also gets the CSS of another entry that it only loads through `import()`, and a lazy chunk that imports an entry before its own CSS no longer keeps that CSS. `DEBUG=sanity:side-effects` says which hoists come from lazy chunks, and why a hashed chunk keeps a CSS import.
