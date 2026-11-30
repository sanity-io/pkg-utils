---
'@sanity/tsdown-config': patch
'@sanity/pandacss-tsdown-plugin': patch
---

`DEBUG=sanity:side-effects` names shared chunks by their final hashed file names instead of
rolldown's hash placeholders, traces each chain from the chunk's own entry through modules that
made it into the output, and no longer labels a CSS import added by an injector that does not
report why as "kept from the source".
