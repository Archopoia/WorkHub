import type { Rules } from '../contract'
import { actOn, arrive, type Action, type Camp, type State } from './camp'
import { deal, type Form } from './dealing'
import { RING } from './layout'
import { read } from './reading'

/**
 * The Ten Hats. Several hats lose at once what a camp lives on, each as much and with as much work as it
 * shows, more come up, and there is one pair of hands. What hands and wind do is in camp.ts, what a choice
 * costs in cost.ts, how a visit is dealt in dealing.ts, and what it says about somebody in reading.ts.
 */
export type { Form } from './dealing'
export * from './camp'

/** Share of a camp's hats that need nobody any more. */
const settled = (c: Camp | undefined): number => (c ? 1 - c.left / RING : 0)

export const rules: Rules<Form, State, Action> = {
  deal,
  begin: (form) => arrive(form.parts),
  act: (form, s, a) => actOn(form.parts, s, a),
  over: (form, s) => s.at === form.parts.length,
  progress: (form, s) => (s.at + settled(s.camps[s.at])) / form.parts.length,
  read,
}
