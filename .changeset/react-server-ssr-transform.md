---
'@sanity/tsdown-config': minor
---

feat: experimental `reactCompiler.experimentalSsrTransform` option

With `reactServer: true`, it compiles the `react-server` build with the React Compiler's `outputMode: 'ssr'` instead of leaving it uncompiled. `useMemo` calls and `useState` calls with a literal initial value are inlined, effects, refs and DOM event handlers are removed, and `react/compiler-runtime` is never loaded. The `default` build is unchanged.

```ts
export default defineConfig({
  reactCompiler: {target: '19', reactServer: true, experimentalSsrTransform: true},
})
```

It is off by default and requires the default `transform: 'oxc'`. `'use client'` modules are left uncompiled, and the build fails if a `'use client'` entry includes other modules that the transform changed.
