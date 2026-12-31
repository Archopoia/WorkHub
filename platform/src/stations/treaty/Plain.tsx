import type { PlainProps } from '../contract'
import type { Form } from './dealing'
import type { Action, State } from './rules'

export function Plain(_: PlainProps<Form, State, Action>): React.ReactElement {
  return <p />
}
