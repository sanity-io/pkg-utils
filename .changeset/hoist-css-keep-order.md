---
"@sanity/tsdown-config": patch
---

fix: `experimental.hoistCssImportsToEntry` leaves a CSS import in its chunk when the static import that reaches it comes before one of the entry's own CSS imports, instead of moving it after them, so stylesheets keep the order they run in. `PackageExperimentalOptions` is tagged `@alpha` only.
