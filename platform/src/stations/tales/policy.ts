import type { Rng } from '@/core/rng'
import { logistic } from '@/science/gaussian'
import type { Presence } from '@/science/people'
import { does } from '../common'
import type { Policy, Timed } from '../contract'
import { hand, unasked } from './observables'
import { LAMPS, LEVEL, rules, SIDES, type Action, type Form, type Person, type Side, type State } from './rules'

/** What somebody goes by who does not find out: whoever calls, their own habit of helping or of leaving be, or nothing at all. */
type Habit = 'calls' | 'gives' | 'leaves' | 'any'

/**
 * Goes round the camp as somebody of known skill would. Whoever cares to look closely finds out who is stuck,
 * from the rope, from behind or by a touch of the sleeve. Others go round and make do with a cloth, or do
 * not go round at all, and then they go by something that has nothing to do with it.
 */
export const policy: Policy<Form, Action> = (form, who: Presence, rng) => {
  const record: Timed<Action>[] = []
  let s: State = rules.begin(form)
  let t = 4
  const act = (a: Action, seconds: number): void => {
    t += seconds * Math.exp(rng.normal(0, 0.3)) * Math.exp(-0.12 * who.hands)
    record.push({ t: Math.round(t * 100) / 100, a })
    s = rules.act(form, s, a, t)
  }
  const habit: Habit = rng.pick(['calls', 'gives', 'leaves', 'any'])
  const starts = rng.pick(SIDES)
  // Some cannot walk past a bench that squirts. It costs a moment and counts for nothing.
  const bench = rng.chance(0.4) ? rng.int(0, LAMPS - 1) : null

  form.lamps.forEach((pair, lamp) => {
    // Now and then somebody dawdles for so long that the camp goes on without them.
    const dawdles = rng.chance(0.015)
    act({ do: dawdles ? 'wait' : 'light', lamp }, dawdles ? 80 : 12)
    if (!rng.chance(0.03)) act({ do: 'pass', thing: lamp }, 1.6)
    for (const side of starts === 0 ? SIDES : SIDES.toReversed()) visit(pair[side], lamp, side, who, habit, act, rng)
    if (s.fate[lamp] !== 'unseen') tidy(form, lamp, who, act, rng)
    if (lamp === bench) act({ do: 'sit' }, 12)
  })
  act({ do: 'come' }, 14)
  return record
}

/** Meets one of the two under a lamp, finds out or does not, and gives a hand or lets them be. */
function visit(person: Person, lamp: number, who: Side, somebody: Presence, habit: Habit, act: (a: Action, seconds: number) => void, rng: Rng): void {
  const { slope, difficulty } = hand.start
  const findsOut = rng.chance(logistic(slope * (somebody.behind(hand) - (difficulty[LEVEL[person.view] - 1] ?? 0))))
  // Behind a cloth on both sides there is nothing to see, but one has to go there to know it.
  const goesRound = person.view === 'turned' ? findsOut && rng.chance(0.6) : person.view === 'covered' && rng.chance(0.5)
  const asks = findsOut && !goesRound ? person.view !== 'open' || rng.chance(0.15) : findsOut && person.view === 'covered'
  if (goesRound) act({ do: 'look', lamp, who }, 4)
  if (asks) act({ do: 'ask', lamp, who }, 4)
  const gives = findsOut ? person.stuck : habit === 'calls' ? person.calls : habit === 'any' ? rng.chance(0.5) : habit === 'gives'
  if (gives) act({ do: 'hand', lamp, who }, 5)
}

/** Deals with what lies beside the rope, or passes it by. One in twenty changes their mind and puts it back, or tries it and lets it be. */
function tidy({ things }: Form, thing: number, who: Presence, act: (a: Action, seconds: number) => void, rng: Rng): void {
  const mends = does(who, unasked, rng) === things[thing]?.wrong
  const wavers = rng.chance(0.05)
  if (mends || wavers) act({ do: 'mend', thing, on: true }, 4)
  if (wavers) act({ do: 'mend', thing, on: false }, 3)
  if (mends && wavers) act({ do: 'mend', thing, on: true }, 3)
}
