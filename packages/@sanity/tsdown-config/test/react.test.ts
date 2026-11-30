import {readFile} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import type {UserConfig} from 'tsdown'
import {describe, expect, test} from 'vitest'
import {defineConfig} from '../src/index.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const fixtureDir = path.resolve(__dirname, 'fixtures/react-19-library')

/** Always registered: keeps `package.json#sideEffects` from applying to the package's own sources. */
const SOURCE_SIDE_EFFECTS = 'sanity:source-side-effects'
/** Registered unless `sideEffects: false`: records the chunk facts the field is derived from. */
const SIDE_EFFECTS = 'sanity:side-effects'

function getPluginNames(config: UserConfig) {
  const {plugins} = config
  if (!Array.isArray(plugins)) return undefined
  return plugins.map((plugin) =>
    plugin && typeof plugin === 'object' && 'name' in plugin ? plugin.name : undefined,
  )
}

describe('reactCompiler option', () => {
  test('is disabled by default', async () => {
    expect(getPluginNames(await defineConfig())).toEqual([SOURCE_SIDE_EFFECTS, SIDE_EFFECTS])
    expect(getPluginNames(await defineConfig({reactCompiler: false}))).toEqual([
      SOURCE_SIDE_EFFECTS,
      SIDE_EFFECTS,
    ])
  })

  test('adds the oxc compiler plugin when enabled', async () => {
    expect(getPluginNames(await defineConfig({reactCompiler: true}))).toEqual([
      SOURCE_SIDE_EFFECTS,
      'vite:react-compiler',
      SIDE_EFFECTS,
    ])
    expect(getPluginNames(await defineConfig({reactCompiler: {target: '19'}}))).toEqual([
      SOURCE_SIDE_EFFECTS,
      'vite:react-compiler',
      SIDE_EFFECTS,
    ])
    expect(
      getPluginNames(await defineConfig({reactCompiler: {target: '19', transform: 'oxc'}})),
    ).toEqual([SOURCE_SIDE_EFFECTS, 'vite:react-compiler', SIDE_EFFECTS])
  })

  test('adds the babel plugin with `transform: "babel"`', async () => {
    expect(getPluginNames(await defineConfig({reactCompiler: {transform: 'babel'}}))).toEqual([
      SOURCE_SIDE_EFFECTS,
      '@rolldown/plugin-babel',
      SIDE_EFFECTS,
    ])
    expect(
      getPluginNames(await defineConfig({reactCompiler: {target: '19', transform: 'babel'}})),
    ).toEqual([SOURCE_SIDE_EFFECTS, '@rolldown/plugin-babel', SIDE_EFFECTS])
  })
})

describe('react-19-library', () => {
  test('applies the React Compiler to esm and cjs output', async () => {
    const [distIndexJs, distIndexCjs] = await Promise.all([
      readFile(path.join(fixtureDir, 'dist/index.js'), 'utf-8'),
      readFile(path.join(fixtureDir, 'dist/index.cjs'), 'utf-8'),
    ])

    // The React Compiler memoizes components with a memo cache provided by
    // `react/compiler-runtime` — the fixture sets `reactCompiler: {target: '19'}`, so this
    // exercises the default `oxc-transform-react` implementation end-to-end
    expect(distIndexJs).toContain('import { c } from "react/compiler-runtime"')
    expect(distIndexJs).toContain('$ = c(')
    expect(distIndexJs).toContain('react.memo_cache_sentinel')

    expect(distIndexCjs).toContain('require("react/compiler-runtime")')
    expect(distIndexCjs).toContain('react.memo_cache_sentinel')
  })

  test('replaces `define` globals at build time', async () => {
    const [distIndexJs, distIndexCjs] = await Promise.all([
      readFile(path.join(fixtureDir, 'dist/index.js'), 'utf-8'),
      readFile(path.join(fixtureDir, 'dist/index.cjs'), 'utf-8'),
    ])

    // The fixture sets `define: {'process.env.NODE_ENV': JSON.stringify('production')}`, so the
    // `process.env.NODE_ENV === 'development'` branch is evaluated and eliminated at build time
    for (const output of [distIndexJs, distIndexCjs]) {
      expect(output).not.toContain('process.env.NODE_ENV')
      expect(output).not.toContain('Foo')
    }
  })
})
