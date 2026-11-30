/** @public */
export function loadLazy(): Promise<typeof import('./lazy.ts')> {
  return import('./lazy.ts')
}
