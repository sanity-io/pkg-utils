// A side-effect-only module, imported for what it does rather than what it exports: the kind
// of module a `sideEffects: false` applied to this package's own sources would drop.
declare global {
  // oxlint-disable-next-line no-var -- `declare global` augmentation
  var __sourceSideEffectRegistered: boolean | undefined
}

globalThis.__sourceSideEffectRegistered = true
