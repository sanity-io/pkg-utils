import {defineConfig} from '@sanity/tsdown-config'

export default defineConfig({
  tsconfig: 'tsconfig.dist.json',
  format: ['esm', 'cjs'],
  entry: {
    index: './src/index.ts',
    extra: './src/extra.ts',
  },
})
