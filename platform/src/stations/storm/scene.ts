import { createRng, type Rng } from '@/core/rng'
import type { Text } from '@/i18n/text'
import { PRACTICE_GOES } from '../common'
import { actOn, arrive, type Action, type Camp, type Hat, type Part } from './camp'
import { CLIMBING_HALTS } from './dealing'
import { RING } from './layout'
import { BETWEEN } from './story'

/** What the camp and the page without a world share: what Sponge shows, the rounds of the practice, and who says something afterwards. */

/** A few hats by the stairs in still air. All others sit from the first moment to the last. */
export interface Round {
  part: Part
  /** The hats in the order in which least is lost. */
  order: readonly number[]
}

/** Baskets, and halts to haul or, where hats climb, joints left. */
type Spec = readonly [baskets: number, need: number]

/** Where the hats of the practice stand, those nearest to the stairs first. */
const BY_THE_STAIRS = [0, 9, 1, 8]

/** Sponge's own hat, and the one beside it. */
const SHOWN: readonly [raised: readonly Spec[], climbing: readonly Spec[]] = [
  [[1, 3], [3, 1]],
  [[4, 4], [2, 3]],
]
/** One hat for the traveller alone. */
const FIRST: readonly [raised: Spec, climbing: Spec] = [[2, 2], [2, 6]]
/** Two rounds that each differ in one thing only: what is lost, and what takes time or runs out. The order that loses least comes first. */
const PROOF: readonly [raised: readonly Spec[][], climbing: readonly Spec[][]] = [
  [[[5, 1], [3, 1], [1, 1]], [[3, 1], [3, 2], [3, 4]]],
  [[[5, 5], [4, 5], [1, 5], [1, 5]], [[3, 2], [3, 5], [3, 8]]],
]

export interface Practice {
  shown: Round
  first: Round
  /** Two rounds for every go. Which hat gets what is dealt anew each time. */
  goes: ReadonlyArray<readonly Round[]>
}

export function practiceOf(climbing: boolean, seed: number): Practice {
  const set = climbing ? 1 : 0
  const rng = createRng(seed).fork('practice')
  return {
    shown: roundOf(climbing, SHOWN[set], BY_THE_STAIRS, rng),
    first: roundOf(climbing, [FIRST[set]], BY_THE_STAIRS, rng),
    goes: Array.from({ length: PRACTICE_GOES }, () => PROOF[set].map((specs) => roundOf(climbing, specs, rng.shuffle(BY_THE_STAIRS.slice(0, specs.length)), rng))),
  }
}

function roundOf(climbing: boolean, specs: readonly Spec[], places: readonly number[], rng: Rng): Round {
  const order = places.slice(0, specs.length)
  const goods = rng.shuffle(Array.from({ length: RING }, (_, i) => i))
  const hats = goods.map((g, hat): Hat => {
    const [baskets, need] = specs[order.indexOf(hat)] ?? [1, 0]
    return { goods: g, baskets, halts: climbing && need > 0 ? CLIMBING_HALTS : need, joints: climbing ? need : null, at: 0 }
  })
  return { part: { kind: 'plain', wind: false, hats }, order }
}

/** What Sponge does before anybody else has a turn, with the hats of `shown`. */
export function shownBy({ order: [own = 0, beside = 0] }: Round, climbing: boolean): Action[] {
  const pull: Action = { do: 'halt' }
  const at = (hat: number): Action => ({ do: 'take', hat, pace: null })
  return [{ do: 'start', wind: false }, at(own), pull, pull, ...(climbing ? [pull] : ([{ do: 'leave' }, at(beside), pull, at(own), pull] as const))]
}

/** A round done in the plain order: each hat hauled down to its peg before the next, whatever has flown by then left out. */
export function inOrder({ part, order }: Round): Action[] {
  return [{ do: 'start', wind: false }, ...order.flatMap((hat): Action[] => [{ do: 'take', hat, pace: null }, ...Array.from({ length: (part.hats[hat] as Hat).halts }, (): Action => ({ do: 'halt' }))])]
}

export function playOut(part: Part, actions: readonly Action[]): Camp {
  return actions.reduce((s, a) => actOn([part], s, a), arrive([part])).camps[0] as Camp
}

/** The least that can be lost in a round. Whoever loses no more has seen what it is about. */
export function leastOf(round: Round): number {
  return playOut(round.part, inOrder(round)).lost
}

/** Who says something between two bowls, always somebody else. */
export function betweenBowls(seed: number): ReadonlyArray<{ who: Text; line: Text }> {
  return createRng(seed).fork('hedge').shuffle([...BETWEEN])
}
