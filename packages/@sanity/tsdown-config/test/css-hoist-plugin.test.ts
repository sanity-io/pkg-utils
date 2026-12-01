import path from 'node:path'
import {parseAst} from 'rolldown/parseAst'
import {describe, expect, test} from 'vitest'
import {cssHoistPlugin} from '../src/cssHoistPlugin.ts'
import type {CssHoist, CssKept} from '../src/sideEffectsDebug.ts'

interface ChunkSpec {
  code: string
  isEntry?: boolean
  imports?: string[]
  dynamicImports?: string[]
  /** The `mappings` of the chunk's `.map` asset. */
  mappings?: string
}

interface Result {
  code: Record<string, string>
  mappings: Record<string, string>
  hoists: Map<string, CssHoist[]>
  kept: Map<string, CssKept[]>
}

/** The key the plugin records an output file's hoists under. */
function outFile(fileName: string): string {
  return path.resolve('/out', fileName)
}

/** Runs the plugin's `generateBundle` over a synthetic bundle, like Rolldown would. */
function run(
  chunks: Record<string, ChunkSpec>,
  format: 'es' | 'cjs' = 'es',
  options: Parameters<typeof cssHoistPlugin>[0] = {},
): Result {
  const bundle: Record<string, unknown> = {}
  for (const [fileName, spec] of Object.entries(chunks)) {
    const sourcemapFileName = spec.mappings === undefined ? null : `${fileName}.map`
    bundle[fileName] = {
      type: 'chunk',
      fileName,
      name: fileName.replace(/\.[cm]?js$/, ''),
      isEntry: spec.isEntry ?? false,
      code: spec.code,
      imports: spec.imports ?? [],
      dynamicImports: spec.dynamicImports ?? [],
      map: null,
      sourcemapFileName,
    }
    if (sourcemapFileName) {
      bundle[sourcemapFileName] = {
        type: 'asset',
        fileName: sourcemapFileName,
        source: JSON.stringify({version: 3, mappings: spec.mappings}),
      }
    }
  }

  const plugin = cssHoistPlugin(options)
  const hook = plugin.generateBundle
  const handler =
    typeof hook === 'object' && hook !== null && 'handler' in hook ? hook.handler : hook
  if (typeof handler !== 'function') throw new Error('expected a generateBundle handler')
  Reflect.apply(handler, {parse: (code: string) => parseAst(code)}, [
    {format, dir: '/out'},
    bundle,
    false,
  ])

  const api = plugin.api as {cssHoists: Map<string, CssHoist[]>; cssKept: Map<string, CssKept[]>}
  const code: Record<string, string> = {}
  const mappings: Record<string, string> = {}
  for (const [fileName, output] of Object.entries(bundle)) {
    const value = output as {type: string; code?: string; source?: string}
    if (value.type === 'chunk') code[fileName] = value.code ?? ''
    else if (value.source) mappings[fileName] = JSON.parse(value.source).mappings
  }
  return {code, mappings, hoists: api.cssHoists, kept: api.cssKept}
}

