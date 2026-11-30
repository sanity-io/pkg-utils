import {shared} from './shared.ts'
// oxlint-disable-next-line no-unassigned-import
import 'dummy-side-effects/side-effect-lazy.css'

export function lazy(): string {
  return shared().name
}
