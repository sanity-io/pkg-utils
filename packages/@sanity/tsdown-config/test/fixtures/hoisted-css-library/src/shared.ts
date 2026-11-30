// oxlint-disable-next-line no-unassigned-import
import 'dummy-side-effects/styles.css'

export interface Shared {
  name: string
}

export function shared(): Shared {
  return {name: 'shared'}
}
