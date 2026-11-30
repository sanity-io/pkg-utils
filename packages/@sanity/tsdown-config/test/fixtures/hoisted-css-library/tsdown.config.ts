import {defineConfig} from '@sanity/tsdown-config'

// `a` and `b` both reach `src/shared.ts`, whose external CSS import Rolldown leaves in a hashed
// shared chunk. `c` only has a type-only import of it, which is erased from the output, so it
// must not gain the CSS. `d` only reaches `src/lazy.ts` through a dynamic `import()`, so it
// gains the CSS of the lazy chunk and of the shared chunk the lazy chunk imports. `a`
// dynamically imports `src/dominated.ts`, whose only CSS `a` already carries. `e` only reaches
// `src/late.ts` through `import()`, and it imports the `b` entry before its own CSS, so `e`
// gains the CSS `b` loads, then the lazy chunk's.
export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  entry: {a: 'src/a.ts', b: 'src/b.ts', c: 'src/c.ts', d: 'src/d.ts', e: 'src/e.ts'},
  format: ['esm'],
  platform: 'neutral',
  css: {},
  experimental: {hoistCssImportsToEntry: true},
})
