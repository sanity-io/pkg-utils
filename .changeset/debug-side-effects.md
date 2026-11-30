---
"@sanity/tsdown-config": minor
"@sanity/pkg-utils": minor
"@sanity/pandacss-tsdown-plugin": minor
---

feat: `DEBUG=sanity:side-effects` explains the generated `sideEffects`

Set `DEBUG=sanity:side-effects` when running `tsdown` or `pkg build` to log why each file is
listed in `package.json#sideEffects` (a CSS asset, a `.css.js` chunk, or a CSS import in its
emitted code), and why each chunk got an injected `style.css` / `bundle.css` import. Each reason
is traced to the module chain from an entry down to the CSS import, and shared content-hashed
chunks are flagged. `@sanity/pandacss-tsdown-plugin` exposes the reasons for its injected imports
on `api.cssInjections`.
