import {readdirSync, readFileSync, statSync, writeFileSync} from 'node:fs'
import path from 'node:path'
import {isDeepStrictEqual} from 'node:util'
import type {Rolldown, RolldownChunk, TsdownPlugin} from 'tsdown'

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
 * while full minify (`import "pkg/style.css";export…`) still matches. Query strings and hashes
 * are accepted so a future injector cannot slip past the scan.
 */
const RE_CSS_IMPORT = /(?:^|[;\n])\s*import\s*["']([^"']+\.css(?:[?#][^"']*)?)["']/gm
/**
 * Matches a literal `require("…css")` call in emitted CJS. Compress can fold the injected
 * `require(…);` onto the same line as the next statement (`require("…css"), exports.x = …`),
 * so `,` is also a boundary — but it still requires a string literal ending in `.css`, which
 * dynamic `require(${specifier})` helpers in library code do not produce.
 */
const RE_CSS_REQUIRE = /(?:^|[;,\n])\s*require\s*\(\s*["']([^"']+\.css(?:[?#][^"']*)?)["']\s*\)/gm
/**
 * Matches a binding-less import of a relative JS file in emitted ESM (`import "./chunk.js"`),
 * which Rolldown emits when a chunk needs another one for its side effects only.
 */
const RE_BARE_JS_IMPORT = /(?:^|[;\n])\s*import\s*["'](\.\.?\/[^"']+\.[cm]?js)["']/gm
/**
 * The CJS counterpart of {@link RE_BARE_JS_IMPORT}: a `require("./chunk.cjs")` statement.
 * The trailing separator is a lookahead, so `require("./a.cjs");require("./b.cjs");` records
 * both: consuming the semicolon would hide the next call's leading boundary.
 */
const RE_BARE_JS_REQUIRE =
  /(?:^|[;,\n])\s*require\s*\(\s*["'](\.\.?\/[^"']+\.[cm]?js)["']\s*\)(?=\s*[;,\n])/gm

/** Matches CSS module ids, with or without a query or hash. */
const RE_CSS_ID = /\.css(?:[?#]|$)/

/** What {@link collectSideEffects} needs to know about an emitted chunk beyond its code. */
export interface ChunkSideEffectFacts {
  isEntry: boolean
  /**
   * The modules of the chunk that import a stylesheet no chunk bundles while rendering no
   * exports: a module imported only for its side effects, whose CSS doesn't come along with
   * code a consumer uses.
   */
  sideEffectOnlyCssModules: string[]
}

/**
 * Keyed by absolute output path. Module-level so a host running several builds into one
 * `outDir` in one process (the `@sanity/pkg-utils` waterfall) knows the files an earlier build
 * emitted.
 */
const chunkFacts = new Map<string, ChunkSideEffectFacts>()

/** The facts {@link sideEffectsChunksPlugin} recorded, for {@link collectSideEffects}. */
export function recordedChunkFacts(): ReadonlyMap<string, ChunkSideEffectFacts> {
  return chunkFacts
}

/** Records the {@link ChunkSideEffectFacts} of every chunk a build emits. */
export function sideEffectsChunksPlugin(): TsdownPlugin {
  return {
    name: 'sanity:side-effects',
    generateBundle: {
      order: 'post',
      handler(outputOptions, bundle) {
        // `build:done` ignores watch rebuilds, and hashed names change on every one of them.
        // Recording here would keep a fact for every name that ever existed in the process.
        if (this.meta.watchMode) return
        const chunks = Object.values(bundle).filter(
          (output): output is Rolldown.OutputChunk =>
            output.type === 'chunk' && !output.name.endsWith('.d') && !RE_DTS.test(output.fileName),
        )
        const bundled = new Set(chunks.flatMap((chunk) => chunk.moduleIds))
        for (const chunk of chunks) {
          const sideEffectOnlyCssModules = chunk.moduleIds.filter((id) => {
            const importsCss = this.getModuleInfo(id)?.importedIds.some(
              (imported) => RE_CSS_ID.test(imported) && !bundled.has(imported),
            )
            return importsCss && !chunk.modules[id]?.renderedExports.length
          })
          chunkFacts.set(path.resolve(outputOptions.dir ?? '', chunk.fileName), {
            isEntry: chunk.isEntry,
            sideEffectOnlyCssModules,
          })
        }
      },
    },
  }
}

/**
 * The `package.json#sideEffects` value derived from a build: `false` when nothing is
 * side-effectful, otherwise the sorted list of package-relative paths that are.
 */
export type PackageSideEffects = false | string[]

/** Why {@link collectSideEffects} listed a file. */
export type SideEffectReason =
  | {kind: 'css-asset'}
  | {kind: 'css-js-chunk'}
  | {
      kind: 'css-import'
      specifiers: string[]
      /** For a chunk that isn't an entry: the files importing it without bindings. */
      importedBareBy?: string[]
      /** For a chunk that isn't an entry: {@link ChunkSideEffectFacts.sideEffectOnlyCssModules}. */
      sideEffectOnlyCssModules?: string[]
      /**
       * The chunk isn't an entry and importers use its exports, but the emitted file still
       * contains a CSS import. It stays listed: a bundler that treats the chunk as
       * side-effect-free could drop that import.
       */
      holdsCssImport?: true
    }

/**
 * Collects the side-effectful outputs of a build: CSS assets, vanilla-extract-style `.css.js`
 * chunks, and every JS file whose emitted code still contains a CSS import.
 *
 * A chunk imported for its exports stays listed while that import is still in the file. A
 * bundler that treats the chunk as side-effect-free could drop the import even though it keeps
 * the chunk for its exports. Hoisting can leave the import in place when moving it would change
 * the order stylesheets run in; that chunk stays listed too. A chunk is left out only when its
 * emitted code carries no CSS import, which is when it is imported for its exports alone. A file
 * without {@link ChunkSideEffectFacts} (in `chunkFacts`) is listed like an entry. Paths are
 * package-relative with a leading `./` (e.g. `./dist/style.css`), matching the hand-maintained
 * allowlists in sanity-io/sanity#16494.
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
  chunkFacts?: ReadonlyMap<string, ChunkSideEffectFacts>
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
  const jsFiles: {normalized: string; code: string}[] = []
  const bareImporters = new Map<string, string[]>()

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
    jsFiles.push({normalized, code})
    for (const [, specifier] of [
      ...code.matchAll(RE_BARE_JS_IMPORT),
      ...code.matchAll(RE_BARE_JS_REQUIRE),
    ]) {
      if (specifier === undefined) continue
      const imported = normalizePackagePath(
        path.posix.join(path.posix.dirname(normalized), specifier),
      )
      bareImporters.set(imported, [...(bareImporters.get(imported) ?? []), normalized])
    }
  }

  for (const {normalized, code} of jsFiles) {
    const specifiers = new Set<string>()
    for (const [, specifier] of [
      ...code.matchAll(RE_CSS_IMPORT),
      ...code.matchAll(RE_CSS_REQUIRE),
    ]) {
      if (specifier !== undefined) specifiers.add(specifier)
    }
    if (specifiers.size === 0) continue
    const facts = options.chunkFacts?.get(path.resolve(cwd, normalized))
    const importedBareBy = bareImporters.get(normalized)
    const sideEffectOnlyCssModules = facts?.sideEffectOnlyCssModules.length
      ? facts.sideEffectOnlyCssModules
      : undefined
    // The import is still in the file, so the chunk stays listed. `holdsCssImport` marks the
    // case a bundler could still drop: a non-entry imported for its exports, with nothing else
    // forcing the chunk to run.
    const holdsCssImport = Boolean(
      facts && !facts.isEntry && !importedBareBy && !sideEffectOnlyCssModules,
    )
    sideEffects.add(normalized)
    reasons?.set(normalized, {
      kind: 'css-import',
      specifiers: [...specifiers],
      ...(importedBareBy ? {importedBareBy} : {}),
      ...(sideEffectOnlyCssModules ? {sideEffectOnlyCssModules} : {}),
      ...(holdsCssImport ? {holdsCssImport: true} : {}),
    })
  }

  if (sideEffects.size === 0) return false
  // Code point order, like oxfmt's `sortPackageJson`; `localeCompare` depends on the machine's ICU data
  return [...sideEffects].toSorted()
}

/**
 * Writes `package.json#sideEffects` to the computed value when it differs. Preserves the
 * file's indentation, newline style, and trailing newline — the same care tsdown's exports
 * writer takes — so the rewrite does not churn formatting.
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

  const pkg: Record<string, unknown> = JSON.parse(originalText)
  if (isDeepStrictEqual(pkg['sideEffects'], sideEffects)) return false

  pkg['sideEffects'] = sideEffects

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
