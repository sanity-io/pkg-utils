import path from 'node:path'
import {createDebug} from 'obug'
import type {Rolldown, TsdownPlugin} from 'tsdown'
import type {SideEffectReason} from './sideEffects.ts'

/**
 * `DEBUG=sanity:side-effects` reports why each `package.json#sideEffects` entry was listed, and
 * why a CSS import was injected into each chunk that got one.
 */
export const debugSideEffects = createDebug('sanity:side-effects')

/**
 * Why a CSS import was injected into an entry chunk, as recorded by the plugin that injected it
 * (`sanity-css-node-compat`, or `pandacss` from `@sanity/pandacss-tsdown-plugin`) on its
 * `api.cssInjections`.
 */
export interface CssInjection {
  plugin: string
  specifier: string
  /** The output chunks from the injected entry chunk to the chunk holding `moduleId`. */
  chunks: string[]
  moduleId: string
}

interface CssInjectionsApi {
  cssInjections: ReadonlyMap<string, CssInjection>
}

/**
 * A CSS import that `sanity-css-hoist` (`experimental.hoistCssImportsToEntry`) moved into a
 * chunk, as recorded on its `api.cssHoists`, keyed by the absolute path of that chunk.
 */
export interface CssHoist {
  plugin: string
  /** The specifier of the import in the chunk it was hoisted into. */
  specifier: string
  /** The output chunk that held the import before it was hoisted. */
  fromChunk: string
  /** Whether the entry only loads `fromChunk` through a dynamic `import()`. */
  lazy: boolean
  /**
   * Why `fromChunk` still carries the import: it is an entry, which keeps its own CSS imports, or
   * moving it out would change the order stylesheets run in.
   */
  alsoKept?: 'entry' | 'order'
}

/**
 * A CSS import that `sanity-css-hoist` left in a non-entry chunk, because moving it would change
 * the order the stylesheets of `entry` run in.
 */
export interface CssKept {
  plugin: string
  specifier: string
  entry: string
}

interface CssHoistsApi {
  cssHoists: ReadonlyMap<string, CssHoist[]>
  cssKept?: ReadonlyMap<string, CssKept[]>
}

/** Module ids from an entry module down to a module; `dynamic` marks a dynamic import edge. */
type ModuleChain = {id: string; dynamic: boolean}[]

interface ChunkProvenance {
  isEntry: boolean
  /** The CSS imports the chunk's modules make that no chunk bundles, so they stay imports. */
  cssImports: {id: string; chain: ModuleChain}[]
  injections: {injection: CssInjection; chain: ModuleChain}[]
  hoists: CssHoist[]
  kept: CssKept[]
  /** From an entry module to the chunk's facade (or first) module. */
  chain: ModuleChain
}

