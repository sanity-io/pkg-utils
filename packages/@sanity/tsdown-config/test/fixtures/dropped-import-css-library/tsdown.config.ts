import {defineConfig} from '@sanity/tsdown-config'

// Entry `a` keeps an `import {type Foo}` of `src/x.ts` (`verbatimModuleSyntax` makes that a bare
// `import './x.ts'`), but `package.json#sideEffects` only lists `dist` files, so Rolldown drops
// the import from `dist/a.js`. Entries `b` and `c` really use `x.ts`, so it moves into a shared
// chunk that keeps its raw external CSS import: the report has to trace that chunk through `b` or
// `c`, never through `a`.
export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  entry: {a: 'src/a.ts', b: 'src/b.ts', c: 'src/c.ts'},
  format: ['esm'],
  platform: 'neutral',
  css: {},
})
