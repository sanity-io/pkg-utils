---
"@sanity/pkg-utils": patch
"@sanity/tsdown-config": patch
---

fix(deps): update tsdown to ^0.23.8 and rolldown to ~1.4.0

`bundleAnalyzer` now loads Rolldown's analyzer plugin from the rolldown that tsdown builds with, so the report is still written when tsdown pins a different rolldown version than `@sanity/tsdown-config`.
