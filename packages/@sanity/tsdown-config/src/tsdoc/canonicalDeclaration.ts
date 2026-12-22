const RE_JS_FILE = /\.(m?js|cjs)$/

/** `./dist/index.js` → `./dist/index.d.ts` (`.mjs` → `.d.mts`, `.cjs` → `.d.cts`). */
export function toDtsFile(file: string): string {
  return file.replace(RE_JS_FILE, (extension) =>
    extension === '.mjs' ? '.d.mts' : extension === '.cjs' ? '.d.cts' : '.d.ts',
  )
}

/**
 * The declaration an API report is generated from for one `package.json#exports` value: the
 * `types` condition, else `import`, `default` or `require`, in that order, with a JavaScript
 * file mapped to its declaration file. Nested conditions are followed.
 */
export function canonicalDeclaration(exportValue: unknown): string | undefined {
  if (typeof exportValue === 'string') return toDtsFile(exportValue)
  if (!exportValue || typeof exportValue !== 'object') return undefined
  const conditions = new Map(Object.entries(exportValue))
  for (const condition of ['types', 'import', 'default', 'require']) {
    if (conditions.has(condition)) return canonicalDeclaration(conditions.get(condition))
  }
  return undefined
}
