/** @public */
export function loadShared(): Promise<typeof import('./shared.ts')> {
  return import('./shared.ts')
}
