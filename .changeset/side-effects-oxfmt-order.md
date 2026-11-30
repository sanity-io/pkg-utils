---
'@sanity/tsdown-config': patch
---

fix: write the generated `sideEffects` list in code point order, the order oxfmt sorts `package.json` arrays in, instead of `localeCompare`, whose result depends on the machine's locale
