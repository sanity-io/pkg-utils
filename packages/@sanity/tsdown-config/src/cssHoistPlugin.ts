import {createHash} from 'node:crypto'
import path from 'node:path'
import type {parseAst} from 'rolldown/parseAst'
import type {Rolldown, TsdownPlugin} from 'tsdown'
import type {CssHoist, CssKept} from './sideEffectsDebug.ts'

/** Matches rendered `.d.ts`/`.d.mts`/`.d.cts` chunk file names. */
const RE_DTS = /\.d\.[cm]?ts$/
/** Matches the JS files that can carry a CSS import. */
const RE_JS_CHUNK = /\.m?js$/
/** Matches a specifier that names a stylesheet, with or without a query or hash. */
const RE_CSS_SPECIFIER = /\.css(?:[?#].*)?$/
/** Matches an inline `//# sourceMappingURL=data:` comment, whose map this plugin cannot rewrite. */
const RE_INLINE_SOURCEMAP = /sourceMappingURL=data:/
const RE_BLANK = /^[ \t]*$/
/** Matches the query or hash of a specifier, which is not part of its path. */
const RE_SPECIFIER_SUFFIX = /[?#].*$/s

/** The ESTree `this.parse()` returns. */
type Program = ReturnType<typeof parseAst>

interface Range {
  start: number
  end: number
}

/** An emitted top-level statement that matters to the hoisting, in evaluation order. */
type ChunkStatement =
  /** A side-effect import (`import "x.css"`) of a stylesheet. */
  | (Range & {kind: 'css'; specifier: string})
  /** A static import or re-export of another emitted chunk. */
  | (Range & {kind: 'chunk'; file: string})

/** The stylesheet a CSS import in a chunk resolves to. */
interface CssTarget {
  /** Identifies the stylesheet across chunks, for deduplication. */
  key: string
  /** The `outDir`-relative path of a relative specifier, `undefined` for a bare specifier. */
  file: string | undefined
  /** The query or hash of a relative specifier, which the path normalization must not touch. */
  suffix: string
}

/** A CSS import to move into a root chunk, with where it came from. */
interface HoistedImport {
  target: CssTarget
  /** The specifier as written in the chunk the import is hoisted from. */
  original: string
  /** The chunk the import is hoisted from. */
  fromChunk: string
  statement: Extract<ChunkStatement, {kind: 'css'}>
  /** Whether the entry only loads `fromChunk` through a dynamic `import()`. */
  lazy: boolean
}

/** A hoisted import, with the specifier it has in the entry it moved into. */
interface PlacedImport {
  imported: HoistedImport
  specifier: string
}

type ChunkEdit = Range & {text: string}

/** The CSS imports that stay in their chunk, with the entry that needs them there. */
type Pinned = Map<ChunkStatement, string>

function pin(pinned: Pinned, statement: ChunkStatement, entryFile: string): void {
  if (!pinned.has(statement)) pinned.set(statement, entryFile)
}

/**
 * A tsdown plugin behind `experimental.hoistCssImportsToEntry`: it moves the CSS imports that
 * Rolldown left in content-hashed chunks into the entry chunks that can load them, so those
 * chunks stop being side-effectful. Only ESM output is rewritten.
 *
 * It runs on the emitted bundle (`generateBundle`), so it only sees what survives in the
 * output: an import that tree-shaking dropped is no edge, and neither is a type-only import.
 * Each entry receives the CSS imports of the non-entry chunks it can load, deduplicated. Those
 * reached through a static import go right in front of it, where they would have run. Those
 * reached only through a dynamic `import()` go after the entry's last import, so no stylesheet
 * is inserted later on, when a lazy chunk loads: everything loads up front, like with Vite's
 * `cssCodeSplit: false`. The static traversal stops at other entries, which carry their own CSS
 * and load with the entry. An entry that only loads later, through `import()`, has its CSS
 * imports copied as well.
 *
 * Where moving a CSS import would change the order stylesheets run in, it stays where it is:
 * when the static import that reaches it comes before one of the entry's own CSS imports (such
 * as an injected `bundle.css`), and when it runs after another entry chunk's styles in the
 * original order (a chunk that imports an entry, then a stylesheet). Neither happens behind an
 * `import()`, which runs after the entry and the entries it loads. But an entry's lazy CSS would
 * also run wherever another entry imports it. When a stylesheet has to run before it there (one
 * that entry runs later, or one that runs first when a chunk it loads with `import()` loads), the
 * lazy CSS stays where it is, and the entries that import it load it up front instead, after
 * their own. Lazy CSS loaded up front keeps the order the lazy chunks run it in. Imports of
 * external packages are not inspected, so a hoisted stylesheet can run before one that an
 * external package imports itself. A build with inline sourcemaps is left as it is.
 *
 * `maxLazyStates` is how many states of the ways to lazy chunks each entry follows one by one,
 * before it merges them.
 *
 * @internal
 */
export function cssHoistPlugin({
  maxLazyStates = MAX_LAZY_STATES,
}: {maxLazyStates?: number} = {}): TsdownPlugin {
  /** Keyed by absolute output path, for `DEBUG=sanity:side-effects`. */
  const cssHoists = new Map<string, CssHoist[]>()
  const cssKept = new Map<string, CssKept[]>()

  return {
    name: 'sanity-css-hoist',
    api: {cssHoists, cssKept},

    generateBundle: {
      order: 'post',
      handler(outputOptions, bundle) {
        if (outputOptions.format !== 'es') return

        const chunks = new Map<string, Rolldown.OutputChunk>()
        for (const output of Object.values(bundle)) {
          if (
            output.type === 'chunk' &&
            RE_JS_CHUNK.test(output.fileName) &&
            !RE_DTS.test(output.fileName) &&
            !output.name.endsWith('.d')
          ) {
            chunks.set(output.fileName, output)
          }
        }
        const codes = [...chunks.values()].map(({code}) => code)
        if (!codes.some((code) => code.includes('.css'))) return
        if (codes.some((code) => RE_INLINE_SOURCEMAP.test(code))) return

        const statements = new Map<string, ChunkStatement[]>()
        const prologues = new Map<string, Range | undefined>()
        for (const chunk of chunks.values()) {
          const program = this.parse(chunk.code)
          statements.set(
            chunk.fileName,
            scanStatements(program, chunk, (file) => chunks.has(file)),
          )
          prologues.set(chunk.fileName, prologue(program))
        }
        const graph: ChunkGraph = {
          statements,
          isEntry: (file) => chunks.get(file)?.isEntry === true,
          dynamicImports: (file) =>
            (chunks.get(file)?.dynamicImports ?? []).filter((target) => chunks.has(target)),
        }

        const reached = new Set<string>()
        const pinned: Pinned = new Map()
        const edits = new Map<string, ChunkEdit[]>()
        const addEdit = (file: string, edit: ChunkEdit) => {
          edits.set(file, [...(edits.get(file) ?? []), edit])
        }
        const outDir = outputOptions.dir ?? ''
        const hoisted = new Map<string, PlacedImport[]>()
        const entries = [...chunks.values()].filter(({isEntry}) => isEntry)
        const lazyPredecessors = lazyPredecessorsOf(graph, maxLazyStates)
        const lazyBefore: LazyBefore = new Map(
          entries.map(({fileName}) => [fileName, lazyPredecessors(fileName)]),
        )
        const followedBy = followedEntries(graph, lazyBefore)

        for (const entry of entries) {
          const {code, fileName: entryFile} = entry
          const steps = planEntry(entryFile, graph, reached, pinned, followedBy, lazyBefore)
          const entryDir = path.posix.dirname(entryFile)
          const hoists: PlacedImport[] = []
          // A stylesheet the entry imports itself is not repeated
          const own = steps.flatMap((step) => (step.kind === 'own' ? [step] : []))
          const kept = new Set(own.map(({key}) => key))
          const lastOwn = own.at(-1)?.statement
          const lastImport = statements.get(entryFile)?.at(-1)
          const top = prologues.get(entryFile)

          for (const step of steps) {
            if (step.kind === 'own') continue

            if (step.kind === 'static' && lastOwn && step.statement.start < lastOwn.end) {
              // In front of the import, they would run before the entry's own CSS; after its last
              // own CSS import, after the code that imports them and whatever else runs between
              for (const {statement} of step.imports) pin(pinned, statement, entryFile)
              continue
            }
            const imports = step.imports.filter(({target}) => !kept.has(target.key))
            for (const {target} of imports) kept.add(target.key)
            if (imports.length === 0) continue

            const specifiers = imports.map(({target, original}) =>
              target.file === undefined
                ? original
                : relativeSpecifier(entryDir, target.file) + target.suffix,
            )
            let edit: ChunkEdit
            if (step.kind === 'static') {
              edit = insertBefore(code, step.statement, specifiers)
            } else if (lastImport) {
              edit = insertAfter(code, lastImport, specifiers)
            } else if (top) {
              edit = insertAfter(code, top, specifiers)
            } else {
              edit = {start: 0, end: 0, text: `${importStatements(specifiers).join('\n')}\n`}
            }
            addEdit(entryFile, edit)
            for (const [index, imported] of imports.entries()) {
              hoists.push({imported, specifier: specifiers[index]!})
            }
          }
          hoisted.set(entryFile, hoists)
        }

        // Every entry that can load a reached chunk has collected its CSS imports, except the
        // ones pinned in place
        const keptIn = new Map<string, CssKept[]>()
        for (const file of reached) {
          const {code} = chunks.get(file)!
          for (const statement of statements.get(file) ?? []) {
            if (statement.kind !== 'css') continue
            const entry = pinned.get(statement)
            if (entry === undefined) {
              addEdit(file, {...(ownLine(code, statement) ?? statement), text: ''})
            } else {
              const kept = {plugin: 'sanity-css-hoist', specifier: statement.specifier, entry}
              keptIn.set(file, [...(keptIn.get(file) ?? []), kept])
            }
          }
        }

        // Recorded once every entry is planned: a later entry can pin what an earlier one copied
        for (const file of chunks.keys()) {
          const hoists = (hoisted.get(file) ?? []).map(
            ({imported: {fromChunk, statement, lazy}, specifier}): CssHoist => {
              const hoist: CssHoist = {plugin: 'sanity-css-hoist', specifier, fromChunk, lazy}
              if (graph.isEntry(fromChunk)) hoist.alsoKept = 'entry'
              else if (pinned.has(statement)) hoist.alsoKept = 'order'
              return hoist
            },
          )
          const outFile = path.resolve(outDir, file)
          if (hoists.length > 0) cssHoists.set(outFile, hoists)
          else cssHoists.delete(outFile)
          const kept = keptIn.get(file)
          if (kept) cssKept.set(outFile, kept)
          else cssKept.delete(outFile)
        }

        for (const [file, chunkEdits] of edits) applyEdits(chunks.get(file)!, chunkEdits, bundle)
      },
    },
  }
}

interface ChunkGraph {
  statements: Map<string, ChunkStatement[]>
  isEntry: (file: string) => boolean
  /** The emitted chunks that `file` imports with `import()`. */
  dynamicImports: (file: string) => string[]
}

/**
 * For each entry, and each stylesheet it can load lazily, the stylesheets that run before that
 * one when a chunk the entry loads with `import()` loads.
 */
type LazyBefore = ReadonlyMap<string, ReadonlyMap<string, ReadonlySet<string>>>

/** One step of an entry's plan, in the order the stylesheets would have run. */
type PlanStep =
  /** The entry's own CSS import. */
  | {kind: 'own'; statement: Extract<ChunkStatement, {kind: 'css'}>; key: string}
  /** The CSS imports collected from the chunks a static import of the entry brings in. */
  | {kind: 'static'; statement: Extract<ChunkStatement, {kind: 'chunk'}>; imports: HoistedImport[]}
  /** The CSS imports collected from the chunks the entry can only load with `import()`. */
  | {kind: 'dynamic'; imports: HoistedImport[]}

/**
 * Collects, for one entry, the CSS imports of the non-entry chunks it can load. Chunks that are
 * reached are added to `reached`. A CSS import that runs after another entry chunk with styles,
 * within what one static import brings in, is added to `pinned` instead: hoisting it in front of
 * that import would run it before the other entry's styles. Behind an `import()`, an entry that
 * has not run yet is collected like the rest instead, so its styles still run first: the
 * stylesheets of everything the entry loads later on load up front.
 *
 * In an entry in `followedBy`, whatever comes after its last import would run ahead of a
 * stylesheet that has to run first in another entry, so everything behind its `import()`s is
 * pinned for that entry instead. An entry that runs it collects those imports, after its own.
 * What the entry collects from behind its `import()`s is ordered like the lazy chunks run it.
 */
function planEntry(
  entryFile: string,
  graph: ChunkGraph,
  reached: Set<string>,
  pinned: Pinned,
  followedBy: ReadonlyMap<string, string>,
  lazyBefore: LazyBefore,
): PlanStep[] {
  const {statements, isEntry} = graph
  const seen = new Set<string>()
  const members = new Set<string>([entryFile])
  /** Entries whose styles have already run where the current import is. */
  const ranEntries = new Set<string>()
  const lazy: string[] = [...graph.dynamicImports(entryFile)]
  let afterEntryStyles = false
  /** The entry whose stylesheet order a pin keeps. */
  let pinFor = entryFile

  /**
   * Whether running `entry` here loads a stylesheet that has not run yet. Chunks the entry being
   * planned has already started on are not run again, so they don't count, and neither do
   * stylesheets it already imports or collected.
   */
  const runsNewStylesheet = (entry: string): boolean => {
    const visited = new Set([...members, ...ranEntries])
    const visit = (file: string): boolean => {
      visited.add(file)
      return (statements.get(file) ?? []).some((statement) =>
        statement.kind === 'css'
          ? !seen.has(resolveTarget(file, statement.specifier).key)
          : !visited.has(statement.file) && visit(statement.file),
      )
    }
    return visit(entry)
  }

  const collect = (file: string, lazily: boolean): HoistedImport[] => {
    members.add(file)
    // An entry keeps its own CSS imports: only copies of them are collected
    if (!isEntry(file)) reached.add(file)
    lazy.push(...graph.dynamicImports(file))
    const collected: HoistedImport[] = []
    for (const statement of statements.get(file) ?? []) {
      if (statement.kind === 'css') {
        const target = resolveTarget(file, statement.specifier)
        if (seen.has(target.key)) continue
        if (afterEntryStyles) {
          pin(pinned, statement, pinFor)
          continue
        }
        seen.add(target.key)
        collected.push({
          target,
          original: statement.specifier,
          fromChunk: file,
          statement,
          lazy: lazily,
        })
      } else if (isEntry(statement.file) && !lazily) {
        if (ranEntries.has(statement.file)) continue
        ranEntries.add(statement.file)
        if (runsNewStylesheet(statement.file)) afterEntryStyles = true
      } else if (!members.has(statement.file) && !ranEntries.has(statement.file)) {
        collected.push(...collect(statement.file, lazily))
      }
    }
    return collected
  }

  const steps: PlanStep[] = []
  for (const statement of statements.get(entryFile) ?? []) {
    if (statement.kind === 'css') {
      const {key} = resolveTarget(entryFile, statement.specifier)
      seen.add(key)
      steps.push({kind: 'own', statement, key})
      continue
    }
    if (isEntry(statement.file)) {
      ranEntries.add(statement.file)
      continue
    }
    if (members.has(statement.file)) continue
    afterEntryStyles = false
    steps.push({kind: 'static', statement, imports: collect(statement.file, false)})
  }

  // Everything that loads later runs after the entry and the entries it imports, so nothing
  // there runs after another entry's styles that have not run yet. At the end of an entry in
  // `followedBy`, it would run ahead of what another entry runs first, so it is pinned for that one
  const pinnedFor = followedBy.get(entryFile)
  if (pinnedFor === undefined) {
    // The lazy CSS of the entries this one runs that are pinned that way loads up front here
    const seeded = new Set<string>()
    const seed = (file: string): void => {
      seeded.add(file)
      lazy.push(...graph.dynamicImports(file))
      for (const statement of statements.get(file) ?? []) {
        if (statement.kind !== 'chunk' || seeded.has(statement.file)) continue
        if (!isEntry(statement.file) || followedBy.has(statement.file)) seed(statement.file)
      }
    }
    for (const file of ranEntries) if (followedBy.has(file)) seed(file)
    afterEntryStyles = false
  } else {
    afterEntryStyles = true
    pinFor = pinnedFor
  }
  const dynamic: HoistedImport[] = []
  for (const file of lazy) {
    if (members.has(file) || ranEntries.has(file)) continue
    dynamic.push(...collect(file, true))
  }
  steps.push({kind: 'dynamic', imports: inRunOrder(dynamic, lazyBefore.get(entryFile))})
  return steps
}

/**
 * `imports` with each one after the others that run before it in a lazy chunk, and otherwise in
 * the order they were found. Where lazy chunks run stylesheets in opposite orders, the cycle
 * keeps the order they were found in, still after whatever any of them runs after.
 */
function inRunOrder(
  imports: HoistedImport[],
  before: ReadonlyMap<string, ReadonlySet<string>> | undefined,
): HoistedImport[] {
  const keys = [...new Set(imports.map(({target}) => target.key))]
  const known = new Set(keys)
  const first = new Map(
    keys.map((key) => [
      key,
      [...(before?.get(key) ?? [])].filter((other) => other !== key && known.has(other)),
    ]),
  )
  const cycle = cyclesOf(keys, (key) => first.get(key)!)
  /** Per cycle, its edges from the cycles that are not all placed yet. */
  const waiting = new Int32Array(keys.length)
  const holdsBack: number[][] = keys.map(() => [])
  const unplaced = new Int32Array(keys.length)
  for (const key of keys) {
    const own = cycle.get(key)!
    for (const other of first.get(key)!) {
      const earlier = cycle.get(other)!
      if (earlier === own) continue
      waiting[own]!++
      holdsBack[earlier]!.push(own)
    }
  }
  for (const {target} of imports) unplaced[cycle.get(target.key)!]!++

  const pending = [...imports]
  const ordered: HoistedImport[] = []
  while (pending.length > 0) {
    // What the rest of its cycle runs after holds it back too, the cycle itself doesn't: a cycle is
    // ready once every other cycle that runs before it has been placed, and so has all of its own
    const ready = pending.findIndex(({target}) => waiting[cycle.get(target.key)!] === 0)
    const [next] = pending.splice(ready, 1)
    ordered.push(next!)
    const own = cycle.get(next!.target.key)!
    if (--unplaced[own]! > 0) continue
    for (const later of holdsBack[own]!) waiting[later]!--
  }
  return ordered
}

/**
 * The cycle each of `keys` is in, by the edges to the stylesheets that run before it: the keys
 * that run before each other, directly or through others, share a number.
 */
function cyclesOf(keys: string[], first: (key: string) => string[]): Map<string, number> {
  const cycle = new Map<string, number>()
  const order = new Map<string, number>()
  const low = new Map<string, number>()
  const open: string[] = []
  let cycles = 0
  for (const start of keys) {
    if (order.has(start)) continue
    const walk: {key: string; next: number}[] = []
    const enter = (key: string): void => {
      order.set(key, order.size)
      low.set(key, order.get(key)!)
      open.push(key)
      walk.push({key, next: 0})
    }
    enter(start)
    while (walk.length > 0) {
      const step = walk.at(-1)!
      const edges = first(step.key)
      if (step.next < edges.length) {
        const other = edges[step.next++]!
        if (!order.has(other)) enter(other)
        else if (!cycle.has(other))
          low.set(step.key, Math.min(low.get(step.key)!, order.get(other)!))
        continue
      }
      walk.pop()
      const parent = walk.at(-1)
      if (parent) low.set(parent.key, Math.min(low.get(parent.key)!, low.get(step.key)!))
      if (low.get(step.key) !== order.get(step.key)) continue
      for (let member = open.pop()!; ; member = open.pop()!) {
        cycle.set(member, cycles)
        if (member === step.key) break
      }
      cycles++
    }
  }
  return cycle
}

/**
 * The entries whose lazy CSS cannot go at their end, mapped to the first entry whose stylesheet
 * order it would change there. Where another entry runs one, CSS at its end runs partway through
 * that entry: too early when a stylesheet has to run first, one that the other entry runs later
 * or one that runs first when a chunk the other entry loads with `import()` loads. An entry that
 * keeps its lazy CSS in place leaves more of it to the entries that run it, so this repeats until
 * no entry changes.
 */
function followedEntries(graph: ChunkGraph, lazyBefore: LazyBefore): Map<string, string> {
  const entries = [...lazyBefore.keys()]
  const followedBy = new Map<string, string>()
  const lazyCss = (entry: string): string[] =>
    followedBy.has(entry)
      ? []
      : planEntry(entry, graph, new Set(), new Map(), followedBy, lazyBefore).flatMap((step) =>
          step.kind === 'dynamic' ? step.imports.map(({target}) => target.key) : [],
        )
  const roots = entries.map((root) => {
    const steps = runSteps(graph, root)
    const order = steps.flatMap((step) => (step.kind === 'css' ? [step.key] : []))
    return {root, steps, order, before: lazyBefore.get(root)}
  })

  for (let changed = true; changed;) {
    changed = false
    const planned = new Map(entries.map((entry) => [entry, lazyCss(entry)]))
    for (const {root, steps, order, before} of roots) {
      const ran = new Set<string>()
      for (const step of steps) {
        if (step.kind === 'css') {
          ran.add(step.key)
          continue
        }
        if (followedBy.has(step.file)) continue
        const placed = new Set(ran)
        const fits = (planned.get(step.file) ?? []).every((key) => {
          if (placed.has(key)) return true
          // One of the root's own stylesheets runs after the ones before it there; lazy CSS runs
          // after all of them, and after what runs before it when a chunk loaded with `import()` loads
          const index = order.indexOf(key)
          const first =
            index === -1 ? [...order, ...(before?.get(key) ?? [])] : order.slice(0, index)
          if (first.some((other) => !placed.has(other))) return false
          placed.add(key)
          return true
        })
        if (fits) {
          for (const key of placed) ran.add(key)
        } else {
          followedBy.set(step.file, root)
          changed = true
        }
      }
    }
  }
  return followedBy
}

/** A step of a chunk's evaluation: a stylesheet that runs, or an entry chunk that ends. */
type RunStep = {kind: 'css'; key: string} | {kind: 'entry'; file: string}

/**
 * How ESM evaluates `root` from scratch: a chunk runs once, its imports in order, and a
 * stylesheet the first time it is imported.
 */
function runSteps(graph: ChunkGraph, root: string): RunStep[] {
  const steps: RunStep[] = []
  const seen = new Set<string>()
  const visited = new Set<string>()
  const visit = (file: string): void => {
    visited.add(file)
    for (const statement of graph.statements.get(file) ?? []) {
      if (statement.kind === 'chunk') {
        if (!visited.has(statement.file)) visit(statement.file)
        continue
      }
      const {key} = resolveTarget(file, statement.specifier)
      if (seen.has(key)) continue
      seen.add(key)
      steps.push({kind: 'css', key})
    }
    if (file !== root && graph.isEntry(file)) steps.push({kind: 'entry', file})
  }
  visit(root)
  return steps
}

/** How many states of the ways to lazy chunks each entry follows one by one, by default. */
const MAX_LAZY_STATES = 10_000

/** A lazy chunk loaded on the way being followed, with what loading it changed. */
interface LazyStep {
  /** The chunks and stylesheets that ran first here, taken back when the way turns back. */
  fresh: string[]
  keys: string[]
  /** The key of the way before this step. */
  hash: readonly [number, number]
  /** The chunks that the chunks run here load with `import()`. */
  loads: string[]
  next: number
}

/** Records that `keys` run in order, after the stylesheets in `ranSome`. */
function addPredecessors(
  before: Map<string, Set<string>>,
  ranSome: Iterable<string>,
  keys: string[],
): void {
  for (const [index, key] of keys.entries()) {
    const first = before.get(key) ?? new Set()
    for (const other of [...ranSome, ...keys.slice(0, index)]) if (other !== key) first.add(other)
    before.set(key, first)
  }
}

/**
 * For each stylesheet, the ones that run before it when a chunk that the root can reach with
 * `import()`, however deep, loads: in that chunk, or in the lazy chunks loaded on the way to it.
 * Each way there is followed with what it has run: a stylesheet doesn't run twice, and the
 * `import()`s of a chunk that has run are there from then on, not only after a later lazy chunk.
 * Past `maxStates`, the ways to each chunk are merged instead, which can only add constraints.
 */
function lazyPredecessorsOf(
  graph: ChunkGraph,
  maxStates: number,
): (root: string) => ReadonlyMap<string, ReadonlySet<string>> {
  /** The chunks that run a stylesheet, or load one that does, however deep. */
  const styled = new Set<string>()
  const importers = new Map<string, string[]>()
  for (const [file, statements] of graph.statements) {
    if (statements.some((statement) => statement.kind === 'css')) styled.add(file)
    const imported = [
      ...statements.flatMap((statement) => (statement.kind === 'chunk' ? [statement.file] : [])),
      ...graph.dynamicImports(file),
    ]
    for (const target of imported) {
      const known = importers.get(target)
      if (known) known.push(file)
      else importers.set(target, [file])
    }
  }
  for (const file of styled) {
    for (const importer of importers.get(file) ?? []) styled.add(importer)
  }
  const loadsOf = (files: Iterable<string>): string[] =>
    [...files].flatMap((file) => graph.dynamicImports(file).filter((target) => styled.has(target)))
  const files = [...graph.statements.keys()]
  if (loadsOf(files).length === 0) return () => new Map()

  /** Whether a chunk changes what runs later: it has a stylesheet or an `import()` of its own. */
  const tracked = (file: string): boolean =>
    graph.dynamicImports(file).length > 0 ||
    (graph.statements.get(file) ?? []).some((statement) => statement.kind === 'css')
  const targets = new Set(files.flatMap((file) => graph.dynamicImports(file)))
  // Of the chunks that have run, only these are looked up: lazy chunks, which an `import()` then
  // doesn't run again, and the chunks that change what runs later
  const relevant = new Set(files.filter((file) => tracked(file) || targets.has(file)))
  const closureFrom = (file: string): Set<string> =>
    new Set([...staticClosure(graph, file)].filter((member) => relevant.has(member)))
  const keysFrom = (file: string): string[] =>
    runSteps(graph, file).flatMap((step) => (step.kind === 'css' ? [step.key] : []))
  // A lazy chunk comes up on many ways and for many roots, so what it runs is kept. A root's own
  // is only needed once.
  const closures = new Map<string, Set<string>>()
  const closureOf = (file: string): Set<string> => {
    const known = closures.get(file)
    if (known) return known
    const closure = closureFrom(file)
    closures.set(file, closure)
    return closure
  }
  const cssKeys = new Map<string, string[]>()
  const keysOf = (file: string): string[] => {
    const known = cssKeys.get(file)
    if (known) return known
    const keys = keysFrom(file)
    cssKeys.set(file, keys)
    return keys
  }

  const hashes = new Map<string, readonly [number, number]>()
  // A way is keyed by the XOR of the tracked chunks it has run; the others leave the key as it
  // is. A collision would skip a different way, which 64 bits make negligible at `maxStates`.
  const hashOf = (file: string): readonly [number, number] => {
    const known = hashes.get(file)
    if (known) return known
    let hash: readonly [number, number] = [0, 0]
    if (tracked(file)) {
      const digest = createHash('sha256').update(file).digest()
      hash = [digest.readInt32LE(0), digest.readInt32LE(4)]
    }
    hashes.set(file, hash)
    return hash
  }
  // One way at a time, depth first: what has run is changed in place and taken back on return
  const precise = (root: string): Map<string, Set<string>> | undefined => {
    const evaluated = closureFrom(root)
    const ran = new Set(keysFrom(root))
    // The root's own chunks are on every way, so they are left out of the key
    let hash: readonly [number, number] = [0, 0]
    const seen = new Set<string>()
    const before = new Map<string, Set<string>>()
    const way: LazyStep[] = [{fresh: [], keys: [], hash, loads: loadsOf(evaluated), next: 0}]
    while (way.length > 0) {
      const step = way.at(-1)!
      if (step.next === step.loads.length) {
        way.pop()
        for (const file of step.fresh) evaluated.delete(file)
        for (const key of step.keys) ran.delete(key)
        hash = step.hash
        continue
      }
      const target = step.loads[step.next++]!
      // Loading a chunk that has run runs nothing
      if (evaluated.has(target)) continue
      const id = `${target}\n${hash[0]}:${hash[1]}`
      if (seen.has(id)) continue
      seen.add(id)
      if (seen.size > maxStates) return undefined
      const fresh = [...closureOf(target)].filter((file) => !evaluated.has(file))
      const keys = keysOf(target).filter((key) => !ran.has(key))
      addPredecessors(before, ran, keys)
      way.push({fresh, keys, hash, loads: loadsOf(fresh), next: 0})
      for (const file of fresh) {
        evaluated.add(file)
        const [low, high] = hashOf(file)
        hash = [hash[0] ^ low, hash[1] ^ high]
      }
      for (const key of keys) ran.add(key)
    }
    return before
  }

  const bits = new Map([...relevant].map((file, index) => [file, index]))
  const has = (set: Int32Array, file: string): boolean => {
    const index = bits.get(file)!
    return (set[index >>> 5]! & (1 << (index & 31))) !== 0
  }
  const add = (set: Int32Array, file: string): void => {
    const index = bits.get(file)!
    set[index >>> 5] = set[index >>> 5]! | (1 << (index & 31))
  }

  // One state per lazy chunk, merging the ways to it: the chunks that have run on every way, one
  // bit each, and the stylesheets that have run on every way and on any
  const merged = (root: string): Map<string, Set<string>> => {
    const states = new Map<
      string,
      {evaluated: Int32Array; ran: Set<string>; ranSome: Set<string>}
    >()
    const pending: string[] = []
    const visit = (
      target: string,
      evaluated: Int32Array,
      ran: Set<string>,
      ranSome: Set<string>,
    ): void => {
      const known = states.get(target)
      if (!known) {
        states.set(target, {
          evaluated: evaluated.slice(),
          ran: new Set(ran),
          ranSome: new Set(ranSome),
        })
        pending.push(target)
        return
      }
      let changed = false
      for (const [index, word] of known.evaluated.entries()) {
        const kept = word & evaluated[index]!
        if (kept === word) continue
        known.evaluated[index] = kept
        changed = true
      }
      for (const key of known.ran) {
        if (ran.has(key)) continue
        known.ran.delete(key)
        changed = true
      }
      for (const key of ranSome) {
        if (known.ranSome.has(key)) continue
        known.ranSome.add(key)
        changed = true
      }
      if (changed) pending.push(target)
    }

    const started = closureFrom(root)
    const evaluatedAtStart = new Int32Array(Math.ceil(bits.size / 32))
    for (const file of started) add(evaluatedAtStart, file)
    const ranAtStart = new Set(keysFrom(root))
    for (const target of loadsOf(started)) {
      if (!started.has(target)) visit(target, evaluatedAtStart, ranAtStart, ranAtStart)
    }
    const before = new Map<string, Set<string>>()
    while (pending.length > 0) {
      const target = pending.pop()!
      const {evaluated, ran, ranSome} = states.get(target)!
      const fresh = [...closureOf(target)].filter((file) => !has(evaluated, file))
      const keys = keysOf(target).filter((key) => !ran.has(key))
      addPredecessors(before, ranSome, keys)
      const nextEvaluated = evaluated.slice()
      for (const file of fresh) add(nextEvaluated, file)
      const nextRan = new Set([...ran, ...keys])
      const nextRanSome = new Set([...ranSome, ...keys])
      for (const loaded of loadsOf(fresh)) {
        if (!has(nextEvaluated, loaded)) visit(loaded, nextEvaluated, nextRan, nextRanSome)
      }
    }
    return before
  }

  return (root) => precise(root) ?? merged(root)
}

/** `file` and the chunks it imports, directly or through others. */
function staticClosure(graph: ChunkGraph, file: string): Set<string> {
  const closure = new Set([file])
  for (const member of closure) {
    for (const statement of graph.statements.get(member) ?? []) {
      if (statement.kind === 'chunk') closure.add(statement.file)
    }
  }
  return closure
}

/** The stylesheet a CSS specifier written in `file` resolves to; bare specifiers stay as they are. */
function resolveTarget(file: string, specifier: string): CssTarget {
  if (!specifier.startsWith('.')) return {key: `bare:${specifier}`, file: undefined, suffix: ''}
  const suffix = RE_SPECIFIER_SUFFIX.exec(specifier)?.[0] ?? ''
  const resolved = path.posix.join(
    path.posix.dirname(file),
    specifier.slice(0, specifier.length - suffix.length),
  )
  return {key: `file:${resolved}${suffix}`, file: resolved, suffix}
}

/** The specifier that makes a chunk in `dir` import the `outDir`-relative `file`. */
function relativeSpecifier(dir: string, file: string): string {
  const relative = path.posix.relative(dir, file)
  return relative.startsWith('../') ? relative : `./${relative}`
}

/**
 * The top-level statements of a chunk that import a stylesheet for its side effects, or another
 * emitted chunk, in evaluation order. Edges come from the emitted code, so a type-only import
 * that Rolldown dropped is not among them.
 */
function scanStatements(
  program: Program,
  chunk: Rolldown.OutputChunk,
  isChunk: (file: string) => boolean,
): ChunkStatement[] {
  const dir = path.posix.dirname(chunk.fileName)
  // `chunk.imports` is the emitted static graph (externals included, hence `isChunk`): an edge
  // in the code that is not listed there is not an edge
  const emitted = new Set(chunk.imports)
  const statements: ChunkStatement[] = []
  for (const node of program.body) {
    let specifier: string
    if (node.type === 'ImportDeclaration') {
      specifier = node.source.value
      // `import "x.css" with {type: "css"}` is a CSS module script, not a side-effect import
      if (
        node.specifiers.length === 0 &&
        node.attributes.length === 0 &&
        RE_CSS_SPECIFIER.test(specifier)
      ) {
        statements.push({kind: 'css', specifier, start: node.start, end: node.end})
        continue
      }
    } else if (
      (node.type === 'ExportNamedDeclaration' || node.type === 'ExportAllDeclaration') &&
      node.source
    ) {
      specifier = node.source.value
    } else {
      continue
    }
    if (!specifier.startsWith('.')) continue
    const file = path.posix.join(dir, specifier)
    if (emitted.has(file) && isChunk(file)) {
      statements.push({kind: 'chunk', file, start: node.start, end: node.end})
    }
  }
  return statements
}

/**
 * The last part of the hashbang and directive prologue (`"use client"`, `"use strict"`) a chunk
 * starts with: a statement in front of it would end the prologue, and a hashbang anywhere but
 * at the start is a syntax error.
 */
function prologue(program: Program): Range | undefined {
  let last: Range | undefined = program.hashbang ?? undefined
  for (const node of program.body) {
    if (node.type !== 'ExpressionStatement' || typeof node.directive !== 'string') break
    last = node
  }
  return last && {start: last.start, end: last.end}
}

/** The statement's own line(s), when nothing else shares them. */
function ownLine(code: string, statement: Range): Range | undefined {
  const lineStart = code.lastIndexOf('\n', statement.start - 1) + 1
  const lineEnd = code.indexOf('\n', statement.end)
  if (lineEnd === -1) return undefined
  if (
    !RE_BLANK.test(code.slice(lineStart, statement.start)) ||
    !RE_BLANK.test(code.slice(statement.end, lineEnd))
  ) {
    return undefined
  }
  return {start: lineStart, end: lineEnd + 1}
}

function importStatements(specifiers: string[]): string[] {
  return specifiers.map((specifier) => `import ${JSON.stringify(specifier)};`)
}

/** Inserts CSS imports in front of a statement, on lines of their own when it starts a line. */
function insertBefore(code: string, before: Range, specifiers: string[]): ChunkEdit {
  const inserted = importStatements(specifiers)
  const own = ownLine(code, before)
  return own
    ? {start: own.start, end: own.start, text: `${inserted.join('\n')}\n`}
    : {start: before.start, end: before.start, text: inserted.join('')}
}

/**
 * Inserts CSS imports right after a CSS import, on lines of their own when it ends a line.
 * Insertions at the same offset keep the order they are made in.
 */
function insertAfter(code: string, after: Range, specifiers: string[]): ChunkEdit {
  const inserted = importStatements(specifiers)
  const own = ownLine(code, after)
  if (own) return {start: own.end, end: own.end, text: `${inserted.join('\n')}\n`}
  const separator = code[after.end - 1] === ';' ? '' : ';'
  return {start: after.end, end: after.end, text: separator + inserted.join('')}
}

/**
 * Applies the edits to a chunk's code, and remaps its sourcemap through them: the `.map` asset
 * that gets written, and `chunk.map`.
 */
function applyEdits(
  chunk: Rolldown.OutputChunk,
  edits: ChunkEdit[],
  bundle: Rolldown.OutputBundle,
): void {
  const oldCode = chunk.code
  // An insertion sorts before a removal at the same offset, so it is not swallowed by it
  const ordered = edits.toSorted((a, b) => a.start - b.start || a.end - a.start - (b.end - b.start))
  let code = ''
  let offset = 0
  for (const edit of ordered) {
    code += oldCode.slice(offset, edit.start) + edit.text
    offset = Math.max(offset, edit.end)
  }
  chunk.code = code + oldCode.slice(offset)

  const remap = (mappings: string) => remapMappings(mappings, oldCode, chunk.code, ordered)
  if (chunk.map) chunk.map.mappings = remap(chunk.map.mappings)
  const asset = chunk.sourcemapFileName ? bundle[chunk.sourcemapFileName] : undefined
  if (asset?.type === 'asset') {
    const map: {mappings: string} = JSON.parse(
      typeof asset.source === 'string' ? asset.source : new TextDecoder().decode(asset.source),
    )
    map.mappings = remap(map.mappings)
    asset.source = JSON.stringify(map)
  }
}

/** The offsets at which each line of `code` starts. */
function lineStarts(code: string): number[] {
  const starts = [0]
  for (let index = code.indexOf('\n'); index !== -1; index = code.indexOf('\n', index + 1)) {
    starts.push(index + 1)
  }
  return starts
}

/**
 * Moves every mapping segment to where its generated position ends up after the edits (sorted,
 * non-overlapping), and drops the segments of removed code.
 */
function remapMappings(
  mappings: string,
  oldCode: string,
  newCode: string,
  edits: ChunkEdit[],
): string {
  const oldStarts = lineStarts(oldCode)
  const newStarts = lineStarts(newCode)
  const lines: number[][][] = newStarts.map(() => [])
  let next = 0
  let delta = 0
  let newLine = 0
  for (const [line, segments] of decodeMappings(mappings).entries()) {
    const lineStart = oldStarts[line]
    if (lineStart === undefined) break
    for (const segment of segments) {
      const position = lineStart + segment[0]!
      for (let edit = edits[next]; edit && edit.end <= position; edit = edits[++next]) {
        delta += edit.text.length - (edit.end - edit.start)
      }
      const edit = edits[next]
      if (edit && edit.start <= position && position < edit.end) continue
      const moved = position + delta
      while (newLine + 1 < newStarts.length && newStarts[newLine + 1]! <= moved) newLine++
      lines[newLine]!.push([moved - newStarts[newLine]!, ...segment.slice(1)])
    }
  }
  while (lines.length > 0 && lines.at(-1)!.length === 0) lines.pop()
  return encodeMappings(lines)
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const BASE64_VALUES = new Map(BASE64.split('').map((char, index) => [char, index]))

/** Decodes sourcemap `mappings` into absolute `[column, source, line, column, name]` segments. */
function decodeMappings(mappings: string): number[][][] {
  const state = [0, 0, 0, 0, 0]
  return mappings.split(';').map((line) => {
    state[0] = 0
    return line
      .split(',')
      .filter(Boolean)
      .map((segment) => {
        const fields: number[] = []
        let value = 0
        let shift = 0
        for (const char of segment) {
          const digit = BASE64_VALUES.get(char) ?? 0
          value += (digit & 31) << shift
          shift += 5
          if (digit & 32) continue
          fields.push(value & 1 ? -(value >>> 1) : value >>> 1)
          value = 0
          shift = 0
        }
        return fields.map((field, index) => (state[index] = state[index]! + field))
      })
  })
}

/** Encodes absolute segments back into sourcemap `mappings`. */
function encodeMappings(lines: number[][][]): string {
  const state = [0, 0, 0, 0, 0]
  return lines
    .map((segments) => {
      state[0] = 0
      return segments
        .map((segment) =>
          segment
            .map((field, index) => {
              let value = field - state[index]!
              state[index] = field
              value = value < 0 ? (-value << 1) | 1 : value << 1
              let encoded = ''
              do {
                const digit = value & 31
                value >>>= 5
                encoded += BASE64[value > 0 ? digit | 32 : digit]
              } while (value > 0)
              return encoded
            })
            .join(''),
        )
        .join(',')
    })
    .join(';')
}
