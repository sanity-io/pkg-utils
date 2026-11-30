import {type Foo} from './x.ts'

/** @public */
export function a(foo: Foo): string {
  return foo.name
}
