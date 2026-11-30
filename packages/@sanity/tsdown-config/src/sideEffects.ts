import {readdirSync, readFileSync, statSync, writeFileSync} from 'node:fs'
import path from 'node:path'
import {isDeepStrictEqual} from 'node:util'
import type {RolldownChunk} from 'tsdown'

/** Matches a trailing newline so rewritten `package.json` files keep one when they had one. */
const RE_TRAILING_NEWLINE = /\n$/
/** Matches the leading whitespace of the first indented JSON line. */
const RE_JSON_INDENT = /^([ \t]+)\S/m
/** Matches declaration outputs that never carry runtime CSS imports. */
const RE_DTS = /\.d\.[cm]?ts$/
/** Matches emitted CSS assets. */
const RE_CSS_ASSET = /\.css$/
/**
 * Matches vanilla-extract-style `.css.js` chunks (and `.css.cjs` / `.css.mjs`). Deliberately
 * excludes the `*-css.js` Node shims this config emits for conditional CSS exports — those are
 * no-ops, not stylesheet modules (see `cssShimFileName`).
 */
const RE_CSS_JS_CHUNK = /\.css\.[cm]?js$/
/** Matches JS outputs that may contain a CSS import. */
const RE_JS_OUTPUT = /\.[cm]?js$/
/**
 * Matches a side-effect CSS `import` in emitted ESM. Anchored after a statement boundary
 * (`^`, `;`, or newline) so JSDoc/examples that mention those imports (e.g. `` `import
 * "./style.css"` `` in this package's own CSS plugin chunk) are not treated as side-effectful,
 * while full minify (`import "pkg/style.css";export…`) still matches. Query strings are
 * accepted so a future injector cannot slip past the scan.
 */
