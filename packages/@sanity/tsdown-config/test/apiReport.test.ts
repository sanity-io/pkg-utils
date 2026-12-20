import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {describe, expect, test, vi} from 'vitest'

const checkTsdocCalls: {entryDtsFiles?: string[]}[] = []

vi.mock('../src/tsdoc/index.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/tsdoc/index.ts')>()
  return {
    ...actual,
    checkTsdoc: (options: Parameters<typeof actual.checkTsdoc>[0]) => {
      checkTsdocCalls.push(options)
      return actual.checkTsdoc(options)
    },
  }
})

async function createPackage(files: Record<string, string>): Promise<string> {
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'api-report-'))
  await fs.writeFile(path.join(cwd, 'tsconfig.json'), '{}')
  for (const [name, content] of Object.entries(files)) {
    await fs.writeFile(path.join(cwd, name), content)
  }
  return cwd
}

describe('API reports', () => {
  test('fail when no export resolves to a declaration', async () => {
    const {checkTsdoc} = await import('../src/tsdoc/checkTsdoc.ts')
    const cwd = await createPackage({'package.json': '{"name":"example"}'})
    try {
      await expect(checkTsdoc({cwd, apiReport: true, apiReportEntries: []})).rejects.toThrow(
        /no export resolved to a declaration/,
      )
      await expect(fs.stat(path.join(cwd, 'etc'))).rejects.toMatchObject({code: 'ENOENT'})
    } finally {
      await fs.rm(cwd, {recursive: true, force: true})
    }
  })

  test('fail when a keyed entry has no declaration file', async () => {
    const {checkTsdoc} = await import('../src/tsdoc/checkTsdoc.ts')
    const cwd = await createPackage({
      'package.json': '{"name":"example"}',
      'index.d.ts': '/** @public */\nexport declare const value: number',
    })
    try {
      await expect(
        checkTsdoc({
          cwd,
          apiReport: true,
          updateApiReport: true,
          apiReportEntries: [
            {exportPath: '.', dtsFile: path.join(cwd, 'index.d.ts')},
            {exportPath: './missing', dtsFile: path.join(cwd, 'missing.d.ts')},
          ],
        }),
      ).rejects.toThrow(/\.\/missing/)
    } finally {
      await fs.rm(cwd, {recursive: true, force: true})
    }
  })

  test('fail in a build when no package export resolves to a declaration', async () => {
    const {build} = await import('tsdown')
    const {defineConfig} = await import('../src/index.ts')
    const cwd = await createPackage({
      'package.json': JSON.stringify({name: 'example', type: 'module', main: './lib/index.js'}),
      'index.ts': '/** @public */\nexport const value = 1',
    })
    try {
      const config = await defineConfig({
        cwd,
        entry: {index: 'index.ts'},
        format: ['esm'],
        outDir: 'lib',
        exports: false,
        sideEffects: false,
        dts: true,
        tsdoc: {apiReport: true},
        updateApiReport: true,
      })
      await expect(
        build({...config, config: false, publint: false, logLevel: 'silent'}),
      ).rejects.toThrow(/no export resolved to a declaration/)
    } finally {
      await fs.rm(cwd, {recursive: true, force: true})
    }
  })

  test.each([{updateApiReport: false}, {updateApiReport: true}])(
    'fail in a build naming a package export whose declaration was not emitted ($updateApiReport)',
    {timeout: 120_000},
    async ({updateApiReport}) => {
      const {build} = await import('tsdown')
      const {defineConfig} = await import('../src/index.ts')
      const cwd = await createPackage({
        'package.json': JSON.stringify({
          name: 'example',
          type: 'module',
          exports: {
            '.': './lib/index.js',
            './missing': {types: './lib/missing.d.ts', import: './lib/missing.js'},
            './package.json': './package.json',
          },
        }),
        'index.ts': '/** @public */\nexport const value = 1',
      })
      try {
        const config = await defineConfig({
          cwd,
          entry: {index: 'index.ts'},
          format: ['esm'],
          outDir: 'lib',
          exports: false,
          sideEffects: false,
          dts: true,
          tsdoc: {apiReport: true},
          updateApiReport,
        })
        await expect(
          build({...config, config: false, publint: false, logLevel: 'silent'}),
        ).rejects.toThrow(/API report for \.\/missing: declaration file not found/)
        await expect(fs.stat(path.join(cwd, 'etc'))).rejects.toMatchObject({code: 'ENOENT'})
      } finally {
        await fs.rm(cwd, {recursive: true, force: true})
      }
    },
  )

  test(
    'are checked once per package after every format has built',
    {timeout: 120_000},
    async () => {
      const {build} = await import('tsdown')
      const {defineConfig} = await import('../src/index.ts')
      const cwd = await createPackage({
        'package.json': JSON.stringify({
          name: 'example',
          type: 'module',
          exports: {'.': {import: './lib/index.js', require: './lib/index.cjs'}},
        }),
        'index.ts': '/** @public */\nexport const value = 1',
      })
      checkTsdocCalls.length = 0
      try {
        const config = await defineConfig({
          cwd,
          entry: {index: 'index.ts'},
          format: ['esm', 'cjs'],
          outDir: 'lib',
          exports: false,
          sideEffects: false,
          dts: true,
          tsdoc: {apiReport: true},
          updateApiReport: true,
        })
        await build({...config, config: false, publint: false, logLevel: 'silent'})
        expect(checkTsdocCalls).toHaveLength(1)
        expect(
          checkTsdocCalls[0]!.entryDtsFiles?.map((file) => path.basename(file)).toSorted(),
        ).toEqual(['index.d.cts', 'index.d.ts'])
      } finally {
        await fs.rm(cwd, {recursive: true, force: true})
      }
    },
  )
})
