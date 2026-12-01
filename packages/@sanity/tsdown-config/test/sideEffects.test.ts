import {mkdir, mkdtemp, readdir, readFile, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'tsdown'
import {afterEach, describe, expect, test} from 'vitest'
import {
  collectSideEffects,
  recordedChunkFacts,
  sideEffectsChunksPlugin,
  writePackageSideEffects,
} from '../src/sideEffects.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const cssModulesFixture = path.resolve(__dirname, 'fixtures/css-modules-library')
const react19Fixture = path.resolve(__dirname, 'fixtures/react-19-library')
const pandaFixture = path.resolve(__dirname, 'fixtures/panda-library')
const pandaUsageFixture = path.resolve(__dirname, 'fixtures/panda-usage-library')
const chunkCssFixture = path.resolve(__dirname, 'fixtures/chunk-css-library')

const tempDirs: string[] = []

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, {recursive: true, force: true})))
})

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'tsdown-config-side-effects-'))
  tempDirs.push(dir)
  return dir
}

describe('collectSideEffects', () => {
  test('lists CSS assets and JS files that import them after a CSS modules build', () => {
    expect(
      collectSideEffects({
        cwd: cssModulesFixture,
        outDir: 'dist',
      }),
    ).toEqual(['./dist/index.js', './dist/style.css'])
  })

  test('lists CSS and both dual-format entries after a panda build', () => {
    expect(
      collectSideEffects({
        cwd: pandaFixture,
        outDir: 'dist',
      }),
    ).toEqual(['./dist/bundle.css', './dist/index.cjs', './dist/index.js'])
  })

  test('returns false when the build produced no side-effectful files', () => {
    expect(
      collectSideEffects({
        cwd: react19Fixture,
        outDir: 'dist',
      }),
    ).toBe(false)
  })

  test('treats vanilla-extract-style .css.js chunks as side-effectful, not *-css.js shims', async () => {
    const cwd = await tempDir()
    const dist = path.join(cwd, 'dist')
    await mkdir(dist, {recursive: true})
    await Promise.all([
      writeFile(path.join(dist, 'button.css.js'), 'injectStyles()', 'utf8'),
      writeFile(path.join(dist, 'style-css.js'), '// no-op shim\n', 'utf8'),
      writeFile(path.join(dist, 'style.css'), '.x{}', 'utf8'),
      writeFile(path.join(dist, 'index.js'), 'export const x = 1\n', 'utf8'),
    ])

    expect(collectSideEffects({cwd, outDir: 'dist'})).toEqual([
      './dist/button.css.js',
      './dist/style.css',
    ])
  })

  test('detects minified ESM CSS imports and compressed CJS requires', async () => {
    const cwd = await tempDir()
    const dist = path.join(cwd, 'dist')
    await mkdir(dist, {recursive: true})
    await Promise.all([
      writeFile(
        path.join(dist, 'index.js'),
        // Full minify may drop the space after `import`
        'import"example/style.css";export const x = 1;\n',
        'utf8',
      ),
      writeFile(
        path.join(dist, 'index.cjs'),
        'require("example/style.css"), Object.defineProperty(exports, "x", {value: 1});\n',
        'utf8',
      ),
      writeFile(path.join(dist, 'style.css'), '.x{}', 'utf8'),
    ])

    expect(collectSideEffects({cwd, outDir: 'dist'})).toEqual([
      './dist/index.cjs',
      './dist/index.js',
      './dist/style.css',
    ])
  })

  test('detects CSS imports and requires with a query or hash', async () => {
    const cwd = await tempDir()
    const dist = path.join(cwd, 'dist')
    await mkdir(dist, {recursive: true})
    await Promise.all([
      writeFile(path.join(dist, 'hash.js'), 'import "./theme.css#dark";\n', 'utf8'),
      writeFile(path.join(dist, 'query.js'), 'import "./theme.css?v=1";\n', 'utf8'),
      writeFile(path.join(dist, 'hash.cjs'), 'require("./theme.css#dark");\n', 'utf8'),
    ])

    expect(collectSideEffects({cwd, outDir: 'dist'})).toEqual([
      './dist/hash.cjs',
      './dist/hash.js',
      './dist/query.js',
    ])
  })

  test('ignores CSS import mention inside JSDoc', async () => {
    const cwd = await tempDir()
    const dist = path.join(cwd, 'dist')
    await mkdir(dist, {recursive: true})
    await writeFile(
      path.join(dist, 'plugin.js'),
      '/**\n * prepends `import "./style.css"` to entry chunks\n */\nexport const x = 1\n',
      'utf8',
    )

    expect(collectSideEffects({cwd, outDir: 'dist'})).toBe(false)
  })

  test('orders entries by code point, not by locale', async () => {
    const cwd = await tempDir()
    const dist = path.join(cwd, 'dist')
    await mkdir(dist, {recursive: true})
    await Promise.all(
      ['bundle.css', '_unstable.js', 'a-b.js', 'a.b.js', 'B.js'].map((name) =>
        writeFile(
          path.join(dist, name),
          name.endsWith('.css') ? '.x{}' : 'import "./bundle.css";\n',
          'utf8',
        ),
      ),
    )

    expect(collectSideEffects({cwd, outDir: 'dist'})).toEqual([
      './dist/B.js',
      './dist/_unstable.js',
      './dist/a-b.js',
      './dist/a.b.js',
      './dist/bundle.css',
    ])
  })

  test('reports why each file is listed', async () => {
    const cwd = await tempDir()
    const dist = path.join(cwd, 'dist')
    await mkdir(dist, {recursive: true})
    await Promise.all([
      writeFile(path.join(dist, 'button.css.js'), 'injectStyles()', 'utf8'),
      writeFile(path.join(dist, 'style.css'), '.x{}', 'utf8'),
      writeFile(
        path.join(dist, 'index.js'),
        'import "example/style.css";\nimport "./theme.css";\nimport "example/style.css";\n',
        'utf8',
      ),
      writeFile(path.join(dist, 'index.cjs'), 'require("example/style.css");\n', 'utf8'),
    ])

    const reasons = new Map()
    collectSideEffects({cwd, outDir: 'dist', reasons})
    expect(Object.fromEntries(reasons)).toEqual({
      './dist/button.css.js': {kind: 'css-js-chunk'},
      './dist/style.css': {kind: 'css-asset'},
      './dist/index.js': {kind: 'css-import', specifiers: ['example/style.css', './theme.css']},
      './dist/index.cjs': {kind: 'css-import', specifiers: ['example/style.css']},
    })
  })
})

