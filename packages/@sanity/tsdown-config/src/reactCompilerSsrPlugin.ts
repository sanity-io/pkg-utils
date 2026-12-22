import {realpathSync} from 'node:fs'
import path from 'node:path'
import type {Rolldown} from 'tsdown'

type TransformHandler = (
  this: unknown,
  code: string,
  id: string,
) => Promise<{code: string} | undefined>

/**
 * What `vite:react-compiler` reads from Vite's `this.environment`: a `server` consumer is what
 * selects `outputMode: 'ssr'` (or no compilation at all without `experimentalSsrTransform`).
 */
const SERVER_ENVIRONMENT = {
  config: {consumer: 'server', command: 'build', build: {sourcemap: true}},
}

/**
 * Runs the React Compiler with `outputMode: 'ssr'` for the `react-server` variant, through
 * `@vitejs/plugin-react`'s `experimentalSsrTransform`.
 *
 * The SSR output is only valid for code that never runs in a browser: it drops effects, refs and
 * DOM event handlers, and inlines initial state. But the `react-server` file isn't always
 * server-only: when it is a `'use client'` boundary, bundlers resolve the client reference to
 * that same file and ship it to the browser. So `'use client'` modules are left uncompiled, and
 * the build fails when a `'use client'` chunk can load a module that the SSR transform changed.
 */
export function reactCompilerSsrPlugin(options: {
  cwd: string
  /** `vite:react-compiler`, with `experimentalSsrTransform` on or off. */
  createCompilerPlugin: (experimentalSsrTransform: boolean) => Rolldown.Plugin
}): Rolldown.Plugin {
  const compiled = options.createCompilerPlugin(true)
  const compile = transformHandler(compiled)
  const lower = transformHandler(options.createCompilerPlugin(false))
  const changedModules = new Set<string>()

  return {
    name: 'sanity:react-compiler-ssr',
    transform: {
      ...(typeof compiled.transform === 'object' && {filter: compiled.transform.filter}),
      async handler(code, id) {
        changedModules.delete(id)
        if (
          code.includes('use client') &&
          hasUseClientDirective(this.parse(code, {lang: sourceLang(id)}))
        ) {
          return undefined
        }
        const context = {
          environment: SERVER_ENVIRONMENT,
          error: (message: string) => this.error(message),
          warn: (message: string) => this.warn(message),
        }
        const [result, lowered] = await Promise.all([
          compile.call(context, code, id),
          lower.call(context, code, id),
        ])
        if (result?.code !== lowered?.code) changedModules.add(id)
        return result
      },
    },
    generateBundle(_outputOptions, bundle) {
      const unsafe = new Set<string>()
      for (const chunk of Object.values(bundle)) {
        if (
          chunk.type !== 'chunk' ||
          !chunk.code.includes('use client') ||
          !hasUseClientDirective(this.parse(chunk.code))
        ) {
          continue
        }
        // A `Set` iterates over the entries added while looping, so this walks every chunk the
        // client boundary can load
        const reachable = new Set([chunk.fileName])
        for (const fileName of reachable) {
          const file = bundle[fileName]
          if (file?.type !== 'chunk') continue
          for (const id of Object.keys(file.modules)) {
            if (changedModules.has(id)) unsafe.add(id)
          }
          for (const imported of [...file.imports, ...file.dynamicImports]) reachable.add(imported)
        }
      }
      if (unsafe.size === 0) return
      const cwd = tryRealpath(options.cwd)
      const files = [...unsafe]
        .map((id) => `  - ${path.relative(cwd, tryRealpath(id)).replaceAll('\\', '/')}`)
        .toSorted()
      this.error(
        [
          "`reactCompiler.experimentalSsrTransform` removes effects, refs and event handlers, but these modules are part of a 'use client' entry of the `react-server` build, which bundlers also load in the browser:",
          ...files,
          "Add 'use client' to these modules to leave them uncompiled in the `react-server` build, or turn `experimentalSsrTransform` off.",
        ].join('\n'),
      )
    },
  }
}

function transformHandler(plugin: Rolldown.Plugin): TransformHandler {
  const {transform} = plugin
  const handler = typeof transform === 'object' ? transform.handler : transform
  if (!handler) throw new Error(`\`${plugin.name}\` has no \`transform\` hook.`)
  // The plugin is Vite's: it only uses the parts of the context that this file provides
  // oxlint-disable-next-line no-unsafe-type-assertion
  return handler as unknown as TransformHandler
}

function sourceLang(id: string): 'ts' | 'tsx' | 'jsx' {
  const [file = id] = id.split('?')
  return /\.[mc]?ts$/.test(file) ? 'ts' : file.endsWith('.tsx') ? 'tsx' : 'jsx'
}

function hasUseClientDirective(program: ReturnType<Rolldown.PluginContext['parse']>): boolean {
  for (const node of program.body) {
    if (node.type !== 'ExpressionStatement' || typeof node.directive !== 'string') return false
    if (node.directive === 'use client') return true
  }
  return false
}

function tryRealpath(filePath: string): string {
  try {
    return realpathSync(filePath)
  } catch {
    return filePath
  }
}
