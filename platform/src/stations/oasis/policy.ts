import type { Rng } from '@/core/rng'
import { logistic } from '@/science/gaussian'
import type { Presence } from '@/science/people'
import { does, headStart } from '../common'
import type { Policy, Timed } from '../contract'
import { guestsIn, held, HOLLOWS, MIDDLE, MOONS, RIPENS, seated, within, type Life, type Look } from './moons'
import { need } from './observables'
import { rules, type Action, type Form, type State } from './rules'

/** How somebody counts in one life. */
interface Habits {
  /** Weight of what grows in the other rows against what hangs on the plait, 0 to 1. At the beer game it was about a third. */
  minds: number
  /** Plants for the guests beside a row, and reckons with those beside the others. */
  hosts: boolean
  /** Melons that should hang on the plait: the middle of what is within reach, or less or more for whoever keeps no reserve. */
  aims: number
  /** Changes nothing until hands reach in vain or goats get at the plait. */
  late: boolean
}

/** Share of a gap that is closed at a time. */
const CLOSES = 0.8
/** Melons somebody is out by, give or take. */
const BLUR = 0.8

/** The number somebody comes to, with the stools they have in mind. */
function reckon(l: Life, { t, plait, way }: Look, stools: number, { minds, hosts, aims, late }: Habits, rng: Rng): number {
  const eat = (moon: number): number => stools + guestsIn(l, hosts ? moon : t)
  const growing = way.reduce((n, ripe) => n + ripe, 0)
  const eaten = way.reduce((n, _, k) => n + eat(t + 1 + k), 0)
  const closes = late && within(plait) ? 0 : CLOSES
  return eat(t + RIPENS) + closes * (aims - plait - minds * (growing - eaten)) + rng.normal(0, BLUR)
}

/** Whoever understands slow things minds the rows. Whoever makes supplies last knows for whom they plant, keeps a reserve, and acts before it runs out. */
function habitsOf(who: Presence, life: number, rng: Rng): Habits {
  const systems = who.on('systems') + headStart(who, life)
  const resources = who.on('resources') + headStart(who, life)
  return {
    minds: logistic(systems - 0.3),
    hosts: rng.chance(logistic(0.4 + 1.1 * resources)),
    aims: MIDDLE + (rng.chance(logistic(0.3 + 1.1 * resources)) ? 0 : rng.pick([-1, 1])),
    late: rng.chance(logistic(-1 - 1.3 * resources)),
  }
}

/**
 * Plays the garden as somebody of known skill would: they give what is growing more or less of its weight,
 * plant for guests or forget them, aim for the middle or for what just does, act in time or too late, take
 * a while to notice a new stool, miscount, and now and then plant whatever comes to mind.
 */
export const policy: Policy<Form, Action> = (form, who, rng) => {
  const record: Timed<Action>[] = []
  let s: State = rules.begin(form)
  let t = 5
  const pause = (mean: number): number => mean * Math.exp(rng.normal(0, 0.35)) * Math.exp(-0.12 * who.hands)
  const act = (a: Action, seconds: number): void => {
    t += pause(seconds)
    const at = Math.round(t * 100) / 100
    const next = rules.act(form, s, a, at)
    if (next !== s) record.push({ t: at, a })
    s = next
  }
  // Half of all people send the small hard melon down once, from wherever they happen to stand.
  const toy = rng.chance(0.5) ? rng.int(0, form.lives.length * MOONS - 1) : -1
  form.lives.forEach((life, i) => {
    const habits = habitsOf(who, i, rng)
    const quick = logistic(0.6 + 1.2 * who.on('flexibility'))
    const passes = rng.int(0, RIPENS - 1)
    let stools = life.people
    for (let moon = 0; moon < MOONS; moon++) {
      if (life.thing && moon === passes) {
        act({ do: 'pass' }, 4)
        if (does(who, need, rng) === life.thing.wrong) act({ do: 'mend', on: true }, 5)
      }
      if (i * MOONS + moon === toy) act({ do: 'roll', row: moon % RIPENS }, 4)
      if (rng.chance(quick)) stools = seated(life, moon)
      const n = rng.chance(0.05) ? rng.int(0, HOLLOWS) : held(Math.round(reckon(life, s, stools, habits, rng)))
      // The barrow is easily pushed one halt too far.
      if (n < HOLLOWS && rng.chance(0.15)) act({ do: 'plant', count: n + 1 }, 8)
      act({ do: 'plant', count: n }, 9)
      act({ do: 'moon' }, 9)
    }
  })
  return record
}
