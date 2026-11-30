import {level} from './global.ts'
import {table} from './table.ts'

/** @public */
export function a(): string {
  return `${level}:${table()}`
}

/** @public */
export async function loadLazy(): Promise<string> {
  const {lazy} = await import('./lazy.ts')
  return lazy()
}
