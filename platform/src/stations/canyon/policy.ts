import type { Rng } from '@/core/rng'
import { ASSUMPTIONS } from '@/science/measure'
import type { Policy, Timed } from '../contract'
import type { Form } from './dealing'
import { chase, type Habit } from './habits'
import { way } from './observables'
import { FOOT, towards, turn, type Exit } from './rock'
import { PRINTS, type Action } from './run'

/** How much what the model takes to stand behind a count here differs from one person to the next. */
const SPREAD = Math.hypot(ASSUMPTIONS.ease, ASSUMPTIONS.knack.ability, ASSUMPTIONS.form.ability)

/**
 * Chooses a way out as somebody does who has seen the rock from above and now stands between its walls. They
 * know more or less well which way leads nearer, lean towards where the kite must be, and would rather not
 * go where they have just been. Nobody is quite sure of anything.
 */
export function person(sense: number, rng: Rng): Habit {
  const clear = Math.exp(0.1 + 0.62 * sense)
  return ({ ways, at, came, goal, least, seen }) => {
    if (at >= FOOT) return ways[0] as Exit
    const pull = ({ slit, to, mouth }: Exit): number =>
      clear * ((least[at] as number) - (least[to] as number)) +
      0.9 * Math.cos((turn(towards(at, goal), mouth) * Math.PI) / 180) -
      0.9 * (seen.get(to) ?? 0) -
      (slit === came ? 0.8 : 0) -
      Math.log(-Math.log(rng.next() + 1e-12))
    return ways.map((exit) => ({ exit, pull: pull(exit) })).reduce((a, b) => (b.pull > a.pull ? b : a)).exit
  }
}

/** Seconds an action takes. Nothing here is ever read from them. */
const SECONDS: Record<Action['do'], number> = { pass: 8, look: 14, take: 9, ahead: 0, sign: 6, out: 20 }
/** The kite flies, somebody looks for as long as they like, and climbs down. */
const LOOKING = 11

export const policy: Policy<Form, Action> = (form, who, rng) => {
  const { record } = chase(form, person(who.behind(way) / SPREAD, rng.fork('ways')), () => rng.chance(0.1))
  // Most people press something into the clay before they take the last piece.
  const print = rng.chance(0.7) ? rng.pick(PRINTS) : null
  const all: Action[] = print ? [...record.slice(0, -1), { do: 'sign', print }, ...record.slice(-1)] : record
  let t = LOOKING
  return all.map((a): Timed<Action> => {
    t += SECONDS[a.do] * Math.exp(rng.normal(0, 0.2) - 0.1 * who.hands)
    const now = { t: Math.round(t * 100) / 100, a }
    if (a.do === 'take') t += LOOKING * Math.exp(rng.normal(0, 0.4))
    return now
  })
}
