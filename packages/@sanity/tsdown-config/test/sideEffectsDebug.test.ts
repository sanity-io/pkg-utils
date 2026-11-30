import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {x} from 'tinyexec'
import {describe, expect, test} from 'vitest'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const fixturesDir = path.resolve(__dirname, 'fixtures')

async function buildFixture(
  env: Record<string, string>,
  fixture = 'shared-chunk-css-library',
): Promise<string> {
  const {stdout, stderr} = await x('pnpm', ['exec', 'tsdown', '--logLevel', 'warn'], {
    throwOnError: true,
    nodeOptions: {
      cwd: path.join(fixturesDir, fixture),
      env: {...process.env, DEBUG_HIDE_DATE: 'true', ...env},
    },
  })
  return `${stdout}${stderr}`
}

describe('DEBUG=sanity:side-effects', () => {
  test('explains each sideEffects entry, tracing it to its source module', async () => {
    const output = await buildFixture({DEBUG: 'sanity:side-effects'})

    expect(output).toContain('sideEffects of @fixtures/shared-chunk-css-library: 4 files')
    expect(output).toMatch(
      /\.\/dist\/b\.js\n {4}reason: imports "@fixtures\/shared-chunk-css-library\/style\.css", injected by sanity-css-node-compat: the entry chunk reaches a module with styles through b\.js -> perspective-[\w-]+\.js\n {6}src\/b\.ts -> src\/perspective\.ts -> src\/table\.ts -> src\/table\.css\n/,
    )
    expect(output).not.toContain('!~{')
    expect(output).toMatch(
      /\.\/dist\/perspective-[\w-]+\.js {2}\[HASHED CHUNK: shared chunk, not an entry\]\n {4}reason: imports "dummy-side-effects\/styles\.css", kept from the source\n {6}src\/a\.ts -> src\/perspective\.ts -> src\/table\.ts -> dummy-side-effects\/styles\.css\n/,
    )
    expect(output).toContain(
      [
        '  ./dist/a.js',
        '    reason: imports "@fixtures/shared-chunk-css-library/style.css", injected by sanity-css-node-compat: the entry chunk reaches a module with styles',
        '      src/a.ts -> src/button.ts -> src/button.css',
        '  ./dist/b.js',
      ].join('\n'),
    )
    expect(output).toContain('  ./dist/style.css\n    reason: a CSS asset')
  })

  test('traces a chain through the entries that still import the module', async () => {
    const output = await buildFixture({DEBUG: 'sanity:side-effects'}, 'dropped-import-css-library')

    expect(output).toContain('sideEffects of @fixtures/dropped-import-css-library: 1 file')
    expect(output).toMatch(
      /\.\/dist\/x-[\w-]+\.js {2}\[HASHED CHUNK: shared chunk, not an entry\]\n {4}reason: imports "dummy-side-effects\/styles\.css", kept from the source\n {6}src\/[bc]\.ts -> src\/x\.ts -> dummy-side-effects\/styles\.css\n/,
    )
    expect(output).not.toContain('src/a.ts')
  })

  test('prints nothing when the namespace is not enabled', async () => {
    const output = await buildFixture({DEBUG: ''})
    expect(output).not.toContain('sanity:side-effects')
    expect(output).not.toContain('reason:')
  })
})
