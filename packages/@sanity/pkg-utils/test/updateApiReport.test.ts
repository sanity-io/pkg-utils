import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {expect, test} from 'vitest'
import {build} from '../src/node/build.ts'

test(
  '--update-api-report fails when tsdoc.apiReport is not enabled',
  {timeout: 120_000},
  async () => {
    const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'update-api-report-'))
    try {
      await fs.mkdir(path.join(cwd, 'src'))
      await fs.writeFile(path.join(cwd, 'src/index.ts'), 'export const value = 1\n')
      await fs.writeFile(path.join(cwd, 'tsconfig.json'), '{}')
      await fs.writeFile(
        path.join(cwd, 'package.json'),
        JSON.stringify({
          name: 'example',
          version: '0.0.0',
          license: 'MIT',
          type: 'module',
          exports: {
            '.': {source: './src/index.ts', default: './dist/index.js'},
            './package.json': './package.json',
          },
          main: './dist/index.js',
          files: ['dist'],
        }),
      )
      await expect(build({cwd, updateApiReport: true, quiet: true})).rejects.toThrow(
        '--update-api-report requires tsdoc.apiReport to be enabled',
      )
    } finally {
      await fs.rm(cwd, {recursive: true, force: true})
    }
  },
)
