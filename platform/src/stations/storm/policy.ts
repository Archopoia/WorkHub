import type { Rng } from '@/core/rng'
import type { Observable } from '@/science/evidence'
import { logistic } from '@/science/gaussian'
import type { Presence } from '@/science/people'
import { headStart, round } from '../common'
import type { Policy } from '../contract'
import type { Action, Part } from './camp'
import { RUN, type Open } from './cost'
import type { Form } from './dealing'
import { MOST_HALTS } from './layout'
import { observables } from './observables'
import { bestOf, ONE_EYED, perform, type OneEyed, type Worker } from './ways'

const [before, wind] = observables as readonly [Observable, Observable]

/** What somebody goes by who looks at one thing only, and how often: what is most, what looks easy or urgent, what is near, what is old or new. */
const HABITS: readonly [raised: Partial<Record<OneEyed, number>>, climbing: Partial<Record<OneEyed, number>>] = [
  { 'most baskets': 3, lowest: 3, nearest: 2, 'longest up': 1, newest: 1 },
  { 'most baskets': 3, highest: 3, nearest: 2, 'longest up': 1, newest: 1 },
]

/** Nobody takes a pile for more than any pile can be, nor a reed for longer. */
const MOST_BASKETS = 6
const MOST_JOINTS = 9
/** Metres a second below which nobody walks who wants to get there. */
const STROLL = 2.5
/** Seconds of the road, the practice and the first bowl. */
const BEFORE = 110

/**
 * Plays as somebody of known standing would. Nobody draws lots for the right hat: they overlook some, take a
 * pile or a reed for a little more or less than it is, and now and then go by one thing and forget the other.
 * What comes of it is up to the camp.
 */
export const policy: Policy<Form, Action> = (form, who, rng) => {
  const habits = Object.entries(HABITS[form.climbing ? 1 : 0]) as [OneEyed, number][]
  const [habit] = habits[rng.weighted(habits.map(([, often]) => often))] as [OneEyed, number]
  const pace = Math.min(RUN, Math.max(STROLL, rng.normal(5.2, 0.6) + 0.3 * who.hands))
  const worker = (part: Part): Worker => somebody(rng, part.wind, standingOf(who, part.wind, form.parts.indexOf(part)), habit, pace)
  return perform(form.parts, worker, { from: BEFORE * Math.exp(rng.normal(0, 0.15)) }).map(({ t, a }) => ({ t: round(t), a: a.do === 'take' && a.pace ? { ...a, pace: round(a.pace) } : a }))
}

const standingOf = (who: Presence, windy: boolean, i: number): number => (windy ? who.behind(wind) : who.behind(before) + headStart(who, i))

function somebody(rng: Rng, windy: boolean, standing: number, habit: OneEyed, pace: number): Worker {
  const sees = logistic(1.6 + 0.9 * standing)
  const weighs = logistic(1.1 + 1.2 * standing)
  const miscounts = 0.12 * Math.exp(-0.5 * standing)
  const about = (n: number, most: number): number => (rng.chance(miscounts) ? Math.min(most, Math.max(1, n + rng.pick([-1, 1]))) : n)
  const taken = (x: Open): Open => ({ ...x, baskets: about(x.baskets, MOST_BASKETS), ...(x.joints === null ? { halts: about(x.halts, MOST_HALTS) } : { joints: about(x.joints, MOST_JOINTS) }) })
  return {
    pace: () => Math.max(STROLL, rng.normal(pace, 0.35)),
    look: () => 1.6 * Math.exp(rng.normal(0, 0.45)),
    notices: () => rng.chance(sees),
    choose: (sight) => {
      const seen = sight.open.filter((x) => x.hat === sight.hands || rng.chance(sees))
      const view = { ...sight, open: (seen.length > 0 ? seen : sight.open).map(taken) }
      return rng.chance(weighs) ? bestOf(view, windy ? pace : null) : ONE_EYED[habit](view)
    },
  }
}
