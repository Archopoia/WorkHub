import type { Rules } from '../contract'
import { deal } from './dealing'
import { read } from './reading'
import { actOn, arrive, progress, type Action, type Form, type State } from './road'

/**
 * The three ledges: a road for people who come later. On every ledge five places can stop a traveller, and in each
 * of them one of three things that look alike is the bad one. Five people tell where, most of them from hearsay.
 * The player has the right person show it, leaves something where this family will need it, leaves out the rest,
 * and calls the families with a rope.
 *
 * A hidden profile turned into a road: what is to be known is spread over several people, and it is handed on in a
 * few pieces to somebody who was not there. What there is up there and what hands do with it is in road.ts, how a
 * visit is dealt in dealing.ts, what it says about somebody in reading.ts.
 */
export const rules: Rules<Form, State, Action> = {
  deal,
  begin: arrive,
  act: (_, s, a) => actOn(s, a),
  over: (_, s) => s.called,
  progress: (_, s) => progress(s),
  read,
}
