/** @public */
export function loadLate(): Promise<typeof import('./late.ts')> {
  return import('./late.ts')
}
