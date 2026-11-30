import {defineConfig} from '@sanity/tsdown-config'

// `a` imports the shared chunk before its own CSS import, so the shared chunk's CSS import stays
// in place for `a`, and the chunk stays listed in `sideEffects`. `b` only loads the shared chunk
// through `import()`, so it still gets a copy, up front.
export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  entry: {a: 'src/a.ts', b: 'src/b.ts'},
  format: ['esm'],
  platform: 'neutral',
  experimental: {hoistCssImportsToEntry: true},
})
