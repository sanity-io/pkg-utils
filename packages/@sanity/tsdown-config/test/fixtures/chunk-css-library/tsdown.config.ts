import {defineConfig} from '@sanity/tsdown-config'

// Each chunk imports another package's CSS, and is shared by a different set of entries:
// - `table.ts` (entries `a` and `b`) lands in a hashed chunk the entries import for `table()`,
//   which brings its CSS along: not listed
// - `lazy.ts` (only through `import()` in `a`) is its own chunk, loaded for `lazy()`: not listed
// - `global.ts` (entries `a` and `c`) has nothing but a number Rolldown inlines, so the entries
//   import its chunk without bindings and only its side effects bring the CSS along: listed
export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  entry: {a: 'src/a.ts', b: 'src/b.ts', c: 'src/c.ts'},
  format: ['esm'],
  platform: 'neutral',
})
