import path from 'node:path'
import type {ApiReportEntry} from '@sanity/tsdown-config/tsdoc'
import type {BuildContext} from './core/contexts/buildContext.ts'

/** The declaration API reports are generated from for each exported subpath. */
export async function apiReportEntries(ctx: BuildContext): Promise<ApiReportEntry[]> {
  // Lazy: keeps API Extractor out of builds that don't use API reports.
  const {canonicalDeclaration} = await import('@sanity/tsdown-config/tsdoc')
  const entries: ApiReportEntry[] = []
  for (const [exportPath, exp] of Object.entries(ctx.exports ?? {})) {
    if (!exp._exported) continue
    const declaration = canonicalDeclaration(exp)
    if (declaration) entries.push({exportPath, dtsFile: path.resolve(ctx.cwd, declaration)})
  }
  return entries
}

/** `./dist/index.js` → `./dist/index.d.ts` (`.mjs` → `.d.mts`, `.cjs` → `.d.cts`). */
export function jsFileToDts(file: string): string | undefined {
  if (/\.d\.[mc]?ts$/.test(file)) return file
  if (file.endsWith('.mjs')) return file.replace(/\.mjs$/, '.d.mts')
  if (file.endsWith('.cjs')) return file.replace(/\.cjs$/, '.d.cts')
  if (file.endsWith('.js')) return file.replace(/\.js$/, '.d.ts')
  return undefined
}