describe('cssHoistPlugin', () => {
  test('moves a shared chunk import into every entry that imports the chunk, in place', () => {
    const {code} = run({
      'a.js': {
        isEntry: true,
        imports: ['shared.js'],
        code: 'import "pkg/own.css";\nimport {s} from "./shared.js";\nexport const a = s;\n',
      },
      'b.js': {
        isEntry: true,
        imports: ['shared.js'],
        code: 'import {s} from "./shared.js";\nexport const b = s;\n',
      },
      'shared.js': {
        imports: [],
        code: 'import "dep/one.css";\nimport "dep/two.css";\nexport const s = 1;\n',
      },
    })

    expect(code['a.js']).toBe(
      'import "pkg/own.css";\nimport "dep/one.css";\nimport "dep/two.css";\nimport {s} from "./shared.js";\nexport const a = s;\n',
    )
    expect(code['b.js']).toBe(
      'import "dep/one.css";\nimport "dep/two.css";\nimport {s} from "./shared.js";\nexport const b = s;\n',
    )
    expect(code['shared.js']).toBe('export const s = 1;\n')
  })

  test('gives an entry the imports of the whole chain of shared chunks, once each, in order', () => {
    const {code} = run({
      'a.js': {
        isEntry: true,
        imports: ['one.js', 'two.js'],
        code: 'import "./one.js";\nimport "./two.js";\n',
      },
      'one.js': {imports: ['two.js'], code: 'import "./two.js";\nimport "dep/one.css";\n'},
      'two.js': {code: 'import "dep/two.css";\nimport "dep/one.css";\n'},
    })

    // `two.js` runs first (it is `one.js`'s dependency), then `one.js`'s own import: the
    // `dep/one.css` of `two.js` was already imported, so it is not repeated
    expect(code['a.js']).toBe(
      'import "dep/two.css";\nimport "dep/one.css";\nimport "./one.js";\nimport "./two.js";\n',
    )
    expect(code['one.js']).toBe('import "./two.js";\n')
    expect(code['two.js']).toBe('')
  })

  test('leaves an entry that only has a dropped, type-only import without CSS', () => {
    const {code, hoists} = run({
      'a.js': {isEntry: true, imports: [], code: 'export const a = 1;\n'},
      'b.js': {isEntry: true, imports: ['shared.js'], code: 'import "./shared.js";\n'},
      'shared.js': {code: 'import "dep/styles.css";\n'},
    })

    expect(code['a.js']).toBe('export const a = 1;\n')
    expect(code['b.js']).toBe('import "dep/styles.css";\nimport "./shared.js";\n')
    expect([...hoists.keys()]).toEqual([outFile('b.js')])
  })

  test('does not count an import of the chunk in the code that the emitted graph lacks', () => {
    const {code} = run({
      'a.js': {isEntry: true, imports: [], code: 'import "./shared.js";\n'},
      'shared.js': {code: 'import "dep/styles.css";\n'},
    })

    expect(code['a.js']).toBe('import "./shared.js";\n')
    expect(code['shared.js']).toBe('import "dep/styles.css";\n')
  })

  test('stops at an entry, which carries its own CSS', () => {
    const {code} = run({
      'a.js': {isEntry: true, imports: ['b.js'], code: 'import "./b.js";\nexport const a = 1;\n'},
      'b.js': {
        isEntry: true,
        imports: ['shared.js'],
        code: 'import "./shared.js";\nexport const b = 1;\n',
      },
      'shared.js': {code: 'import "dep/styles.css";\n'},
    })

    expect(code['a.js']).toBe('import "./b.js";\nexport const a = 1;\n')
    expect(code['b.js']).toBe(
      'import "dep/styles.css";\nimport "./shared.js";\nexport const b = 1;\n',
    )
    expect(code['shared.js']).toBe('')
  })

  test('does not repeat a stylesheet that the entry imports itself', () => {
    const {code, hoists} = run({
      'a.js': {
        isEntry: true,
        imports: ['shared.js'],
        code: 'import "dep/styles.css";\nimport "./shared.js";\nexport const a = 1;\n',
      },
      'shared.js': {code: 'import "dep/styles.css";\n'},
    })

    expect(code['a.js']).toBe(
      'import "dep/styles.css";\nimport "./shared.js";\nexport const a = 1;\n',
    )
    expect(code['shared.js']).toBe('')
    expect(hoists.has(outFile('a.js'))).toBe(false)
  })

  test('hoists after the CSS imports the entry already has, and keeps the rest in place', () => {
    const chunks = {
      'index.js': {
        isEntry: true,
        imports: ['perspective.js', 'table.js', 'later.js'],
        code: 'import {p} from "./perspective.js";\nimport "sanity/bundle.css";\nimport {t} from "./table.js";\nimport "@sanity/ui/styles.css";\nimport {l} from "./later.js";\nexport const x = [p, t, l];\n',
      },
      'perspective.js': {code: 'import "dep/perspective.css";\nexport const p = 1;\n'},
      'table.js': {
        code: 'import "@portabletext/plugin-table/ui/styles.css";\nexport const t = 1;\n',
      },
      'later.js': {code: 'import "dep/later.css";\nexport const l = 1;\n'},
    }
    const {code} = run(chunks)

    // In front of their imports, `perspective.js` and `table.js` would run their stylesheets
    // before the entry's own; after them, only once their own code has run
    expect(code['index.js']).toBe(
      'import {p} from "./perspective.js";\nimport "sanity/bundle.css";\nimport {t} from "./table.js";\nimport "@sanity/ui/styles.css";\nimport "dep/later.css";\nimport {l} from "./later.js";\nexport const x = [p, t, l];\n',
    )
    expect(code['perspective.js']).toBe(chunks['perspective.js'].code)
    expect(code['table.js']).toBe(chunks['table.js'].code)
    expect(code['later.js']).toBe('export const l = 1;\n')
  })

  test('keeps a stylesheet in its chunk when the chunk is imported before an own CSS import', () => {
    const chunks = {
      'a.js': {
        isEntry: true,
        imports: ['shared.js'],
        code: 'import {s} from "./shared.js";\nimport "dep/own.css";\nexport const a = s;\n',
      },
      'shared.js': {code: 'import "dep/shared.css";\nexport const s = getComputedStyle;\n'},
    }
    const {code, hoists} = run(chunks)

    // After `dep/own.css`, `dep/shared.css` would only load once `shared.js` has initialized
    expect(code['a.js']).toBe(chunks['a.js'].code)
    expect(code['shared.js']).toBe(chunks['shared.js'].code)
    expect(hoists.size).toBe(0)
  })

  test('keeps the stylesheets in place across an entry the root imports before its own CSS', () => {
    const chunks = {
      'a.js': {
        isEntry: true,
        imports: ['shared.js', 'b.js'],
        code: 'import "./shared.js";\nimport "./b.js";\nimport "dep/own.css";\n',
      },
      'b.js': {isEntry: true, code: 'import "dep/entry.css";\n'},
      'shared.js': {code: 'import "dep/shared.css";\n'},
    }
    const {code} = run(chunks)

    // `dep/shared.css` -> `dep/entry.css` -> `dep/own.css` stays the order they run in
    expect(code).toEqual({
      'a.js': chunks['a.js'].code,
      'b.js': chunks['b.js'].code,
      'shared.js': chunks['shared.js'].code,
    })
  })

  test('keeps the order of stylesheets that one entry moves and another keeps in place', () => {
    const chunks = {
      'a.js': {
        isEntry: true,
        imports: ['b.js', 'x.js', 'y.js'],
        code: 'import "./b.js";\nimport "./x.js";\nimport "./y.js";\nimport "dep/own.css";\n',
      },
      'b.js': {isEntry: true, code: 'import "dep/b.css";\n'},
      'c.js': {isEntry: true, imports: ['y.js'], code: 'import "./y.js";\n'},
      'x.js': {code: 'import "dep/x.css";\n'},
      'y.js': {imports: ['b.js'], code: 'import "./b.js";\nimport "dep/y.css";\n'},
    }
    const {code} = run(chunks)

    // `c.js` keeps `dep/y.css` in `y.js`, behind `dep/b.css`; `a.js` keeps both of its
    // stylesheets where they are, so `dep/x.css` still runs before `dep/y.css`
    expect(code).toEqual(Object.fromEntries(Object.entries(chunks).map(([f, c]) => [f, c.code])))
  })

  test('hoists in front of an import that follows an imported entry', () => {
    const {code} = run({
      'a.js': {
        isEntry: true,
        imports: ['b.js', 'shared.js'],
        code: 'import "./b.js";\nimport "./shared.js";\n',
      },
      'b.js': {isEntry: true, code: 'import "dep/entry.css";\n'},
      'shared.js': {code: 'import "dep/shared.css";\n'},
    })

    expect(code['a.js']).toBe('import "./b.js";\nimport "dep/shared.css";\nimport "./shared.js";\n')
    expect(code['shared.js']).toBe('')
  })

  test('rewrites a relative specifier for the directory of the chunk it moves into', () => {
    const {code, hoists} = run({
      'a.js': {isEntry: true, imports: ['shared.js'], code: 'import "./shared.js";\n'},
      'nested/e.js': {
        isEntry: true,
        imports: ['shared.js'],
        code: 'import "../shared.js";\n',
      },
      'shared.js': {code: 'import "./styles/table.css?v=1";\n'},
    })

    expect(code['a.js']).toBe('import "./styles/table.css?v=1";\nimport "./shared.js";\n')
    expect(code['nested/e.js']).toBe('import "../styles/table.css?v=1";\nimport "../shared.js";\n')
    expect(hoists.get(outFile('nested/e.js'))).toEqual([
      {
        plugin: 'sanity-css-hoist',
        specifier: '../styles/table.css?v=1',
        fromChunk: 'shared.js',
        lazy: false,
      },
    ])
  })

  test('rewrites only the path of a relative specifier, not its query', () => {
    const {code} = run({
      'a.js': {
        isEntry: true,
        imports: ['nested/shared.js'],
        code: 'import "./nested/shared.js";\n',
      },
      'nested/shared.js': {
        code: 'import "./theme.css?asset=https://cdn.example/theme";\nimport "./theme.css";\n',
      },
    })

    // A normalized query would read `https:/cdn.example/theme`; with another query, or none,
    // it is another stylesheet
    expect(code['a.js']).toBe(
      'import "./nested/theme.css?asset=https://cdn.example/theme";\nimport "./nested/theme.css";\nimport "./nested/shared.js";\n',
    )
    expect(code['nested/shared.js']).toBe('')
  })

  test('hoists a stylesheet whose specifier has a hash, and keeps the hash', () => {
    const {code} = run({
      'a.js': {
        isEntry: true,
        imports: ['nested/shared.js'],
        code: 'import "./nested/shared.js";\n',
      },
      'nested/shared.js': {code: 'import "./theme.css#dark";\nimport "./theme.css";\n'},
    })

    expect(code['a.js']).toBe(
      'import "./nested/theme.css#dark";\nimport "./nested/theme.css";\nimport "./nested/shared.js";\n',
    )
    expect(code['nested/shared.js']).toBe('')
  })

  test('leaves a stylesheet in place that runs after the styles of an entry it imports', () => {
    const {code} = run({
      'a.js': {isEntry: true, imports: ['shared.js'], code: 'import "./shared.js";\n'},
      'b.js': {isEntry: true, code: 'import "dep/before.css";\n'},
      'shared.js': {
        imports: ['b.js'],
        code: 'import "./b.js";\nimport "dep/after.css";\n',
      },
    })

    // Hoisting `dep/after.css` into `a.js` would run it before `b.js` loads `dep/before.css`
    expect(code['a.js']).toBe('import "./shared.js";\n')
    expect(code['shared.js']).toBe('import "./b.js";\nimport "dep/after.css";\n')
  })

  test('leaves the stylesheets in place that would move past an entry behind the own imports', () => {
    const chunks = {
      'a.js': {
        isEntry: true,
        imports: ['shared.js'],
        code: 'import "./shared.js";\nimport "sanity/bundle.css";\n',
      },
      'b.js': {isEntry: true, code: 'import "dep/b.css";\n'},
      'shared.js': {
        imports: ['b.js'],
        code: 'import "dep/first.css";\nimport "./b.js";\nimport "dep/after.css";\n',
      },
    }
    const {code} = run(chunks)

    // After `sanity/bundle.css`, `dep/first.css` would run after `b.js` loads `dep/b.css`
    expect(code['a.js']).toBe(chunks['a.js'].code)
    expect(code['shared.js']).toBe(chunks['shared.js'].code)
  })

  test('ignores imports of externals, which have no chunk', () => {
    const {code} = run({
      'a.js': {isEntry: true, imports: ['shared.js'], code: 'import "./shared.js";\n'},
      'shared.js': {
        imports: ['../external.js'],
        code: 'import "../external.js";\nimport "dep/styles.css";\n',
      },
    })

    expect(code['a.js']).toBe('import "dep/styles.css";\nimport "./shared.js";\n')
    expect(code['shared.js']).toBe('import "../external.js";\n')
  })

  test('keeps the `./` of a hoisted stylesheet whose name starts with a dot', () => {
    const {code} = run({
      'a.js': {isEntry: true, imports: ['shared.js'], code: 'import "./shared.js";\n'},
      'shared.js': {code: 'import "./.theme.css";\n'},
    })

    expect(code['a.js']).toBe('import "./.theme.css";\nimport "./shared.js";\n')
  })

  test('moves the CSS of a lazy chunk, and of what it imports, into the entries that can load it', () => {
    const {code, hoists} = run({
      'main.js': {
        isEntry: true,
        imports: ['shared.js'],
        dynamicImports: ['lazy.js'],
        code: 'import "pkg/own.css";\nimport {s} from "./shared.js";\nexport const load = () => import("./lazy.js");\n',
      },
      'other.js': {
        isEntry: true,
        dynamicImports: ['lazy.js'],
        code: 'export const load = () => import("./lazy.js");\n',
      },
      'lazy.js': {
        imports: ['shared.js', 'table.js'],
        code: 'import {s} from "./shared.js";\nimport {t} from "./table.js";\nimport "dep/lazy.css";\nexport const l = [s, t];\n',
      },
      'shared.js': {code: 'import "dep/shared.css";\nexport const s = 1;\n'},
      'table.js': {code: 'import "dep/table.css";\nexport const t = 1;\n'},
    })

    // What the lazy chunk brings in goes after the entry's last import, in the order it ran;
    // `dep/shared.css` already runs through the static import, so it is not repeated
    expect(code['main.js']).toBe(
      'import "pkg/own.css";\nimport "dep/shared.css";\nimport {s} from "./shared.js";\nimport "dep/table.css";\nimport "dep/lazy.css";\nexport const load = () => import("./lazy.js");\n',
    )
    // An entry without static imports gets them at the top
    expect(code['other.js']).toBe(
      'import "dep/shared.css";\nimport "dep/table.css";\nimport "dep/lazy.css";\nexport const load = () => import("./lazy.js");\n',
    )
    expect(code['lazy.js']).toBe(
      'import {s} from "./shared.js";\nimport {t} from "./table.js";\nexport const l = [s, t];\n',
    )
    expect(code['shared.js']).toBe('export const s = 1;\n')
    expect(code['table.js']).toBe('export const t = 1;\n')
    expect(hoists.get(outFile('other.js'))?.map(({fromChunk}) => fromChunk)).toEqual([
      'shared.js',
      'table.js',
      'lazy.js',
    ])
  })

  test('loads the CSS of an entry it imports with `import()` up front, and the entry keeps it', () => {
    const {code, hoists} = run({
      'a.js': {
        isEntry: true,
        dynamicImports: ['b.js'],
        code: 'export const load = () => import("./b.js");\n',
      },
      'b.js': {
        isEntry: true,
        imports: ['shared.js'],
        code: 'import "dep/b.css";\nimport "./shared.js";\n',
      },
      'shared.js': {code: 'import "dep/styles.css";\n'},
    })

    expect(code['a.js']).toBe(
      'import "dep/b.css";\nimport "dep/styles.css";\nexport const load = () => import("./b.js");\n',
    )
    expect(code['b.js']).toBe(
      'import "dep/b.css";\nimport "dep/styles.css";\nimport "./shared.js";\n',
    )
    expect(code['shared.js']).toBe('')
    expect(hoists.get(outFile('a.js'))).toEqual([
      {
        plugin: 'sanity-css-hoist',
        specifier: 'dep/b.css',
        fromChunk: 'b.js',
        lazy: true,
        alsoKept: 'entry',
      },
      {plugin: 'sanity-css-hoist', specifier: 'dep/styles.css', fromChunk: 'shared.js', lazy: true},
    ])
  })

  test('hoists the CSS of a lazy chunk that imports an entry, after the styles of the entry', () => {
    const {code} = run({
      'a.js': {
        isEntry: true,
        dynamicImports: ['lazy.js'],
        code: 'export const load = () => import("./lazy.js");\n',
      },
      'b.js': {isEntry: true, code: 'import "dep/b.css";\n'},
      'lazy.js': {imports: ['b.js'], code: 'import "./b.js";\nimport "dep/lazy.css";\n'},
    })

    // Unlike behind a static import, `dep/lazy.css` doesn't stay put: it would load late, and
    // `dep/b.css` comes with it, so the two keep their order
    expect(code['a.js']).toBe(
      'import "dep/b.css";\nimport "dep/lazy.css";\nexport const load = () => import("./lazy.js");\n',
    )
    expect(code['b.js']).toBe('import "dep/b.css";\n')
    expect(code['lazy.js']).toBe('import "./b.js";\n')
  })

  test('does not copy the CSS of an entry it already imports statically', () => {
    const {code, hoists} = run({
      'a.js': {
        isEntry: true,
        imports: ['b.js'],
        dynamicImports: ['lazy.js'],
        code: 'import "./b.js";\nexport const load = () => import("./lazy.js");\n',
      },
      'b.js': {isEntry: true, code: 'import "dep/b.css";\n'},
      'lazy.js': {imports: ['b.js'], code: 'import "./b.js";\nimport "dep/lazy.css";\n'},
    })

    expect(code['a.js']).toBe(
      'import "./b.js";\nimport "dep/lazy.css";\nexport const load = () => import("./lazy.js");\n',
    )
    expect(code['lazy.js']).toBe('import "./b.js";\n')
    expect(hoists.get(outFile('a.js'))?.map(({fromChunk}) => fromChunk)).toEqual(['lazy.js'])
  })

  test('copies a lazy stylesheet that another entry keeps in place, and says why it stays', () => {
    const {code, hoists, kept} = run({
      // Planned first: the later entry's pin must still be recorded on this one's copy
      'late.js': {
        isEntry: true,
        dynamicImports: ['s.js'],
        code: 'export const load = () => import("./s.js");\n',
      },
      'eager.js': {isEntry: true, imports: ['s.js'], code: 'import "./s.js";\n'},
      'b.js': {isEntry: true, code: 'import "dep/b.css";\n'},
      's.js': {imports: ['b.js'], code: 'import "./b.js";\nimport "dep/s.css";\n'},
    })

    // `eager.js` needs `dep/s.css` after `dep/b.css`, which runs inside `s.js`
    expect(code['eager.js']).toBe('import "./s.js";\n')
    expect(code['s.js']).toBe('import "./b.js";\nimport "dep/s.css";\n')
    expect(code['late.js']).toBe(
      'import "dep/b.css";\nimport "dep/s.css";\nexport const load = () => import("./s.js");\n',
    )
    expect(hoists.get(outFile('late.js'))?.map(({alsoKept}) => alsoKept)).toEqual([
      'entry',
      'order',
    ])
    expect(kept.get(outFile('s.js'))).toEqual([
      {plugin: 'sanity-css-hoist', specifier: 'dep/s.css', entry: 'eager.js'},
    ])
  })

  test('does not copy the CSS of a lazily loaded entry ahead of where another entry runs it', () => {
    const chunks = {
      'a.js': {
        isEntry: true,
        imports: ['b.js', 'c.js'],
        code: 'import "./b.js";\nimport "dep/own.css";\nimport "./c.js";\n',
      },
      'b.js': {
        isEntry: true,
        dynamicImports: ['c.js'],
        code: 'export const load = () => import("./c.js");\n',
      },
      'c.js': {isEntry: true, code: 'import "dep/c.css";\n'},
    }
    const {code, hoists} = run(chunks)

    // In `b.js`, `dep/c.css` would run ahead of `dep/own.css` in `a.js`
    expect(code).toEqual(Object.fromEntries(Object.entries(chunks).map(([f, c]) => [f, c.code])))
    expect(hoists.size).toBe(0)
  })

  test('loads the lazy CSS of an entry that more stylesheets run after up front, after them', () => {
    const {code, hoists, kept} = run({
      'a.js': {
        isEntry: true,
        imports: ['b.js'],
        code: 'import "./b.js";\nimport "dep/own.css";\n',
      },
      'b.js': {isEntry: true, imports: ['c.js'], code: 'import "./c.js";\n'},
      'c.js': {
        isEntry: true,
        dynamicImports: ['lazy.js'],
        code: 'export const load = () => import("./lazy.js");\n',
      },
      'lazy.js': {code: 'import "dep/lazy.css";\n'},
    })

    // At the end of `c.js` or `b.js`, `dep/lazy.css` would run ahead of `dep/own.css`; loaded
    // without `a.js`, they leave it to load with the lazy chunk
    expect(code['a.js']).toBe('import "./b.js";\nimport "dep/own.css";\nimport "dep/lazy.css";\n')
    expect(code['b.js']).toBe('import "./c.js";\n')
    expect(code['c.js']).toBe('export const load = () => import("./lazy.js");\n')
    expect(code['lazy.js']).toBe('import "dep/lazy.css";\n')
    expect(hoists.get(outFile('a.js'))).toEqual([
      {
        plugin: 'sanity-css-hoist',
        specifier: 'dep/lazy.css',
        fromChunk: 'lazy.js',
        lazy: true,
        alsoKept: 'order',
      },
    ])
    expect(kept.get(outFile('lazy.js'))).toEqual([
      {plugin: 'sanity-css-hoist', specifier: 'dep/lazy.css', entry: 'a.js'},
    ])
  })

  test('orders the lazy CSS an entry loads up front like the lazy chunks run it', () => {
    const {code} = run({
      'main.js': {
        isEntry: true,
        dynamicImports: ['y.js', 'outer.js'],
        code: 'export const y = () => import("./y.js");\nexport const outer = () => import("./outer.js");\n',
      },
      'y.js': {code: 'import "dep/y.css";\n'},
      'outer.js': {
        dynamicImports: ['inner.js'],
        code: 'export const load = () => import("./inner.js");\n',
      },
      'inner.js': {imports: ['y.js'], code: 'import "dep/x.css";\nimport "./y.js";\n'},
    })

    // `y.js` is found first, but `inner.js` runs `dep/x.css` before it
    expect(code['main.js']).toBe(
      'import "dep/x.css";\nimport "dep/y.css";\nexport const y = () => import("./y.js");\nexport const outer = () => import("./outer.js");\n',
    )
  })

  test('orders stylesheets that lazy chunks run in opposite orders after what both run before', () => {
    const {code} = run({
      'main.js': {
        isEntry: true,
        dynamicImports: ['c.js', 'abc.js', 'ba.js'],
        code: 'export const c = () => import("./c.js");\nexport const abc = () => import("./abc.js");\nexport const ba = () => import("./ba.js");\n',
      },
      'c.js': {code: 'import "dep/c.css";\n'},
      'abc.js': {code: 'import "dep/a.css";\nimport "dep/b.css";\nimport "dep/c.css";\n'},
      'ba.js': {code: 'import "dep/b.css";\nimport "dep/a.css";\n'},
    })

    // `dep/a.css` and `dep/b.css` keep the order they were found in, and both run before `dep/c.css`
    expect(code['main.js']).toBe(
      'import "dep/a.css";\nimport "dep/b.css";\nimport "dep/c.css";\nexport const c = () => import("./c.js");\nexport const abc = () => import("./abc.js");\nexport const ba = () => import("./ba.js");\n',
    )
  })

  test('orders a cycle of lazy stylesheets after what any of them runs after', () => {
    const {code} = run({
      'main.js': {
        isEntry: true,
        dynamicImports: ['b.js', 'xa.js', 'ab.js', 'ba.js'],
        code: 'export const b = () => import("./b.js");\nexport const xa = () => import("./xa.js");\nexport const ab = () => import("./ab.js");\nexport const ba = () => import("./ba.js");\n',
      },
      'b.js': {code: 'import "dep/b.css";\n'},
      'xa.js': {code: 'import "dep/x.css";\nimport "dep/a.css";\n'},
      'ab.js': {code: 'import "dep/a.css";\nimport "dep/b.css";\n'},
      'ba.js': {code: 'import "dep/b.css";\nimport "dep/a.css";\n'},
    })

    // `dep/b.css` is found first, but runs after `dep/a.css` in `ab.js`, which runs after `dep/x.css`
    expect(code['main.js']).toBe(
      'import "dep/x.css";\nimport "dep/b.css";\nimport "dep/a.css";\nexport const b = () => import("./b.js");\nexport const xa = () => import("./xa.js");\nexport const ab = () => import("./ab.js");\nexport const ba = () => import("./ba.js");\n',
    )
  })

  test('keeps lazy CSS out of an entry where a lazily loaded chunk runs other CSS first', () => {
    const {code} = run({
      'main.js': {
        isEntry: true,
        imports: ['b.js'],
        dynamicImports: ['lazy.js'],
        code: 'import "./b.js";\nexport const load = () => import("./lazy.js");\n',
      },
      'b.js': {
        isEntry: true,
        dynamicImports: ['c.js'],
        code: 'export const load = () => import("./c.js");\n',
      },
      'c.js': {isEntry: true, code: 'import "dep/y.css";\n'},
      'lazy.js': {
        imports: ['b.js', 'c.js'],
        code: 'import "./b.js";\nimport "dep/x.css";\nimport "./c.js";\n',
      },
    })

    // At the end of `b.js`, `dep/y.css` would run in `main.js` before the `dep/x.css` that
    // `lazy.js` runs first
    expect(code['b.js']).toBe('export const load = () => import("./c.js");\n')
    expect(code['main.js']).toBe(
      'import "./b.js";\nimport "dep/x.css";\nimport "dep/y.css";\nexport const load = () => import("./lazy.js");\n',
    )
    expect(code['lazy.js']).toBe('import "./b.js";\nimport "./c.js";\n')
  })

  test('follows nested `import()`s to the CSS that has to run first', () => {
    const {code} = run({
      'main.js': {
        isEntry: true,
        imports: ['b.js'],
        dynamicImports: ['outer.js'],
        code: 'import "./b.js";\nexport const load = () => import("./outer.js");\n',
      },
      'b.js': {
        isEntry: true,
        dynamicImports: ['c.js'],
        code: 'export const load = () => import("./c.js");\n',
      },
      'c.js': {isEntry: true, code: 'import "dep/y.css";\n'},
      'outer.js': {
        dynamicImports: ['inner.js'],
        code: 'export const load = () => import("./inner.js");\n',
      },
      'inner.js': {imports: ['c.js'], code: 'import "dep/x.css";\nimport "./c.js";\n'},
    })

    expect(code['b.js']).toBe('export const load = () => import("./c.js");\n')
    expect(code['main.js']).toBe(
      'import "./b.js";\nimport "dep/x.css";\nimport "dep/y.css";\nexport const load = () => import("./outer.js");\n',
    )
  })

  test('counts the CSS a lazy chunk runs before it loads another one with `import()`', () => {
    const {code} = run({
      'main.js': {
        isEntry: true,
        imports: ['b.js'],
        dynamicImports: ['outer.js'],
        code: 'import "./b.js";\nexport const load = () => import("./outer.js");\n',
      },
      'b.js': {
        isEntry: true,
        dynamicImports: ['c.js'],
        code: 'export const load = () => import("./c.js");\n',
      },
      'c.js': {isEntry: true, code: 'import "dep/y.css";\n'},
      'outer.js': {
        dynamicImports: ['c.js'],
        code: 'import "dep/x.css";\nexport const load = () => import("./c.js");\n',
      },
    })

    // Loading `outer.js`, then `c.js` from it, runs `dep/x.css` before `dep/y.css`
    expect(code['b.js']).toBe('export const load = () => import("./c.js");\n')
    expect(code['main.js']).toBe(
      'import "./b.js";\nimport "dep/x.css";\nimport "dep/y.css";\nexport const load = () => import("./outer.js");\n',
    )
    expect(code['outer.js']).toBe('export const load = () => import("./c.js");\n')
  })

  test('does not count a stylesheet that a lazy chunk loaded on the way has run already', () => {
    const {code} = run({
      'main.js': {
        isEntry: true,
        dynamicImports: ['b.js', 'outer.js'],
        code: 'export const b = () => import("./b.js");\nexport const outer = () => import("./outer.js");\n',
      },
      'b.js': {code: 'import "dep/b.css";\n'},
      'outer.js': {
        dynamicImports: ['inner.js'],
        code: 'import "dep/a.css";\nexport const load = () => import("./inner.js");\n',
      },
      'inner.js': {code: 'import "dep/b.css";\nimport "dep/a.css";\n'},
    })

    // Loaded from `outer.js`, `inner.js` only runs `dep/b.css`, after `dep/a.css`
    expect(code['main.js']).toBe(
      'import "dep/a.css";\nimport "dep/b.css";\nexport const b = () => import("./b.js");\nexport const outer = () => import("./outer.js");\n',
    )
  })

  test('does not count an `import()` of a chunk the entry has run as loading later', () => {
    const {code} = run({
      'main.js': {isEntry: true, imports: ['hub.js'], code: 'import "./hub.js";\n'},
      'hub.js': {
        dynamicImports: ['one.js', 'two.js'],
        code: 'export const one = () => import("./one.js");\nexport const two = () => import("./two.js");\n',
      },
      'one.js': {imports: ['hub.js'], code: 'import "./hub.js";\nimport "dep/b.css";\n'},
      'two.js': {code: 'import "dep/x.css";\nimport "dep/b.css";\n'},
    })

    // `hub.js` has run with `main.js`, so `two.js` doesn't load after `one.js` through it
    expect(code['main.js']).toBe('import "./hub.js";\nimport "dep/x.css";\nimport "dep/b.css";\n')
  })

  test('does not count an `import()` of a lazy chunk loaded earlier as loading later', () => {
    const {code} = run({
      'main.js': {
        isEntry: true,
        dynamicImports: ['hub.js'],
        code: 'export const load = () => import("./hub.js");\n',
      },
      'hub.js': {
        dynamicImports: ['one.js', 'two.js'],
        code: 'export const one = () => import("./one.js");\nexport const two = () => import("./two.js");\n',
      },
      'one.js': {imports: ['hub.js'], code: 'import "./hub.js";\nimport "dep/b.css";\n'},
      'two.js': {code: 'import "dep/x.css";\nimport "dep/b.css";\n'},
    })

    // `hub.js` has run before `one.js` loads, so `two.js` doesn't load after `one.js` through it
    expect(code['main.js']).toBe(
      'import "dep/x.css";\nimport "dep/b.css";\nexport const load = () => import("./hub.js");\n',
    )
  })

  test('orders the CSS of a thousand nested lazy chunks like they run', () => {
    const length = 1000
    const chunks: Record<string, ChunkSpec> = {}
    for (let index = 0; index < length; index++) {
      const next = index + 1 < length ? `c${index + 1}.js` : undefined
      chunks[`c${index}.js`] = {
        isEntry: index === 0,
        dynamicImports: next ? [next] : [],
        code: `import "dep/c${index}.css";\n${next ? `export const load = () => import("./${next}");\n` : ''}`,
      }
    }
    const {code} = run(chunks)

    // Every stylesheet runs after the ones of the chunks that load it
    const css = Array.from({length}, (_, index) => `import "dep/c${index}.css";\n`).join('')
    expect(code['c0.js']).toBe(`${css}export const load = () => import("./c1.js");\n`)
    expect(code['c1.js']).toBe('export const load = () => import("./c2.js");\n')
    expect(code['c999.js']).toBe('')
  })

  test('past the state budget, keeps what every way to a lazy chunk runs first', () => {
    const chunks: Record<string, ChunkSpec> = {
      'main.js': {
        isEntry: true,
        dynamicImports: ['yOnly.js', 'p.js', 'q.js'],
        code: 'export const y = () => import("./yOnly.js");\nexport const p = () => import("./p.js");\nexport const q = () => import("./q.js");\n',
      },
      'yOnly.js': {code: 'import "dep/y.css";\n'},
      'p.js': {
        dynamicImports: ['t.js'],
        code: 'import "dep/x.css";\nexport const load = () => import("./t.js");\n',
      },
      'q.js': {dynamicImports: ['t.js'], code: 'export const load = () => import("./t.js");\n'},
      't.js': {code: 'import "dep/x.css";\nimport "dep/y.css";\n'},
    }

    // Loaded from `p.js`, `t.js` only runs `dep/y.css`, and from `q.js` both: either way, after
    // `dep/x.css`
    const expected = `import "dep/x.css";\nimport "dep/y.css";\n${chunks['main.js']!.code}`
    expect(run(chunks).code['main.js']).toBe(expected)
    expect(run(chunks, 'es', {maxLazyStates: 0}).code['main.js']).toBe(expected)
  })

  test('past the state budget, holds a stylesheet back by one that ran first on another way', () => {
    const chunks: Record<string, ChunkSpec> = {
      'main.js': {
        isEntry: true,
        dynamicImports: ['rOnly.js', 'p.js', 'q.js'],
        code: 'export const r = () => import("./rOnly.js");\nexport const p = () => import("./p.js");\nexport const q = () => import("./q.js");\n',
      },
      'rOnly.js': {code: 'import "dep/r.css";\n'},
      'p.js': {
        dynamicImports: ['t.js'],
        code: 'import "dep/s.css";\nimport "dep/r.css";\nexport const load = () => import("./t.js");\n',
      },
      'q.js': {dynamicImports: ['t.js'], code: 'export const load = () => import("./t.js");\n'},
      't.js': {code: 'import "dep/s.css";\n'},
    }
    const lazy = chunks['main.js']!.code

    expect(run(chunks).code['main.js']).toBe(`import "dep/s.css";\nimport "dep/r.css";\n${lazy}`)
    // Merged, `t.js` runs `dep/s.css` as from `q.js`, after the `dep/r.css` that ran from `p.js`.
    // The two then run in opposite orders and keep the order they were found in.
    expect(run(chunks, 'es', {maxLazyStates: 0}).code['main.js']).toBe(
      `import "dep/r.css";\nimport "dep/s.css";\n${lazy}`,
    )
  })

  test('past the state budget, keeps lazy CSS out of an entry where a lazy chunk runs CSS first', () => {
    const {code} = run(
      {
        'main.js': {
          isEntry: true,
          imports: ['b.js'],
          dynamicImports: ['lazy.js'],
          code: 'import "./b.js";\nexport const load = () => import("./lazy.js");\n',
        },
        'b.js': {
          isEntry: true,
          dynamicImports: ['c.js'],
          code: 'export const load = () => import("./c.js");\n',
        },
        'c.js': {isEntry: true, code: 'import "dep/y.css";\n'},
        'lazy.js': {
          imports: ['b.js', 'c.js'],
          code: 'import "./b.js";\nimport "dep/x.css";\nimport "./c.js";\n',
        },
      },
      'es',
      {maxLazyStates: 0},
    )

    expect(code['b.js']).toBe('export const load = () => import("./c.js");\n')
    expect(code['main.js']).toBe(
      'import "./b.js";\nimport "dep/x.css";\nimport "dep/y.css";\nexport const load = () => import("./lazy.js");\n',
    )
    expect(code['lazy.js']).toBe('import "./b.js";\nimport "./c.js";\n')
  })

  test('past the state budget, stops at lazy chunks that load each other', () => {
    const {code} = run(
      {
        'main.js': {
          isEntry: true,
          dynamicImports: ['p.js', 'q.js'],
          code: 'export const p = () => import("./p.js");\nexport const q = () => import("./q.js");\n',
        },
        'p.js': {
          dynamicImports: ['q.js'],
          code: 'import "dep/a.css";\nexport const load = () => import("./q.js");\n',
        },
        'q.js': {
          dynamicImports: ['p.js'],
          code: 'import "dep/b.css";\nexport const load = () => import("./p.js");\n',
        },
      },
      'es',
      {maxLazyStates: 0},
    )

    expect(code['main.js']).toBe(
      'import "dep/a.css";\nimport "dep/b.css";\nexport const p = () => import("./p.js");\nexport const q = () => import("./q.js");\n',
    )
    expect(code['p.js']).toBe('export const load = () => import("./q.js");\n')
    expect(code['q.js']).toBe('export const load = () => import("./p.js");\n')
  })

  test('keeps lazy CSS at the end of an imported entry when nothing has to run first', () => {
    const {code} = run({
      'main.js': {
        isEntry: true,
        imports: ['b.js'],
        dynamicImports: ['other.js'],
        code: 'import "./b.js";\nexport const load = () => import("./other.js");\n',
      },
      'b.js': {
        isEntry: true,
        dynamicImports: ['c.js'],
        code: 'export const load = () => import("./c.js");\n',
      },
      'c.js': {isEntry: true, code: 'import "dep/y.css";\n'},
      'other.js': {code: 'import "dep/z.css";\n'},
    })

    // No lazy chunk runs `dep/z.css` before `dep/y.css`, so `b.js` loads its lazy CSS up front too
    expect(code['b.js']).toBe('import "dep/y.css";\nexport const load = () => import("./c.js");\n')
    expect(code['main.js']).toBe(
      'import "./b.js";\nimport "dep/z.css";\nexport const load = () => import("./other.js");\n',
    )
  })

  test('does not hold back lazy CSS that the importing entry runs itself', () => {
    const {code} = run({
      'main.js': {
        isEntry: true,
        imports: ['b.js'],
        dynamicImports: ['other.js'],
        code: 'import "./b.js";\nimport "dep/y.css";\nexport const load = () => import("./other.js");\n',
      },
      'b.js': {
        isEntry: true,
        dynamicImports: ['c.js'],
        code: 'export const load = () => import("./c.js");\n',
      },
      'c.js': {isEntry: true, code: 'import "dep/y.css";\n'},
      'other.js': {code: 'import "dep/z.css";\nimport "dep/y.css";\n'},
    })

    // `dep/y.css` has run in `main.js` by the time `other.js` loads, so `dep/z.css` stays after it
    expect(code['b.js']).toBe('import "dep/y.css";\nexport const load = () => import("./c.js");\n')
    expect(code['main.js']).toBe(
      'import "./b.js";\nimport "dep/y.css";\nimport "dep/z.css";\nexport const load = () => import("./other.js");\n',
    )
    expect(code['other.js']).toBe('')
  })

  test('puts hoisted CSS after the hashbang and directive prologue', () => {
    const {code} = run({
      'cli.js': {
        isEntry: true,
        dynamicImports: ['lazy.js'],
        code: '#!/usr/bin/env node\n"use client";\nexport const load = () => import("./lazy.js");\n',
      },
      'client.js': {
        isEntry: true,
        dynamicImports: ['lazy.js'],
        code: "'use client'\nexport const load = () => import('./lazy.js');\n",
      },
      'lazy.js': {code: 'import "dep/lazy.css";\n'},
    })

    expect(code['cli.js']).toBe(
      '#!/usr/bin/env node\n"use client";\nimport "dep/lazy.css";\nexport const load = () => import("./lazy.js");\n',
    )
    expect(code['client.js']).toBe(
      "'use client'\nimport \"dep/lazy.css\";\nexport const load = () => import('./lazy.js');\n",
    )
  })

  test('hoists past an imported entry whose styles have all run already', () => {
    const {code} = run({
      'a.js': {
        isEntry: true,
        imports: ['one.js', 'two.js'],
        code: 'import "./one.js";\nimport "./two.js";\n',
      },
      'b.js': {isEntry: true, imports: ['one.js'], code: 'import "./one.js";\n'},
      'one.js': {code: 'import "dep/one.css";\n'},
      'two.js': {imports: ['b.js'], code: 'import "./b.js";\nimport "dep/two.css";\n'},
    })

    // `b.js` only loads `dep/one.css`, which `a.js` has run by the time it imports `two.js`
    expect(code['a.js']).toBe(
      'import "dep/one.css";\nimport "./one.js";\nimport "dep/two.css";\nimport "./two.js";\n',
    )
    expect(code['two.js']).toBe('import "./b.js";\n')
  })

  test('hoists past an imported entry that only reaches back into the chunk being collected', () => {
    const {code} = run({
      'a.js': {isEntry: true, imports: ['shared.js'], code: 'import "./shared.js";\n'},
      'b.js': {isEntry: true, imports: ['shared.js'], code: 'import "./shared.js";\n'},
      'shared.js': {imports: ['b.js'], code: 'import "./b.js";\nimport "dep/after.css";\n'},
    })

    // `shared.js` is already running when `b.js` imports it back, so `b.js` runs no stylesheet
    expect(code['a.js']).toBe('import "dep/after.css";\nimport "./shared.js";\n')
    expect(code['shared.js']).toBe('import "./b.js";\n')
  })

  test('only rewrites ESM output', () => {
    const chunks = {
      'a.cjs': {isEntry: true, imports: ['shared.cjs'], code: 'require("./shared.cjs");\n'},
      'shared.cjs': {code: 'require("dep/styles.css");\n'},
    }
    const {code, hoists} = run(chunks, 'cjs')

    expect(code).toEqual({'a.cjs': chunks['a.cjs'].code, 'shared.cjs': chunks['shared.cjs'].code})
    expect(hoists.size).toBe(0)
  })

  test('moves the sourcemap lines with the code', () => {
    const {code, mappings} = run({
      'a.js': {
        isEntry: true,
        imports: ['shared.js'],
        code: 'import {s} from "./shared.js";\nexport const a = s;\n',
        mappings: 'AAAA;AACA',
      },
      'shared.js': {
        code: '\nimport "dep/styles.css";\nexport const s = 1;\n',
        mappings: 'AAAA;AACA;AACA',
      },
    })

    expect(code['a.js']).toBe(
      'import "dep/styles.css";\nimport {s} from "./shared.js";\nexport const a = s;\n',
    )
    expect(mappings['a.js.map']).toBe(';AAAA;AACA')
    expect(code['shared.js']).toBe('\nexport const s = 1;\n')
    // The removed line's mapping is gone, and the next one still points at its own source line
    expect(mappings['shared.js.map']).toBe('AAAA;AAEA')
  })

  test('leaves a build with inline sourcemaps as it is', () => {
    const chunks = {
      'a.js': {
        isEntry: true,
        imports: ['shared.js'],
        code: 'import "./shared.js";\nexport const a = 1;\n//# sourceMappingURL=data:application/json;base64,e30=',
      },
      'shared.js': {code: 'import "dep/styles.css";\n'},
    }
    const {code, hoists} = run(chunks)

    expect(code).toEqual({'a.js': chunks['a.js'].code, 'shared.js': chunks['shared.js'].code})
    expect(hoists.size).toBe(0)
  })
})
