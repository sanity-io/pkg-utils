import path from 'node:path'
import type {TsdownPlugin} from 'tsdown'

/** Matches a `node_modules` segment — a dependency installed inside the package directory. */
const RE_NODE_MODULES = /[\\/]node_modules[\\/]/

/**
 * Keeps `package.json#sideEffects` from feeding back into the bundling of the package's own
 * sources.
 *
 * Rolldown reads the nearest `package.json#sideEffects` for every module it bundles — the
 * package's own `src/` files included, not just dependencies. The field this config writes
 * describes the emitted files (`./dist/style.css`, `./dist/index.js`, or `false`), so applied to
 * the sources it marks every one of them side-effect free, and the build after the one that
 * wrote the field drops the side-effect-only modules (`import './register'`) the first build
 * kept: the same source gives different output, down to the hashed chunk names.
 *
 * For every module inside the package directory (outside its `node_modules`), the plugin
 * asserts `moduleSideEffects: true` from the `transform` hook. A hook verdict takes priority
 * over the package.json field, and rolldown reads a hook `true` as "analyze the statements" —
 * what it does for a package without the field — so the sources bundle the same whether the
 * field is present or not. Dependencies keep their own `sideEffects` metadata. The hook runs
 * `pre`, so a plugin that decides later (`@tsdown/css` for stylesheets, a userland plugin)
 * still overrides it, and an explicit `treeshake.moduleSideEffects` disables it entirely.
 */
export function sourceSideEffectsPlugin(options: {cwd: string}): TsdownPlugin {
  let packageRoot: string | undefined = options.cwd
  return {
    name: 'sanity:source-side-effects',
    tsdownConfigResolved(config) {
      if (
        typeof config.treeshake === 'object' &&
        config.treeshake.moduleSideEffects !== undefined
      ) {
        packageRoot = undefined
        return
      }
      packageRoot = config.pkg?.packageJsonPath
        ? path.dirname(config.pkg.packageJsonPath)
        : (config.cwd ?? options.cwd)
    },
    transform: {
      order: 'pre',
      filter: {id: {exclude: RE_NODE_MODULES}},
      handler(_code, id) {
        if (packageRoot === undefined || !isInside(packageRoot, id)) return undefined
        return {moduleSideEffects: true}
      },
    },
  }
}

/** Whether `id` is a file path inside `dir` (virtual `\0` ids and bare specifiers are not). */
function isInside(dir: string, id: string): boolean {
  if (!path.isAbsolute(id)) return false
  const relative = path.relative(dir, id)
  return (
    relative !== '' &&
    relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  )
}
