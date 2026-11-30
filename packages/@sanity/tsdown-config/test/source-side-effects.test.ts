import {mkdtemp, readdir, readFile, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {build, mergeConfig} from 'tsdown'
import {afterEach, describe, expect, test} from 'vitest'
import {defineConfig} from '../src/index.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const fixtureDir = path.resolve(__dirname, 'fixtures/source-side-effect-library')
const packageJsonPath = path.join(fixtureDir, 'package.json')

/** The statement `src/register.ts` exists for, as the compressed output spells it. */
const REGISTER_SIDE_EFFECT = 'globalThis.__sourceSideEffectRegistered = !0'

const tempDirs: string[] = []

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, {recursive: true, force: true})))
})

async function readOutput(outDir: string): Promise<Record<string, string>> {
  const files = (await readdir(outDir, {recursive: true, withFileTypes: true}))
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(outDir, path.join(entry.parentPath, entry.name)))
    .toSorted()
  const output: Record<string, string> = {}
  for (const file of files) {
    output[file] = await readFile(path.join(outDir, file), 'utf8')
  }
  return output
}

async function readSideEffectsField(): Promise<unknown> {
  return JSON.parse(await readFile(packageJsonPath, 'utf8')).sideEffects
}

/** Builds the fixture with its own `tsdown.config.ts`, like `pnpm build` in its directory. */
async function buildFixture(): Promise<Record<string, string>> {
  await build({
    config: path.join(fixtureDir, 'tsdown.config.ts'),
    cwd: fixtureDir,
    logLevel: 'silent',
    publint: false,
  })
  return readOutput(path.join(fixtureDir, 'dist'))
}

describe('source-side-effect-library', () => {
  test('builds the same output before and after it wrote `sideEffects`', async () => {
    const original = await readFile(packageJsonPath, 'utf8')
    const {sideEffects: _generated, ...withoutField} = JSON.parse(original)

    try {
      // The first build of a package that has never been built: no `sideEffects` field yet
      await writeFile(packageJsonPath, `${JSON.stringify(withoutField, null, 2)}\n`, 'utf8')
      const first = await buildFixture()
      expect(await readSideEffectsField()).toBe(false)

      // The side-effect-only `src/register.ts` module is bundled for what it does…
      const sharedChunks = Object.entries(first).filter(([file]) =>
        /^answer-[\w-]+\.js$/.test(file),
      )
      expect(sharedChunks).toHaveLength(1)
      expect(sharedChunks[0]![1]).toContain(REGISTER_SIDE_EFFECT)

      // …and the second build, which now sees `sideEffects: false` in package.json, must not
      // apply it to the package's own sources and drop that module: rolldown reads the field
      // for every module in the package, not just for dependencies
      const second = await buildFixture()
      expect(second).toEqual(first)
      expect(await readSideEffectsField()).toBe(false)
    } finally {
      await writeFile(packageJsonPath, original, 'utf8')
    }
  })

  test('an explicit `treeshake.moduleSideEffects` still decides for the sources', async () => {
    const outDir = await mkdtemp(path.join(tmpdir(), 'tsdown-config-source-side-effects-'))
    tempDirs.push(outDir)

    await build({
      ...mergeConfig(
        await defineConfig({
          cwd: fixtureDir,
          tsconfig: 'tsconfig.dist.json',
          entry: {index: './src/index.ts', extra: './src/extra.ts'},
          dts: false,
          exports: false,
        }),
        {treeshake: {moduleSideEffects: false}},
      ),
      config: false,
      outDir,
      logLevel: 'silent',
      publint: false,
    })

    const output = Object.values(await readOutput(outDir)).join('\n')
    expect(output).toContain('answer')
    expect(output).not.toContain(REGISTER_SIDE_EFFECT)
  })
})
