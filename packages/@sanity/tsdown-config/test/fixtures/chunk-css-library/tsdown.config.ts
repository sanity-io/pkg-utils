import {defineConfig} from '@sanity/tsdown-config'

// Each chunk imports another package's CSS, and is shared by a different set of entries.
// The emitted file of each one still contains that import, so each one stays in `sideEffects`:
// a bundler that treated the chunk as side-effect-free could drop the import.
// - `table.ts` (entries `a` and `b`) lands in a hashed chunk the entries import for `table()`
// - `lazy.ts` (only through `import()` in `a`) is its own chunk, loaded for `lazy()`
// - `global.ts` (entries `a` and `c`) has nothing but a number Rolldown inlines, so the entries
//   import its chunk without bindings
export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  entry: {a: 'src/a.ts', b: 'src/b.ts', c: 'src/c.ts'},
  format: ['esm'],
  platform: 'neutral',
})
