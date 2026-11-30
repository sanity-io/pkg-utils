import {defineConfig} from '@sanity/tsdown-config'

// `sizeonly` only uses `boxLabel()` of `box.css.ts`, the one module importing it, so nothing it
// renders refers to the stylesheet: it gets no `bundle.css` import, and isn't listed in
// `sideEffects`. `styled` renders a class name of `card.css.ts`, which Rolldown inlines into it.
export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  entry: {sizeonly: 'src/sizeonly.ts', styled: 'src/styled.ts'},
  format: ['esm'],
  platform: 'neutral',
  panda: true,
})
