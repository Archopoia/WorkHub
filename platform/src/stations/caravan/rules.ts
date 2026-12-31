import type { Rules } from '../contract'
import { act, begin, type Action, type State } from './course'
import { dealForm, type Form } from './dealing'
import { read } from './reading'

export type { Action, State } from './course'
export type { Form } from './dealing'

/**
 * One Day of Water. Noon carries jars through a valley of cairns and channels. It drinks one at every cairn, every
 * circle of people needs one, and there are never enough: one has to choose where to go. After Plan-a-Day (Holt)
 * with selective delivery. In the first set of rules musicians take some circles along, in the second some have no
 * reeds to drink with.
 */
export const rules: Rules<Form, State, Action> = {
  deal: dealForm,
  begin,
  act,
  over: ({ days }, { day }) => day === days.length,
  progress: ({ days }, { day, walked, given }) => (day + (walked + given) / (days[day]?.jars ?? 1)) / days.length,
  read,
}
