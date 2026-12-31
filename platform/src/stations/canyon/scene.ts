import { createRng } from '@/core/rng'
import type { Text } from '@/i18n/text'
import { PRACTICE_GOES } from '../common'
import type { Form } from './dealing'
import { FOOT, FRONT } from './rock'
import { act, begun, goAhead, legNow, walkNow, type Action, type Run, type State } from './run'
import { BOAT, DRAWERS, EXTRAS, FLIGHTS, GARMENTS, LAST_FLIGHT, NIGHTSHIRT, THINGS, type Piece, type Thing } from './story'

/** What the landscape and the page without one share: what stands in which hall, which piece comes off when, and the practice. */

/** What stands in every hall of a rock, by the number of the hall. */
export function thingsOf(seed: number, { halls }: Pick<Form, 'halls'>): ReadonlyMap<number, Thing> {
  const others = createRng(seed).fork('things').shuffle(THINGS)
  return new Map(halls.map((hall) => [hall, hall === FRONT ? BOAT : (others.pop() as Thing)]))
}

/** The washing from the lowest piece to the last: three for the practice and one for every leg. */
export function washingOf(seed: number, { legs }: Pick<Form, 'legs'>): readonly Piece[] {
  const garments = createRng(seed).fork('washing').shuffle(GARMENTS)
  return [NIGHTSHIRT, ...garments, ...EXTRAS.slice(0, legs.length + 1 - garments.length), DRAWERS]
}

/** What is new when the kite flies to the pole of a leg, by the number of the leg. */
export const flight = ({ legs }: Pick<Form, 'legs'>, leg: number): Text => (leg === legs.length - 1 ? LAST_FLIGHT : (FLIGHTS[leg] as Text))

/** The practice in the same rock: through the straight slit to the first piece of one's own, then round the first bend. It begins behind the front slit. */
export const lesson = ({ slits, practice: [, second, third] }: Form): Run => ({ slits, legs: [second, third].map((to) => ({ to, kind: 'near' })) })

/** The practice is played by the same rules, but every hall without a kite costs a go, and with the last one the river goes ahead. */
export function practise(form: Run, s: State, a: Action): State {
  const next = act(form, s, a)
  if (next === s || next.over) return next
  const astray = walkNow(next).passes.filter(({ to }) => to < FOOT && to !== legNow(form, next).to).length
  return astray < PRACTICE_GOES ? next : goAhead(form, next)
}

/** The practice as somebody walks it who has been here before: no turning, no go lost. */
export function walkedThrough(form: Form): State {
  const [, second, third] = form.practice
  const way: Action[] = [{ do: 'pass', slit: 0, to: second }, { do: 'take' }, { do: 'pass', slit: 1, to: third }, { do: 'take' }]
  return way.reduce((s, a) => practise(lesson(form), s, a), begun(FRONT))
}