const RE_CSS_IMPORT = /(?:^|[;\n])\s*import\s*["']([^"']+\.css(?:\?[^"']*)?)["']/gm
/**
 * Matches a literal `require("…css")` call in emitted CJS. Compress can fold the injected
 * `require(…);` onto the same line as the next statement (`require("…css"), exports.x = …`),
 * so `,` is also a boundary — but it still requires a string literal ending in `.css`, which
 * dynamic `require(${specifier})` helpers in library code do not produce.
 */
const RE_CSS_REQUIRE = /(?:^|[;,\n])\s*require\s*\(\s*["']([^"']+\.css(?:\?[^"']*)?)["']\s*\)/gm

/**
 * The `package.json#sideEffects` value derived from a build: `false` when nothing is
 * side-effectful, otherwise the list of package-relative paths that are, in code point order.
 */
export type PackageSideEffects = false | string[]

/** Why {@link collectSideEffects} listed a file. */
export type SideEffectReason =
  {kind: 'css-asset'} | {kind: 'css-js-chunk'} | {kind: 'css-import'; specifiers: string[]}

/**
 * Collects the side-effectful outputs of a build: CSS assets, vanilla-extract-style `.css.js`
 * chunks, and every JS file whose emitted code imports a stylesheet. Paths are package-relative
 * with a leading `./` (e.g. `./dist/style.css`), matching the hand-maintained allowlists in
 * sanity-io/sanity#16494.
 *
 * Prefers scanning `outDir` on disk so dual-format builds and pkg-utils' CSS-then-canonical
 * waterfall see every file that exists when `build:done` runs. Falls back to the hook's
 * `chunks` when `outDir` is missing or unreadable.
 *
 * When `reasons` is passed, it receives why each listed path was listed.
 */
export function collectSideEffects(options: {
  cwd: string
  outDir: string
  chunks?: readonly RolldownChunk[]
  reasons?: Map<string, SideEffectReason>
}): PackageSideEffects {
  const {cwd, reasons} = options
  const outDir = path.resolve(cwd, options.outDir)
  const files = listOutputFiles(outDir)
  const relativeFiles =
    files.length > 0
      ? files.map((filePath) => path.relative(cwd, filePath))
      : (options.chunks ?? []).map((chunk) =>
          path.relative(cwd, path.resolve(chunk.outDir, chunk.fileName)),
        )

  const sideEffects = new Set<string>()

  for (const relativePath of relativeFiles) {
    const normalized = normalizePackagePath(relativePath)
    const baseName = path.posix.basename(normalized)

    if (RE_DTS.test(baseName)) continue

    if (RE_CSS_ASSET.test(baseName) && !baseName.endsWith('.css.map')) {
      sideEffects.add(normalized)
      reasons?.set(normalized, {kind: 'css-asset'})
      continue
    }

    if (RE_CSS_JS_CHUNK.test(baseName)) {
      sideEffects.add(normalized)
      reasons?.set(normalized, {kind: 'css-js-chunk'})
      continue
    }

    if (!RE_JS_OUTPUT.test(baseName)) continue

    const absolutePath = path.resolve(cwd, relativePath)
    let code: string
    try {
      code = readFileSync(absolutePath, 'utf8')
    } catch {
      const chunk = options.chunks?.find(
        (entry) => path.resolve(entry.outDir, entry.fileName) === absolutePath,
      )
      if (!chunk || chunk.type !== 'chunk' || typeof chunk.code !== 'string') continue
      code = chunk.code
    }
    const specifiers = new Set<string>()
    for (const [, specifier] of [
      ...code.matchAll(RE_CSS_IMPORT),
      ...code.matchAll(RE_CSS_REQUIRE),
    ]) {
      if (specifier !== undefined) specifiers.add(specifier)
    }
    if (specifiers.size > 0) {
      sideEffects.add(normalized)
      reasons?.set(normalized, {kind: 'css-import', specifiers: [...specifiers]})
    }
  }

  if (sideEffects.size === 0) return false
  return [...sideEffects].toSorted(compareCodePoints)
}

/**
 * Code point order: the byte-wise `str::cmp` that oxfmt's `sort-package-json` applies to the
 * `package.json` arrays it sorts, so the generated list is already in the order a formatter
 * would pick. Unlike `localeCompare`, it does not depend on the ICU data or locale of the Node
 * build that ran the build — `_` sorts after upper-case and before lower-case letters, `-`
 * before `.`, everywhere.
 */
function compareCodePoints(a: string, b: string): number {
  if (a === b) return 0
  return a < b ? -1 : 1
}

/**
 * The `package.json` keys oxfmt's `sortPackageJson` (the `sort-package-json` crate) places
 * before `sideEffects`, in its order. Every other known key and every unknown key follows it,
 * so a new `sideEffects` key belongs right after the last of these the file already has.
 */
const KEYS_BEFORE_SIDE_EFFECTS = new Set([
  '$schema',
  'name',
  'displayName',
  'version',
  'stableVersion',
  'gitHead',
  'private',
  'description',
  'categories',
  'keywords',
  'homepage',
  'bugs',
  'license',
  'author',
  'maintainers',
  'contributors',
  'repository',
  'funding',
  'donate',
  'sponsor',
  'qna',
  'publisher',
  'man',
  'style',
  'example',
  'examplestyle',
  'assets',
  'bin',
  'source',
  'directories',
  'workspaces',
  'binary',
  'files',
  'os',
  'cpu',
  'libc',
  'type',
])

/**
 * `pkg` with `sideEffects` set, keeping its place when it exists and otherwise inserting it
 * where `sortPackageJson` would move it to, so formatting after the build changes nothing.
 */
function withSideEffects(
  pkg: Record<string, unknown>,
  sideEffects: PackageSideEffects,
): Record<string, unknown> {
  if ('sideEffects' in pkg) return {...pkg, sideEffects}
  const keys = Object.keys(pkg)
  let insertAt = 0
  for (const [index, key] of keys.entries()) {
    if (KEYS_BEFORE_SIDE_EFFECTS.has(key)) insertAt = index + 1
  }
  const result: Record<string, unknown> = {}
  for (const [index, key] of keys.entries()) {
    if (index === insertAt) result['sideEffects'] = sideEffects
    result[key] = pkg[key]
  }
  if (insertAt === keys.length) result['sideEffects'] = sideEffects
  return result
}

/**
 * Writes `package.json#sideEffects` to the computed value when it differs. Preserves the
 * file's indentation, newline style, and trailing newline — the same care tsdown's exports
 * writer takes — and adds a missing key where oxfmt's `sortPackageJson` would put it, so the
 * rewrite does not churn formatting and a formatter run after the build is a no-op.
 *
 * Returns whether the file changed.
 */
export function writePackageSideEffects(options: {
  packageJsonPath: string
  sideEffects: PackageSideEffects
}): boolean {
  const {packageJsonPath, sideEffects} = options
  let originalText: string
  try {
    originalText = readFileSync(packageJsonPath, 'utf8')
  } catch {
    return false
  }

  const original: Record<string, unknown> = JSON.parse(originalText)
  if (isDeepStrictEqual(original['sideEffects'], sideEffects)) return false

  const pkg = withSideEffects(original, sideEffects)

  const indent = RE_JSON_INDENT.exec(originalText)?.[1] ?? 2
  const eol = originalText.includes('\r\n') ? '\r\n' : '\n'
  const hasTrailingNewline = RE_TRAILING_NEWLINE.test(originalText)
  let jsonString = JSON.stringify(pkg, null, indent)
  if (eol !== '\n') jsonString = jsonString.replaceAll('\n', eol)
  if (hasTrailingNewline) jsonString += eol

  if (originalText === jsonString) return false
  writeFileSync(packageJsonPath, jsonString, 'utf8')
  return true
}

/** Recursively lists files under `dir`, ignoring missing directories. */
function listOutputFiles(dir: string): string[] {
  let entries: string[]
  try {
    entries = readdirSync(dir)
  } catch {
    return []
  }
  const files: string[] = []
  for (const entry of entries) {
    const fullPath = path.join(dir, entry)
    let stat
    try {
      stat = statSync(fullPath)
    } catch {
      continue
    }
    if (stat.isDirectory()) {
      files.push(...listOutputFiles(fullPath))
      continue
    }
    if (stat.isFile()) files.push(fullPath)
  }
  return files
}

/** Package-relative path with POSIX separators and a leading `./`. */
function normalizePackagePath(relativePath: string): string {
  const posix = relativePath.replaceAll('\\', '/')
  if (posix.startsWith('./')) return posix
  if (posix.startsWith('../')) return posix
  return `./${posix}`
}
