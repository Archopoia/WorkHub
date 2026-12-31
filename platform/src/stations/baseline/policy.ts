import type { Rng } from '@/core/rng'
import type { Presence } from '@/science/people'
import { does, round } from '../common'
import type { Policy, Timed } from '../contract'
import { grip, steady, straight } from './observables'
import { handling, HALTS, possible, rules, winding, type Action, type Form, type Reach, type State, type Thing } from './rules'

/** The practice, which is not recorded, takes about this long, seconds. */
const PRACTICE = 28

/** The last stretch to a thing, and the hands at the end of it, as this person walks and takes hold today. */
function reach(thing: Thing, who: Presence, rng: Rng): Reach {
  const metres = round(thing === 'cup' ? 4 : rng.range(4.9, 5.4))
  const longest = winding(metres)
  return {
    do: 'reach', thing, by: 'feet', straight: metres,
    walked: round(does(who, straight, rng) ? rng.range(metres, longest - 0.05) : rng.range(longest + 0.1, longest + 2)),
    stops: does(who, steady, rng) ? rng.int(0, HALTS) : rng.int(HALTS + 1, HALTS + 3),
    misses: does(who, grip, rng, handling(thing) ?? 1) ? 0 : rng.int(1, 3),
  }
}

/**
 * Goes through the morning as somebody with these hands would. There is nothing to work out here, so nobody
 * does anything in vain. What people decide is the order: most go to the frog first, as Saucer did.
 */
export const policy: Policy<Form, Action> = (form, who, rng) => {
  const record: Timed<Action>[] = []
  const frogFirst = rng.chance(2 / 3)
  let done: State = rules.begin(form)
  let t = PRACTICE
  while (!rules.over(form, done)) {
    const can = possible(form, done)
    const thing = can.find((x) => x.startsWith('back')) ?? (can.includes('frog') && can.includes('great') ? (frogFirst ? 'frog' : 'great') : rng.pick(can))
    t += rng.range(14, 30) * Math.exp(-0.12 * who.hands)
    const a = reach(thing, who, rng)
    record.push({ t: round(t), a })
    done = rules.act(form, done, a, t)
  }
  return record
}