function facts(isEntry: boolean, sideEffectOnlyCssModules: string[] = []) {
  return {isEntry, sideEffectOnlyCssModules}
}

describe('sideEffectsChunksPlugin', () => {
  test('does not record facts while watching', () => {
    const plugin = sideEffectsChunksPlugin()
    const hook = plugin.generateBundle
    if (hook === undefined || typeof hook === 'function') {
      expect.unreachable('expected a generateBundle object hook')
    }
    const before = recordedChunkFacts().size
    hook.handler.call({meta: {watchMode: true}} as never, {} as never, {} as never, false)
    expect(recordedChunkFacts().size).toBe(before)
  })
})

describe('collectSideEffects for chunks that are not entries', () => {
  test('lists every chunk whose emitted code still holds a CSS import', async () => {
    const cwd = await tempDir()
    const dist = path.join(cwd, 'dist')
    await mkdir(dist)
    const files: Record<string, string> = {
      'entry.js': 'import "pkg/style.css";\nimport "./bare.js";\nexport { t } from "./used.js";\n',
      'used.js': 'import "dep/a.css";\nexport const t = 1;\n',
      'bare.js': 'import "dep/b.css";\n',
      'side-effect-only.js': 'import "dep/c.css";\nexport const u = 1;\n',
      'unknown.js': 'import "dep/d.css";\nexport const v = 1;\n',
      // Imported for its exports, and the emitted file carries no CSS import: not listed.
      'plain.js': 'export const p = 1;\n',
    }
    for (const [file, code] of Object.entries(files)) {
      await writeFile(path.join(dist, file), code)
    }
    const reasons = new Map()
    expect(
      collectSideEffects({
        cwd,
        outDir: 'dist',
        chunkFacts: new Map([
          [path.join(dist, 'entry.js'), facts(true)],
          [path.join(dist, 'used.js'), facts(false)],
          [path.join(dist, 'bare.js'), facts(false)],
          [path.join(dist, 'side-effect-only.js'), facts(false, ['/src/global.ts'])],
          [path.join(dist, 'plain.js'), facts(false)],
        ]),
        reasons,
      }),
    ).toEqual([
      './dist/bare.js',
      './dist/entry.js',
      './dist/side-effect-only.js',
      // Without facts, a file is listed like an entry
      './dist/unknown.js',
      // Imported for its exports, but the CSS import is still in the file
      './dist/used.js',
    ])
    expect(reasons.get('./dist/used.js')).toEqual({
      kind: 'css-import',
      specifiers: ['dep/a.css'],
      holdsCssImport: true,
    })
  })

  test('records every adjacent bare require', async () => {
    const cwd = await tempDir()
    const dist = path.join(cwd, 'dist')
    await mkdir(dist)
    await writeFile(path.join(dist, 'entry.cjs'), 'require("./a.cjs");require("./b.cjs");\n')
    await writeFile(path.join(dist, 'a.cjs'), 'require("dep/a.css");\n')
    await writeFile(path.join(dist, 'b.cjs'), 'require("dep/b.css");\n')
    expect(
      collectSideEffects({
        cwd,
        outDir: 'dist',
        chunkFacts: new Map([
          [path.join(dist, 'a.cjs'), facts(false)],
          [path.join(dist, 'b.cjs'), facts(false)],
          [path.join(dist, 'entry.cjs'), facts(true)],
        ]),
      }),
    ).toEqual(['./dist/a.cjs', './dist/b.cjs'])
  })
})

