import type { Rng } from '@/core/rng'
import type { Observable } from '@/science/evidence'
import { logistic } from '@/science/gaussian'
import type { Presence } from '@/science/people'
import type { Policy, Timed } from '../contract'
import type { Load } from './loads'
import { observables } from './observables'
import type { Action, Form } from './rules'

/**
 * How strongly a load of each kind asks for its lamp, to somebody average. Every look adds an error of its own,
 * so what counts are the distances: about two such errors lie between a load that needs a lamp and one that does not.
 */
const CALLS: Record<Load['kind'], number> = { clear: 2.75, sly: 2, half: 0.75, old: 0.75, plain: 0 }
/** Whoever has one deviation more of a skill is called that much louder by what needs a lamp … */
const LOUDER = 0.65
/** … and that much more softly by what only looks like it, or what only the old rule asked for. */
const SOFTER = { half: 0.2, old: 0.35 }
/** Where people draw the line between lighting and leaving, and how far they differ in it. It has nothing to do with skill. */
const LINE = { mean: 1.35, spread: 0.35 }

const NAMES = ['steady', 'close', 'turn'] as const

/** How far the standing behind an observable spreads between people: skill, and everything the model lays beside it. */
const SPREAD: Record<(typeof NAMES)[number], number> = { steady: 1.66, close: 1.58, turn: 1.58 }

/** Who lights what: an impression of every load, somewhat blurred, held against a line of one's own. */
function eye(who: Presence, rng: Rng): (load: Load) => boolean {
  const [steady, close, turn] = NAMES.map((name) => who.behind(observables.find(({ id }) => id === `watch.${name}`) as Observable) / SPREAD[name]) as [number, number, number]
  const line = rng.normal(LINE.mean, LINE.spread)
  const call = ({ kind, counts }: Load): number => {
    if (kind === 'clear') return CALLS.clear + LOUDER * (counts === 'turn' ? turn : steady)
    if (kind === 'sly') return CALLS.sly + LOUDER * close
    if (kind === 'half') return CALLS.half - SOFTER.half * close
    if (kind === 'old') return CALLS.old - SOFTER.old * turn
    return CALLS.plain
  }
  return (load) => call(load) + rng.normal() > line
}

/** Walks both rows at the beast's pace as somebody of known skill would: overlooks, mistakes, lets go of the strap now and then. */
export const policy: Policy<Form, Action> = (form, who: Presence, rng) => {
  const record: Timed<Action>[] = []
  const lights = eye(who, rng.fork('eye'))
  let t = 0
  const act = (a: Action, seconds: number): void => {
    t += seconds
    record.push({ t: Math.round(t * 100) / 100, a })
  }
  const walk = (row: readonly Load[]): void => {
    for (const load of row) {
      if (rng.chance(0.002)) act({ do: 'rest' }, rng.range(3, 25))
      act({ do: 'pass', lit: lights(load) }, load.after)
    }
  }
  walk(form.rows[0])
  if (rng.chance(0.85)) act({ do: 'feed', fire: rng.chance(0.5) ? 0 : 1 }, rng.range(6, 18))
  // Nearly everybody has Whistle's rule after three goes of twelve.
  act({ do: 'turn', clear: rng.chance(logistic(4.5 + who.on('flexibility'))) }, rng.range(75, 130))
  walk(form.rows[1])
  act({ do: 'cross' }, rng.range(20, 40))
  return record
}
