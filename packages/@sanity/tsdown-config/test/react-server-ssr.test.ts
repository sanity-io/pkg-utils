import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {build} from 'tsdown'
import {afterEach, describe, expect, test} from 'vitest'
import {defineConfig, type ReactCompilerOptions} from '../src/index.ts'

const COUNTER = `
import {useEffect, useMemo, useRef, useState} from 'react'

export function Counter({name}: {name: string}) {
  const [count, setCount] = useState(0)
  const ref = useRef<HTMLButtonElement>(null)
  const label = useMemo(() => name.toUpperCase(), [name])
  useEffect(() => ref.current?.focus(), [])
  return (
    <button ref={ref} onClick={() => setCount((prev) => prev + 1)}>
      {label}: {count}
    </button>
  )
}
`

const tempDirs: string[] = []

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, {recursive: true, force: true})))
})

/** Builds `src/*` files as a package, and returns a reader for its output. */
async function buildPackage(
  sources: Record<string, string>,
  reactCompiler: ReactCompilerOptions,
  format: 'esm' | 'cjs' = 'esm',
): Promise<(fileName: string) => Promise<string>> {
  const cwd = await mkdtemp(path.join(tmpdir(), 'react-server-ssr-'))
  tempDirs.push(cwd)
  await mkdir(path.join(cwd, 'src'))
  await writeFile(
    path.join(cwd, 'package.json'),
    JSON.stringify({name: 'pkg', type: 'module', peerDependencies: {react: '*'}}),
  )
  for (const [fileName, code] of Object.entries(sources)) {
    await writeFile(path.join(cwd, 'src', fileName), code)
  }
  const entry = Object.keys(sources)
    .filter((fileName) => /^(index|client)\./.test(fileName))
    .map((fileName) => `./src/${fileName}`)
  const configs = [
    await defineConfig({
      cwd,
      entry,
      format,
      tsconfig: false,
      dts: false,
      exports: false,
      reactCompiler,
    }),
  ].flat()
  await Promise.all(
    configs.map((config) => build({...config, config: false, logLevel: 'silent', publint: false})),
  )
  return (fileName) => readFile(path.join(cwd, 'dist', fileName), 'utf8')
}

describe('reactCompiler.experimentalSsrTransform option', () => {
  test('compiles only the react-server build with the SSR output', async () => {
    const read = await buildPackage(
      {'index.tsx': COUNTER},
      {target: '19', reactServer: true, experimentalSsrTransform: true},
    )

    const server = await read('index.react-server.js')
    expect(server).toContain('react/jsx-runtime')
    expect(server).toContain('toUpperCase()')
    expect(server).not.toContain('react/compiler-runtime')
    expect(server).not.toMatch(/useState|useEffect|useMemo|useRef|onClick/)

    const client = await read('index.js')
    expect(client).toContain('react/compiler-runtime')
    expect(client).toContain('useState(0)')
    expect(client).toContain('useEffect(')
    expect(client).toContain('onClick')
  })

  test('supports cjs output', async () => {
    const read = await buildPackage(
      {'index.tsx': COUNTER},
      {target: '19', reactServer: true, experimentalSsrTransform: true},
      'cjs',
    )
    expect(await read('index.react-server.cjs')).not.toMatch(/compiler-runtime|useState/)
    expect(await read('index.cjs')).toContain('react/compiler-runtime')
  })

  test('leaves the react-server build uncompiled by default', async () => {
    const read = await buildPackage({'index.tsx': COUNTER}, {target: '19', reactServer: true})

    const server = await read('index.react-server.js')
    expect(server).not.toContain('react/compiler-runtime')
    expect(server).toContain('useState(0)')
    expect(server).toContain('useMemo(')
    expect(server).toContain('onClick')
  })

  test("leaves 'use client' modules uncompiled", async () => {
    const read = await buildPackage(
      {
        'index.tsx': COUNTER,
        'client.tsx': `// comment\n'use client'\n${COUNTER}`,
      },
      {target: '19', reactServer: true, experimentalSsrTransform: true},
    )

    expect(await read('index.react-server.js')).not.toContain('useState')
    const client = await read('client.react-server.js')
    expect(client).toMatch(/^"use client"/)
    expect(client).toContain('useState(0)')
    expect(client).toContain('onClick')
  })

  test.each([
    ['a static import', `export * from './Counter.tsx'`],
    ['a dynamic import', `export const load = () => import('./Counter.tsx')`],
  ])("fails when a 'use client' entry reaches a changed module through %s", async (_, code) => {
    await expect(
      buildPackage(
        {
          'index.ts': `export * from './Counter.tsx'`,
          'client.ts': `'use client'\n${code}`,
          'Counter.tsx': COUNTER,
        },
        {target: '19', reactServer: true, experimentalSsrTransform: true},
      ),
    ).rejects.toThrow(/'use client' entry[\s\S]+ {2}- src\/Counter\.tsx/)
  })

  test("allows a 'use client' entry to share modules that the transform doesn't change", async () => {
    const read = await buildPackage(
      {
        'index.tsx': `export * from './shared.ts'\n${COUNTER}`,
        'client.tsx': `'use client'\nexport * from './shared.ts'\n${COUNTER}`,
        'shared.ts': `export const DEFAULT_NAME: string = globalThis.name`,
      },
      {target: '19', reactServer: true, experimentalSsrTransform: true},
    )
    expect(await read('client.react-server.js')).toContain('useState(0)')
  })

  test('requires `reactServer`', async () => {
    await expect(defineConfig({reactCompiler: {experimentalSsrTransform: true}})).rejects.toThrow(
      'needs `reactCompiler: {reactServer: true}`',
    )
  })

  test('rejects `transform: "babel"`', async () => {
    await expect(
      defineConfig({
        // @ts-expect-error -- the option only exists for the oxc transform
        reactCompiler: {transform: 'babel', reactServer: true, experimentalSsrTransform: true},
      }),
    ).rejects.toThrow('not supported with `transform: "babel"`')
  })
})
