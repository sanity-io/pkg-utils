import path from 'node:path'
import {defineConfig} from '@sanity/tsdown-config'
import {mergeConfig} from 'tsdown'

// Entry `a` keeps an `import {type Foo}` of `src/x.ts` (`verbatimModuleSyntax` makes that a bare
// `import './x.ts'`), but `treeshake.moduleSideEffects` declares `x.ts` side-effect free, so
// Rolldown drops the import from `dist/a.js`. Entries `b` and `c` really use `x.ts`, so it moves
// into a shared chunk that keeps its raw external CSS import: the report has to trace that chunk
// through `b` or `c`, never through `a`.
export default mergeConfig(
  await defineConfig({
    tsconfig: 'tsconfig.dist.json',
    entry: {a: 'src/a.ts', b: 'src/b.ts', c: 'src/c.ts'},
    format: ['esm'],
    platform: 'neutral',
    css: {},
  }),
  {
    treeshake: {
      moduleSideEffects: (id, external) => external || !id.endsWith(`${path.sep}x.ts`),
    },
  },
)
