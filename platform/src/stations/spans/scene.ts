import { createRng } from '@/core/rng'
import type { Text } from '@/i18n/text'
import { BREATH, laying, surfacing, tying, watering, type Where } from './layout'
import type { Span } from './piles'
import type { Action, Bay, Form, State } from './rules'
import { FINDS } from './story'

/** What the landscape and the page without a world share: the practice, what lies where, and what time an act takes. */

/** The two ways over the first crack: Hook gets onto his pile and leaves the rest, the other is the traveller's. */
export interface Lesson {
  hook: Span
  yours: Span
}

/** Decimetres from the near edge of the first crack to its piles, and between them. */
const OUT = 29
const BESIDE = 21

const three = (sound: number): Span => ({ set: 'old', rows: [{ piles: [[-BESIDE, OUT], [0, OUT], [BESIDE, OUT]], reach: [0, 1, 2], sound }] })
const one = (side: -1 | 1, need: number): Span => ({ set: 'leaning', rows: [{ at: [0, OUT], side, need }] })

/** The practice, the same for everybody: one for old piles, one for leaning ones. */
export const LESSONS: readonly [Lesson, Lesson] = [
  { hook: three(0), yours: three(2) },
  { hook: one(-1, 2), yours: one(1, 1) },
]

/** What the willows of a bay cover, in the order in which they come to stand. */
export function findsOf(seed: number, bay: number): Text[] {
  return createRng(seed).fork(`willows ${bay}`).shuffle([...FINDS])
}

/** Whether the pots are named before the gutters in this bay, wherever the two have to be named in a row. */
export function potsFirst(seed: number, bay: number): boolean {
  return createRng(seed).fork(`order ${bay}`).chance(0.5)
}

/** On foot people also look about and miss a turn. With this the same decisions take as long on paper. */
const DAWDLING = 1.1

/**
 * What an act costs on paper, in seconds of the cloud's breath, and where it leaves somebody. There the act comes
 * first and its time afterwards, so that nothing somebody has decided gets lost.
 */
export function costs(form: Form, before: State, a: Action, after: State, from: Where): { seconds: number; where: Where } {
  const { span } = form.bays[before.bay] as Bay
  const { site } = before
  const takes = (seconds: number, where: Where): { seconds: number; where: Where } => ({ seconds: DAWDLING * seconds, where })
  switch (a.do) {
    case 'stand': {
      const out = laying(span, site, a.pile, from)
      return after.site.gold > site.gold ? takes(out, 'out') : takes(out + surfacing(span, site, a.pile), 'landing')
    }
    case 'rope':
      return takes(tying(span, site, a.left > (site.rows[site.gold]?.left ?? 0) ? -1 : 1, from), 'out')
    case 'pot':
      return takes(watering(span, site, before.logs[before.bay]?.pots ?? 0, from), 'net')
    default:
      return { seconds: 0, where: from }
  }
}

/** How many steps the cloud climbs between two seconds of its breath. */
export function climbed(from: number, to: number): number {
  return Math.floor(to / BREATH) - Math.floor(from / BREATH)
}
