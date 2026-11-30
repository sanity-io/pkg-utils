import {b} from './b.ts'
// oxlint-disable-next-line no-unassigned-import
import 'dummy-side-effects/side-effect-late.css'

export function late(): string {
  return b()
}
