import {shared} from './shared.ts'
// oxlint-disable-next-line no-unassigned-import
import 'dummy-side-effects/own.css'

/** @public */
export function a(): string {
  return shared()
}
