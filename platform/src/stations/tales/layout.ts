import { spotOf, type Frame } from '../shared/scenery'
import { LAMPS, type Side } from './rules'

/** Where everything stands round the evening fire, and what it is called. */

/** The eight lamps go once round the camp; the one of the practice stands on the road (`lamp` −1). */
export const frameOf = (lamp: number): Frame => (lamp < 0 ? { x: 0, z: 12, a: 0 } : { x: 0, z: 0, a: ((lamp + 0.5) / LAMPS) * Math.PI * 2 })

/** Metres from the middle: the post, the slack end of its rope, the two people, the sticks beside them, and where one sees them from behind. */
export const POST = 17.4
export const ROPE = 19.4
export const HAUL = 2.2
export const PERSON = 13.4
export const STICK = 14.2
export const BEHIND = 11.9
/** To the side of the middle line. */
export const APART = 2.7
export const LOOSE = 4.1
export const THING = { out: 20.6, side: 4.4 }

/** Left is on the left of whoever stands at the rope. */
export const sign = (side: Side): 1 | -1 => (side === 0 ? -1 : 1)
export const personSpot = (lamp: number, side: Side): [number, number] => spotOf(frameOf(lamp), PERSON, sign(side) * APART)
export const stickSpot = (lamp: number, side: Side): [number, number] => spotOf(frameOf(lamp), STICK, sign(side) * LOOSE)
export const behindSpot = (lamp: number, side: Side): [number, number] => spotOf(frameOf(lamp), BEHIND - 0.5, sign(side) * APART)
export const thingSpot = (lamp: number): [number, number] => spotOf(frameOf(lamp), THING.out, THING.side)
/** Somebody carrying something sets off from here along the line of the two people. */
export const TRUNK = 1.5

export const ID = {
  rope: (lamp: number) => `rope${lamp}`,
  person: (lamp: number, side: Side) => `person${lamp}.${side}`,
  stick: (lamp: number, side: Side) => `stick${lamp}.${side}`,
  trunk: (lamp: number, side: Side) => `trunk${lamp}.${side}`,
  thing: (lamp: number) => `thing${lamp}`,
  bench: 'bench',
  low: 'bench.low',
  snuffer: 'snuffer',
}
