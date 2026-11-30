import {shared} from './shared.ts'

/** @public */
export function b(): string {
  return shared().name
}