/** Matches CSS module ids, with or without a query or hash. */
const RE_CSS_ID = /\.css(?:[?#]|$)/
const RE_DTS = /\.d\.[cm]?ts$/

/**
 * Keyed by absolute output path. Module-level so a host running several builds into one
 * `outDir` in one process (the `@sanity/pkg-utils` waterfall) can explain files an earlier
 * build emitted.
 */
const provenance = new Map<string, ChunkProvenance>()
/** The last report per `package.json`: dual-format builds run `build:done` once per format. */
const lastReports = new Map<string, string>()

/**
 * Records, for every emitted chunk, where its CSS imports come from in the module graph. Only
 * registered when `sanity:side-effects` is enabled.
 */
export function sideEffectsDebugPlugin(): TsdownPlugin {
  let injectors: CssInjectionsApi[] = []
  let hoisters: CssHoistsApi[] = []
  return {
    name: 'sanity:side-effects-debug',
    async options(inputOptions) {
      const plugins = await flattenPlugins(inputOptions.plugins)
      injectors = plugins.flatMap((plugin) => (isCssInjectionsApi(plugin.api) ? [plugin.api] : []))
      hoisters = plugins.flatMap((plugin) => (isCssHoistsApi(plugin.api) ? [plugin.api] : []))
    },
    generateBundle: {
      order: 'post',
      handler(outputOptions, bundle) {
        const getModuleInfo = (id: string) => this.getModuleInfo(id)
        const chunks = Object.values(bundle).filter(
          (output): output is Rolldown.OutputChunk =>
            output.type === 'chunk' && !output.name.endsWith('.d') && !RE_DTS.test(output.fileName),
        )
        const bundled = new Set(chunks.flatMap((chunk) => chunk.moduleIds))
        const chunkOf = new Map(
          chunks.flatMap((chunk) => chunk.moduleIds.map((id) => [id, chunk] as const)),
        )
        // The module graph keeps import edges that tree-shaking dropped from the output. An edge
        // only survives if the importer's chunk is the imported module's chunk or imports it.
        const edgeSurvives = (importer: string, imported: string): boolean => {
          const from = chunkOf.get(importer)
          const to = chunkOf.get(imported)
          if (!from || !to) return false
          return (
            from === to ||
            from.imports.includes(to.fileName) ||
            from.dynamicImports.includes(to.fileName)
          )
        }
        const chain = (moduleId: string, target?: string) =>
          importerChain(getModuleInfo, moduleId, target, edgeSurvives)
        // `renderChunk` sees file names with hash placeholders
        const finalFileNames = new Map(
          chunks.map((chunk) => [chunk.preliminaryFileName, chunk.fileName]),
        )
        for (const chunk of chunks) {
          const file = path.resolve(outputOptions.dir ?? '', chunk.fileName)
          const entryModule = (chunk.isEntry && chunk.facadeModuleId) || undefined
          const cssImports: ChunkProvenance['cssImports'] = []
          for (const id of chunk.moduleIds) {
            const info = getModuleInfo(id)
            if (!info) continue
            for (const imported of [...info.importedIds, ...info.dynamicallyImportedIds]) {
              if (!RE_CSS_ID.test(imported) || bundled.has(imported)) continue
              cssImports.push({
                id: imported,
                chain: [
                  ...chain(id, entryModule),
                  {id: imported, dynamic: info.dynamicallyImportedIds.includes(imported)},
                ],
              })
            }
          }
          const injections = injectors.flatMap(({cssInjections}) => {
            const injection = cssInjections.get(
              path.resolve(outputOptions.dir ?? '', chunk.preliminaryFileName),
            )
            return injection
              ? [
                  {
                    injection: {
                      ...injection,
                      chunks: injection.chunks.map(
                        (name) => finalFileNames.get(name) ?? `${name} (not emitted)`,
                      ),
                    },
                    chain: chain(injection.moduleId, entryModule),
                  },
                ]
              : []
          })
          const ownModule = chunk.facadeModuleId ?? chunk.moduleIds.at(-1)
          provenance.set(file, {
            isEntry: chunk.isEntry,
            cssImports,
            injections,
            hoists: hoisters.flatMap(({cssHoists}) => cssHoists.get(file) ?? []),
            kept: hoisters.flatMap(({cssKept}) => cssKept?.get(file) ?? []),
            chain: ownModule === undefined ? [] : chain(ownModule),
          })
        }
      },
    },
  }
}

/**
 * Logs the report for one `collectSideEffects` result, unless it is the same as the last one
 * logged for the package.
 */
export function reportSideEffects(options: {
  packageJsonPath: string
  packageName: string | undefined
  reasons: ReadonlyMap<string, SideEffectReason>
  unlisted: ReadonlyMap<string, {specifiers: string[]}>
}): void {
  const report = formatSideEffectsReport(options)
  if (lastReports.get(options.packageJsonPath) === report) return
  lastReports.set(options.packageJsonPath, report)
  debugSideEffects('%s', report)
}

function formatSideEffectsReport(options: {
  packageJsonPath: string
  packageName: string | undefined
  reasons: ReadonlyMap<string, SideEffectReason>
  unlisted: ReadonlyMap<string, {specifiers: string[]}>
}): string {
  const {packageJsonPath, packageName, reasons, unlisted} = options
  const packageRoot = path.dirname(packageJsonPath)
  const display = (id: string): string => displayModuleId(id, packageRoot)
  const formatChain = (chain: ModuleChain): string =>
    chain
      .map(({id, dynamic}, index) =>
        index === 0 ? display(id) : `${dynamic ? ' -> import() ' : ' -> '}${display(id)}`,
      )
      .join('')

  const entries = [...reasons].toSorted(([a], [b]) => a.localeCompare(b))
  const lines = [
    `sideEffects of ${packageName ?? path.basename(packageRoot)}: ${entries.length === 0 ? 'false' : `${entries.length} file${entries.length === 1 ? '' : 's'}`}`,
  ]
  for (const [file, reason] of entries) {
    const chunk = provenance.get(path.resolve(packageRoot, file))
    lines.push(
      `  ${file}${chunk && !chunk.isEntry && reason.kind !== 'css-asset' ? '  [HASHED CHUNK: shared chunk, not an entry]' : ''}`,
    )
    switch (reason.kind) {
      case 'css-asset':
        lines.push('    reason: a CSS asset')
        break
      case 'css-js-chunk':
        lines.push('    reason: a vanilla-extract-style `.css.js` chunk (its file name)')
        if (chunk?.chain.length) lines.push(`      ${formatChain(chunk.chain)}`)
        break
      case 'css-import':
        if (reason.importedBareBy) {
          lines.push(
            `    reason: imported without bindings by ${reason.importedBareBy.join(', ')}, so a bundler could drop it`,
          )
        }
        if (reason.sideEffectOnlyCssModules) {
          lines.push(
            `    reason: holds the CSS import of ${reason.sideEffectOnlyCssModules.map(display).join(', ')}, which renders no exports, so no code a consumer uses brings it along`,
          )
        }
        for (const specifier of reason.specifiers) {
          lines.push(...explainCssImport(chunk, specifier, formatChain))
        }
        break
      default:
        reason satisfies never
    }
  }
  const skipped = [...unlisted].toSorted(([a], [b]) => a.localeCompare(b))
  if (skipped.length > 0) {
    lines.push(
      `not listed, though they import CSS: ${skipped.length} file${skipped.length === 1 ? '' : 's'} (chunks only imported for their exports, which bring their CSS imports along)`,
    )
    for (const [file, {specifiers}] of skipped) {
      lines.push(`  ${file}`)
      const chunk = provenance.get(path.resolve(packageRoot, file))
      for (const specifier of specifiers) {
        lines.push(...explainCssImport(chunk, specifier, formatChain))
      }
    }
  }
  return lines.join('\n')
}

function describeHoist(hoist: CssHoist): string {
  const from = `hoisted by ${hoist.plugin} from ${hoist.fromChunk}`
  const upFront = hoist.lazy
    ? `${from}, which this entry loads with import(), so the stylesheet loads up front;`
    : `${from},`
  switch (hoist.alsoKept) {
    case undefined:
      return hoist.lazy
        ? `${upFront} ${hoist.fromChunk} no longer carries it`
        : `${upFront} which no longer carries it`
    case 'entry':
      return `${upFront} ${hoist.fromChunk} is an entry, and keeps its own import`
    case 'order':
      return `${upFront} ${hoist.fromChunk} still carries it, since moving it out would change the order stylesheets run in`
    default:
      return hoist.alsoKept satisfies never
  }
}

/** Where one CSS import of an output file comes from. */
function explainCssImport(
  chunk: ChunkProvenance | undefined,
  specifier: string,
  formatChain: (chain: ModuleChain) => string,
): string[] {
  const injections = chunk?.injections.filter(({injection}) => injection.specifier === specifier)
  if (injections?.length) {
    return injections.flatMap(({injection, chain}) => [
      `    reason: imports "${specifier}", injected by ${injection.plugin}: the entry chunk reaches a module that uses the styles${injection.chunks.length > 1 ? ` through ${injection.chunks.join(' -> ')}` : ''}`,
      `      ${formatChain(chain)}`,
    ])
  }
  const hoist = chunk?.hoists.find((entry) => entry.specifier === specifier)
  if (hoist) return [`    reason: imports "${specifier}", ${describeHoist(hoist)}`]
  if (!chunk) {
    return [
      `    reason: imports "${specifier}"`,
      '      (no module info: the file was not emitted by this build)',
    ]
  }
  const matching = chunk.cssImports.filter(({id}) => cssImportMatches(id, specifier))
  if (matching.length === 0) {
    return [
      `    reason: imports "${specifier}", added by a plugin that does not report why (no module in the chunk imports it)`,
    ]
  }
  const kept = chunk.kept.find((entry) => entry.specifier === specifier)
  return [
    kept
      ? `    reason: imports "${specifier}", kept from the source: ${kept.plugin} leaves it in place, since moving it would change the order the stylesheets of ${kept.entry} run in`
      : `    reason: imports "${specifier}", kept from the source`,
    ...matching.map(({chain}) => `      ${formatChain(chain)}`),
  ]
}

/** Whether a module's resolved CSS import id is what the emitted code imports as `specifier`. */
function cssImportMatches(id: string, specifier: string): boolean {
  if (id === specifier) return true
  const bare = specifier.replace(/^(?:\.\.?\/)+/, '')
  return id.replaceAll('\\', '/').endsWith(`/${bare}`)
}

function displayModuleId(id: string, packageRoot: string): string {
  const plain = id.replace(/^\0/, '')
  if (!path.isAbsolute(plain)) return plain
  return path.relative(packageRoot, plain).replaceAll('\\', '/')
}

/**
 * The shortest importer chain from `target` (or else any entry module) down to `moduleId`, over
 * import edges that `edgeSurvives` in the output. Just `moduleId` when no such chain exists.
 */
function importerChain(
  getModuleInfo: (id: string) => Rolldown.ModuleInfo | null,
  moduleId: string,
  target: string | undefined,
  edgeSurvives: (importer: string, imported: string) => boolean,
): ModuleChain {
  for (const to of target === undefined ? [undefined] : [target, undefined]) {
    const chain = shortestImporterChain(getModuleInfo, moduleId, to, edgeSurvives)
    if (chain) return chain
  }
  return [{id: moduleId, dynamic: false}]
}

function shortestImporterChain(
  getModuleInfo: (id: string) => Rolldown.ModuleInfo | null,
  moduleId: string,
  target: string | undefined,
  edgeSurvives: (importer: string, imported: string) => boolean,
): ModuleChain | undefined {
  // Each module maps to the module it imports on the way down to `moduleId`
  const next = new Map<string, {id: string; dynamic: boolean} | null>([[moduleId, null]])
  const queue = [moduleId]
  for (const id of queue) {
    const info = getModuleInfo(id)
    if (target === undefined ? info?.isEntry : id === target) {
      const chain: ModuleChain = [{id, dynamic: false}]
      for (let edge = next.get(id); edge; edge = next.get(edge.id)) chain.push(edge)
      return chain
    }
    for (const [importers, dynamic] of [
      [info?.importers ?? [], false],
      [info?.dynamicImporters ?? [], true],
    ] as const) {
      for (const importer of importers) {
        if (next.has(importer) || !edgeSurvives(importer, id)) continue
        next.set(importer, {id, dynamic})
        queue.push(importer)
      }
    }
  }
  return undefined
}

function isCssInjectionsApi(api: unknown): api is CssInjectionsApi {
  return typeof api === 'object' && api !== null && 'cssInjections' in api
}

function isCssHoistsApi(api: unknown): api is CssHoistsApi {
  return typeof api === 'object' && api !== null && 'cssHoists' in api
}

async function flattenPlugins(plugins: unknown): Promise<{api?: unknown}[]> {
  const resolved: unknown = await plugins
  if (Array.isArray(resolved)) return (await Promise.all(resolved.map(flattenPlugins))).flat()
  return typeof resolved === 'object' && resolved !== null ? [resolved] : []
}
