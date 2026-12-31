import type { Camp, Halt, Thing } from './elders'
import type { Action, State } from './rules'

/**
 * A ford in metres; all three are alike, and the practice is the same with its first two things. The carpet is
 * the origin, x runs from the potters to the weavers, z grows towards the road. The landscape builds it, and
 * synthetic people walk it, so that their records take as long as a visit does.
 */
export type Spot = readonly [x: number, z: number]

/** Middle lines of the ruts, for trough, pen, raft and sweep. */
export const LANES = [-3.6, -6.4, -9.2, -12] as const
/** From one hollow to the next. */
export const PITCH = 2.5
/** From the middle of a sledge to the board at either end, where cups are set down. */
export const REACH = 1.9
/** How far in front of a sledge one stands to haul it. */
const BAR = 1.1
export const TRAY: Spot = [0, -0.9]
export const CUSHIONS: readonly [Spot, Spot] = [[-1.8, -0.4], [1.8, -0.4]]
/** Where Spout sets down the traveller's own cup. */
export const OWN: Spot = [0, 1]

/** Metres a second, for the traveller and for the elders. */
const PACE = 3
/** Seconds for taking a cup or setting it down, and for taking hold of a sledge and letting go of it. */
const CUP = 2
const GRIP = 2.5
/** Seconds to haul a sledge out of one hollow into the next. */
const HAUL = 1.1
/** Seconds an elder takes to get up, always the same. */
const RISE = 1.2
/** Seconds to drink and to look: back at the other thing, or from the carpet along all four, and then to sit down or walk off. */
const DRINK = { thing: 2.2, carpet: 5 } as const
/** Seconds until the first two stand at the things: both pull at all four while Spout unrolls the carpet and fills the cups. */
export const OPENING = 16
/** Seconds from the last cup until the next two stand there: a bucket is carried to the trough, somebody hums, and further up two people are already pulling. */
export const BETWEEN = 24

export const hollow = (halt: Halt): number => (halt - 2) * PITCH
/** The end of a thing that belongs to a camp. */
export const endOf = (camp: Camp, thing: Thing, halts: readonly Halt[]): Spot => [hollow(halts[thing] as Halt) + (camp === 0 ? -REACH : REACH), LANES[thing]]

const walk = (from: Spot, to: Spot): number => Math.hypot(from[0] - to[0], from[1] - to[1]) / PACE
/** Seconds to fetch a cup from the tray and set it down somewhere. */
const fetch = (from: Spot, to: Spot): number => walk(from, TRAY) + CUP + walk(TRAY, to) + CUP

/** Seconds an action takes from where somebody stands, and where they stand afterwards. */
export function takes(s: State, a: Action, from: Spot): { seconds: number; to: Spot } {
  /** Seconds until an elder has come to a cup from the thing they are at. */
  const comes = (camp: Camp, to: Spot): number => RISE + walk(endOf(camp, s.stands[camp] as Thing, s.halts), to)
  switch (a.do) {
    case 'cup': {
      const to = endOf(a.camp, a.thing, s.halts)
      return { seconds: fetch(from, to) + comes(a.camp, to) + DRINK.thing, to }
    }
    case 'set': {
      const bar = (halt: Halt): Spot => [hollow(halt), LANES[a.thing] + BAR]
      const now = s.halts[a.thing] as Halt
      return { seconds: walk(from, bar(now)) + GRIP + HAUL * Math.abs(a.halt - now), to: bar(a.halt) }
    }
    case 'meet': {
      // The left elder is on the way while the right cup is being fetched.
      const [left, right] = CUSHIONS
      return { seconds: fetch(from, left) + Math.max(comes(0, left), fetch(left, right) + comes(1, right)) + DRINK.carpet, to: right }
    }
    case 'last':
      return { seconds: walk(from, OWN) + CUP, to: OWN }
  }
}
