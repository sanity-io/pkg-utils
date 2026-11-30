---
"@sanity/tsdown-config": patch
---

fix: with `experimental.hoistCssImportsToEntry`, a hoisted relative CSS import keeps its query or hash as written, such as `./theme.css?inline`, instead of having it normalized as part of the path.
