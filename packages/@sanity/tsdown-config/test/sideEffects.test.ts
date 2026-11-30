import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {x} from 'tinyexec'
import {build} from 'tsdown'
import {afterEach, describe, expect, test} from 'vitest'
import {collectSideEffects, writePackageSideEffects} from '../src/sideEffects.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const cssModulesFixture = path.resolve(__dirname, 'fixtures/css-modules-library')
const react19Fixture = path.resolve(__dirname, 'fixtures/react-19-library')
const pandaFixture = path.resolve(__dirname, 'fixtures/panda-library')

const require = createRequire(import.meta.url)
const oxfmtBin = path.join(path.dirname(require.resolve('oxfmt/package.json')), 'bin/oxfmt')

/**
 * Output names whose relative order differs between `localeCompare` (ICU collation) and code
 * point order: upper case, `_`, `-`, `.` and digits all sort differently under the two.
 */
const UNRULY_NAMES = [
  'structure.js',
  'presentation.js',
  'cli.js',
  'bundle.css',
  '_unstable-embedded.js',
  '_dangerously_use_private_internals_that_do_not_follow_semver/2.js',
  '_dangerously_use_private_internals_that_do_not_follow_semver.js',
  'Zeta.js',
  'alpha.js',
  'a-b.js',
  'a.b.js',
  'a_b.js',
  'a10.js',
  'a2.js',
]

/** Emits every {@link UNRULY_NAMES} file under `cwd/dist`, each one side-effectful. */
async function writeUnrulyDist(cwd: string): Promise<void> {
  const dist = path.join(cwd, 'dist')
  await mkdir(path.join(dist, '_dangerously_use_private_internals_that_do_not_follow_semver'), {
    recursive: true,
  })
  await Promise.all(
    UNRULY_NAMES.map((name) =>
      writeFile(
        path.join(dist, name),
        name.endsWith('.css') ? '.x{}' : 'import "./bundle.css";\n',
        'utf8',
      ),
    ),
  )
}

/** Whether `dir/package.json` already is what oxfmt's defaults (`sortPackageJson` on) print. */
async function isOxfmtClean(dir: string): Promise<boolean> {
  await writeFile(path.join(dir, '.oxfmtrc.json'), '{}\n', 'utf8')
  const {exitCode} = await x(process.execPath, [oxfmtBin, '--check', 'package.json'], {
    nodeOptions: {cwd: dir},
  })
  return exitCode === 0
}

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

  test('orders entries by code point, the order oxfmt sorts package.json arrays in', async () => {
    const cwd = await tempDir()
    await writeUnrulyDist(cwd)

    const sideEffects = collectSideEffects({cwd, outDir: 'dist'})
    expect(sideEffects).toEqual([
      './dist/Zeta.js',
      './dist/_dangerously_use_private_internals_that_do_not_follow_semver.js',
      './dist/_dangerously_use_private_internals_that_do_not_follow_semver/2.js',
      './dist/_unstable-embedded.js',
      './dist/a-b.js',
      './dist/a.b.js',
      './dist/a10.js',
      './dist/a2.js',
      './dist/a_b.js',
      './dist/alpha.js',
      './dist/bundle.css',
      './dist/cli.js',
      './dist/presentation.js',
      './dist/structure.js',
    ])
    // The same order `Array#toSorted` with no comparator picks, and not ICU collation
    const list = sideEffects as string[]
    expect(list).toEqual(list.toSorted())
    expect(list).not.toEqual(list.toSorted((a, b) => a.localeCompare(b, 'en')))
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

  test('inserts a missing sideEffects where oxfmt sorts the key to', async () => {
    const cwd = await tempDir()
    const packageJsonPath = path.join(cwd, 'package.json')
    await writeFile(
      packageJsonPath,
      `${JSON.stringify(
        {
          name: 'example',
          version: '1.0.0',
          license: 'MIT',
          files: ['dist'],
          type: 'module',
          main: './dist/index.js',
          exports: {'.': './dist/index.js'},
          scripts: {build: 'tsdown'},
          devDependencies: {tsdown: '*'},
          custom: true,
        },
        null,
        2,
      )}\n`,
      'utf8',
    )
    expect(await isOxfmtClean(cwd)).toBe(true)

    expect(writePackageSideEffects({packageJsonPath, sideEffects: false})).toBe(true)

    expect(Object.keys(JSON.parse(await readFile(packageJsonPath, 'utf8')))).toEqual([
      'name',
      'version',
      'license',
      'files',
      'type',
      'sideEffects',
      'main',
      'exports',
      'scripts',
      'devDependencies',
      'custom',
    ])
    expect(await isOxfmtClean(cwd)).toBe(true)
  })

  test('writes a list oxfmt leaves alone', async () => {
    const cwd = await tempDir()
    const packageJsonPath = path.join(cwd, 'package.json')
    await writeFile(
      packageJsonPath,
      `${JSON.stringify({name: 'example', type: 'module', sideEffects: true, main: './dist/index.js'}, null, 2)}\n`,
      'utf8',
    )
    expect(await isOxfmtClean(cwd)).toBe(true)

    await writeUnrulyDist(cwd)
    const sideEffects = collectSideEffects({cwd, outDir: 'dist'})
    expect(writePackageSideEffects({packageJsonPath, sideEffects})).toBe(true)

    expect(JSON.parse(await readFile(packageJsonPath, 'utf8')).sideEffects).toEqual(sideEffects)
    expect(await isOxfmtClean(cwd)).toBe(true)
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
