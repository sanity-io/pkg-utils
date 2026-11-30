import {shared} from './shared.ts'
// oxlint-disable-next-line no-unassigned-import
import './a.css'

/** @public */
export function a(): string {
  return shared().name
}

/** @public */
export function loadDominated(): Promise<typeof import('./dominated.ts')> {
  return import('./dominated.ts')
}
