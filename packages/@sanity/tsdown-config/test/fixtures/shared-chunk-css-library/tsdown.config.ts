import {defineConfig} from '@sanity/tsdown-config'

// Two entries share `src/perspective.ts`, which reaches a raw external CSS import, so Rolldown
// moves it into a content-hashed shared chunk that keeps the CSS import — the chunk then lands
// in `sideEffects`. Both entries reach a local stylesheet (`b` only through the shared chunk), so
// `css.inject` injects the self-referential `style.css` import into each.
export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  entry: {a: 'src/a.ts', b: 'src/b.ts'},
  format: ['esm'],
  platform: 'neutral',
  css: {},
})
