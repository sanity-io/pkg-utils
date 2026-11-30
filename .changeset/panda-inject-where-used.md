---
"@sanity/pandacss-tsdown-plugin": minor
---

Only inject the `bundle.css` import into entry chunks whose rendered code uses the stylesheet: a class name or token variable it defines, or a module whose styles are computed at runtime (transform disabled, bailed or reported diagnostics) or that comes from Panda's generated `styled-system` directory. An entry that only reaches the non-style exports of a styled module, like a size constant, no longer gets the import, and so no longer ends up in `package.json#sideEffects`. When nothing imports it and its optimized CSS is empty, `bundle.css` is no longer emitted.
