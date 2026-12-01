import {mkdtemp, readdir, readFile, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {x} from 'tinyexec'
import {build} from 'tsdown'
import {afterEach, describe, expect, test} from 'vitest'
import {defineConfig} from '../src/index.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const fixtureDir = path.resolve(__dirname, 'fixtures/hoisted-css-library')
const distDir = path.join(fixtureDir, 'dist')

const tempDirs: string[] = []

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, {recursive: true, force: true})))
})

function read(file: string): Promise<string> {
  return readFile(path.join(distDir, file), 'utf8')
}

/** The emitted file for a chunk name, e.g. `shared` -> `shared-VrtU2L3T.js`. */
async function hashed(name: string): Promise<string> {
  const file = (await readdir(distDir)).find((entry) =>
    new RegExp(`^${name}-[\\w-]+\\.js$`).test(entry),
  )
  if (!file) throw new Error(`expected a ${name} chunk`)
  return file
}

function pluginNames(config: {plugins?: unknown}): string[] {
  const {plugins} = config
  if (!Array.isArray(plugins)) return []
  return plugins.flatMap((plugin) =>
    plugin && typeof plugin === 'object' && 'name' in plugin && typeof plugin.name === 'string'
      ? [plugin.name]
      : [],
  )
}

describe('experimental.hoistCssImportsToEntry', () => {
  test('adds the plugin only when enabled', async () => {
    expect(pluginNames(await defineConfig())).not.toContain('sanity-css-hoist')
    expect(pluginNames(await defineConfig({experimental: {}}))).not.toContain('sanity-css-hoist')
    expect(
      pluginNames(await defineConfig({experimental: {hoistCssImportsToEntry: false}})),
    ).not.toContain('sanity-css-hoist')
    expect(
      pluginNames(await defineConfig({experimental: {hoistCssImportsToEntry: true}})),
    ).toContain('sanity-css-hoist')
  })

  test('moves the CSS import of a shared chunk into the entries that reach it', async () => {
    const [a, b, shared] = await Promise.all([read('a.js'), read('b.js'), hashed('shared')])

    // `a` keeps the `style.css` import `css` injects first, then the hoisted one runs where
    // the shared chunk's import used to run
    expect(a).toMatch(
      /^import "@fixtures\/hoisted-css-library\/style\.css";\nimport "dummy-side-effects\/styles\.css";\nimport \{ t as shared \} from "\.\/shared-[\w-]+\.js";\n/,
    )
    expect(b).toMatch(
      /^import "dummy-side-effects\/styles\.css";\nimport \{ t as shared \} from "\.\/shared-[\w-]+\.js";\n/,
    )
    expect(await read(shared)).not.toContain('.css')
  })

  test('does not give an entry that only imports the module for its types the CSS', async () => {
    // `c.ts` has a type-only import of the module with the CSS: the import is erased from the
    // output, so the emitted chunk graph has no edge from `c` to the shared chunk
    expect(await read('c.js')).not.toContain('.css')
    expect(await read('c.js')).not.toContain('shared')
  })

  test('moves the CSS a lazy chunk loads into the entry that imports it dynamically', async () => {
    const [d, lazy] = await Promise.all([read('d.js'), hashed('lazy')])

    expect(d).toMatch(
      /^import "dummy-side-effects\/styles\.css";\nimport "dummy-side-effects\/side-effect-lazy\.css";\n/,
    )
    expect(await read(lazy)).not.toContain('.css')
    // `a` already carries the shared CSS, the only CSS its lazy chunk loads
    expect(await read(await hashed('dominated'))).not.toContain('.css')
  })

  test('loads the CSS of an entry that a lazy chunk imports up front too, before its own', async () => {
    const [e, b, late] = await Promise.all([read('e.js'), read('b.js'), hashed('late')])

    // `late` runs the `b` entry, whose CSS comes from the shared chunk, then its own CSS
    expect(e).toMatch(
      /^import "dummy-side-effects\/styles\.css";\nimport "dummy-side-effects\/side-effect-late\.css";\n/,
    )
    expect(b).toMatch(/^import "dummy-side-effects\/styles\.css";\n/)
    expect(await read(late)).toMatch(/^import \{ b \} from "\.\/b\.js";\n/)
    expect(await read(late)).not.toContain('.css')
  })

  test('lists only the entries in `sideEffects`, and no longer the shared or lazy chunks', async () => {
    const {sideEffects} = JSON.parse(await readFile(path.join(fixtureDir, 'package.json'), 'utf8'))

    expect(sideEffects).toEqual([
      './dist/a.js',
      './dist/b.js',
      './dist/d.js',
      './dist/e.js',
      './dist/style.css',
    ])
  })

  test('is off by default: the shared chunk keeps the import, and is listed in `sideEffects`', async () => {
    const outDir = await mkdtemp(path.join(tmpdir(), 'tsdown-config-css-hoist-'))
    tempDirs.push(outDir)
    const base = await defineConfig({
      tsconfig: 'tsconfig.dist.json',
      entry: {a: 'src/a.ts', b: 'src/b.ts'},
      format: ['esm'],
      platform: 'neutral',
      css: {},
      sideEffects: false,
    })
    await build({
      ...base,
      config: false,
      cwd: fixtureDir,
      outDir,
      dts: false,
      exports: false,
      logLevel: 'silent',
      publint: false,
    })

    const shared = (await readdir(outDir)).find((file) => file.startsWith('shared-'))
    expect(shared).toBeDefined()
    expect(await readFile(path.join(outDir, shared!), 'utf8')).toContain(
      'import "dummy-side-effects/styles.css"',
    )
    expect(await readFile(path.join(outDir, 'a.js'), 'utf8')).not.toContain(
      'dummy-side-effects/styles.css',
    )
  })

  test('DEBUG=sanity:side-effects says where each import was hoisted from', async () => {
    const {stdout, stderr} = await x('pnpm', ['exec', 'tsdown', '--logLevel', 'warn'], {
      throwOnError: true,
      nodeOptions: {
        cwd: fixtureDir,
        env: {...process.env, DEBUG: 'sanity:side-effects', DEBUG_HIDE_DATE: 'true'},
      },
    })
    const output = `${stdout}${stderr}`

    expect(output).toContain('sideEffects of @fixtures/hoisted-css-library: 5 files')
    expect(output).toMatch(
      /\.\/dist\/b\.js\n {4}reason: imports "dummy-side-effects\/styles\.css", hoisted by sanity-css-hoist from shared-[\w-]+\.js, which no longer carries it\n/,
    )
    expect(output).toMatch(
      /\.\/dist\/d\.js\n {4}reason: imports "dummy-side-effects\/styles\.css", hoisted by sanity-css-hoist from (shared-[\w-]+\.js), which this entry loads with import\(\), so the stylesheet loads up front; \1 no longer carries it\n {4}reason: imports "dummy-side-effects\/side-effect-lazy\.css", hoisted by sanity-css-hoist from (lazy-[\w-]+\.js), which this entry loads with import\(\), so the stylesheet loads up front; \2 no longer carries it\n/,
    )
    expect(output).toMatch(
      /\.\/dist\/e\.js\n {4}reason: imports "dummy-side-effects\/styles\.css", hoisted by sanity-css-hoist from shared-[\w-]+\.js, which this entry loads with import\(\), so the stylesheet loads up front; [^\n]+\n {4}reason: imports "dummy-side-effects\/side-effect-late\.css", hoisted by sanity-css-hoist from late-[\w-]+\.js, which this entry loads with import\(\)/,
    )
    expect(output).not.toMatch(/\.\/dist\/(?:shared|lazy|late)-/)
  })

  test('DEBUG=sanity:side-effects says why a hashed chunk keeps its CSS import', async () => {
    const {stdout, stderr} = await x('pnpm', ['exec', 'tsdown', '--logLevel', 'warn'], {
      throwOnError: true,
      nodeOptions: {
        cwd: path.resolve(__dirname, 'fixtures/hoist-kept-css-library'),
        env: {...process.env, DEBUG: 'sanity:side-effects', DEBUG_HIDE_DATE: 'true'},
      },
    })
    const output = `${stdout}${stderr}`

    expect(output).toContain('sideEffects of @fixtures/hoist-kept-css-library: 3 files')
    expect(output).toMatch(
      /\.\/dist\/b\.js\n {4}reason: imports "dummy-side-effects\/styles\.css", hoisted by sanity-css-hoist from (shared-[\w-]+\.js), which this entry loads with import\(\), so the stylesheet loads up front; \1 still carries it, since moving it out would change the order stylesheets run in\n/,
    )
    expect(output).toMatch(
      /\.\/dist\/shared-[\w-]+\.js {2}\[HASHED CHUNK: shared chunk, not an entry\]\n {4}reason: still holds a CSS import, so a bundler that treats this chunk as side-effect-free could drop it even though the chunk is imported for its exports\n {4}reason: imports "dummy-side-effects\/styles\.css", kept from the source: sanity-css-hoist leaves it in place, since moving it would change the order the stylesheets of a\.js run in\n {6}src\/a\.ts -> src\/shared\.ts -> dummy-side-effects\/styles\.css\n/,
    )
  })
})