describe('writePackageSideEffects', () => {
  test('rewrites sideEffects and preserves indentation', async () => {
    const cwd = await tempDir()
    const packageJsonPath = path.join(cwd, 'package.json')
    await writeFile(packageJsonPath, '{\n  "name": "example",\n  "sideEffects": true\n}\n', 'utf8')

    expect(
      writePackageSideEffects({
        packageJsonPath,
        sideEffects: ['./dist/index.js', './dist/style.css'],
      }),
    ).toBe(true)

    expect(await readFile(packageJsonPath, 'utf8')).toBe(
      '{\n  "name": "example",\n  "sideEffects": [\n    "./dist/index.js",\n    "./dist/style.css"\n  ]\n}\n',
    )
  })

  test('is a no-op when the value already matches', async () => {
    const cwd = await tempDir()
    const packageJsonPath = path.join(cwd, 'package.json')
    const original = '{\n  "name": "example",\n  "sideEffects": false\n}\n'
    await writeFile(packageJsonPath, original, 'utf8')

    expect(writePackageSideEffects({packageJsonPath, sideEffects: false})).toBe(false)
    expect(await readFile(packageJsonPath, 'utf8')).toBe(original)
  })
})

describe('sideEffects after fixture builds', () => {
  test('css-modules-library package.json lists exact CSS and entry paths', async () => {
    const pkg = JSON.parse(await readFile(path.join(cssModulesFixture, 'package.json'), 'utf8'))
    expect(pkg.sideEffects).toEqual(['./dist/index.js', './dist/style.css'])
  })

  test('react-19-library package.json is sideEffects: false', async () => {
    const pkg = JSON.parse(await readFile(path.join(react19Fixture, 'package.json'), 'utf8'))
    expect(pkg.sideEffects).toBe(false)
  })

  test('panda-library package.json lists CSS and both format entries', async () => {
    const pkg = JSON.parse(await readFile(path.join(pandaFixture, 'package.json'), 'utf8'))
    expect(pkg.sideEffects).toEqual(['./dist/bundle.css', './dist/index.cjs', './dist/index.js'])
  })

  test('panda-usage-library lists only the entry whose code uses the stylesheet', async () => {
    const pkg = JSON.parse(await readFile(path.join(pandaUsageFixture, 'package.json'), 'utf8'))
    expect(pkg.sideEffects).toEqual(['./dist/bundle.css', './dist/styled.js'])
    expect(await readFile(path.join(pandaUsageFixture, 'dist/sizeonly.js'), 'utf8')).not.toContain(
      'bundle.css',
    )
    expect(await readFile(path.join(pandaUsageFixture, 'dist/styled.js'), 'utf8')).toContain(
      'import "@fixtures/panda-usage-library/bundle.css";',
    )
  })

  test('chunk-css-library lists every chunk that still holds a CSS import', async () => {
    const pkg = JSON.parse(await readFile(path.join(chunkCssFixture, 'package.json'), 'utf8'))
    expect(pkg.sideEffects).toEqual([
      expect.stringMatching(/^\.\/dist\/global-[\w-]+\.js$/),
      expect.stringMatching(/^\.\/dist\/lazy-[\w-]+\.js$/),
      expect.stringMatching(/^\.\/dist\/table-[\w-]+\.js$/),
    ])
    const dist = path.join(chunkCssFixture, 'dist')
    const chunks = await readdir(dist)
    for (const prefix of ['table-', 'lazy-', 'global-']) {
      const chunk = chunks.find((file) => file.startsWith(prefix) && file.endsWith('.js'))
      if (!chunk) expect.unreachable(`expected a ${prefix}*.js chunk`)
      expect(await readFile(path.join(dist, chunk), 'utf8')).toContain(
        'import "dummy-side-effects/styles.css";',
      )
    }
  })

  test('building into an outDir outside the package leaves package.json untouched', async () => {
    const packageJsonPath = path.join(cssModulesFixture, 'package.json')
    const original = await readFile(packageJsonPath, 'utf8')
    const outDir = await tempDir()

    try {
      await build({
        config: path.join(cssModulesFixture, 'tsdown.config.ts'),
        cwd: cssModulesFixture,
        outDir,
        dts: false,
        exports: false,
        logLevel: 'silent',
        publint: false,
      })

      expect(await readFile(path.join(outDir, 'style.css'), 'utf8')).toMatch(/\{/)
      expect(await readFile(packageJsonPath, 'utf8')).toBe(original)
      expect(JSON.parse(original).sideEffects).toEqual(['./dist/index.js', './dist/style.css'])
    } finally {
      await writeFile(packageJsonPath, original, 'utf8')
    }
  })
})
