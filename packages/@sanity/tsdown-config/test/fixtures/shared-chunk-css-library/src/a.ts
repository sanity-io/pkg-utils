import {buttonClassName} from './button.ts'
import {getSelectedPerspective} from './perspective.ts'

/** @public */
export function a(): string {
  return `${buttonClassName}:${getSelectedPerspective()}`
}
