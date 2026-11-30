import {tableClassName} from './table.ts'

export function getSelectedPerspective(): string {
  return `perspective:${tableClassName}`
}
