/**
 * The plan of the camp in metres, without a picture. An angle of 0 looks from the well down the stairs to
 * the road, x = r sin a and z = r cos a. The rules need it as well: in the wind a way costs time.
 */

/** Hats on the ring round the well. The number of a hat is its place, the first one to the right of the stairs. */
export const RING = 10
/** Most halts a loop can lie away from its peg. */
export const MOST_HALTS = 6

/** Radius of the pegs, and how much further in a loop lies for every halt still to be hauled. */
const PEGS = 12
const HALT = 0.6
/** Nobody gets closer to the well than this: there the sandbags begin. */
const WALL = 7.6
/** The free place on the edge of the cloth, where the bowl is emptied, and the gap in the sandbags in front of it. */
const SEAT = 4.6
const GAP = 8

const STEP = (2 * Math.PI) / RING
const DEGREE = Math.PI / 180

/** Where a hat stands, and where its peg stands: five degrees further on, so that nobody stands behind their own hat. */
export const hatAngle = (hat: number): number => 18 * DEGREE + STEP * hat
export const pegAngle = (hat: number): number => 23 * DEGREE + STEP * hat

/** Radius at which a loop lies with so many halts to go. */
export const loopRadius = (halts: number): number => PEGS - HALT * halts

/** Where the feet are: at the loop of a hat with so many halts to go. Null is the bowl. */
export interface Here {
  hat: number
  halts: number
}

/** The shortest line between two points that stays outside the sandbags. */
function around(r1: number, a1: number, r2: number, a2: number): number {
  const apart = Math.abs(a1 - a2) % (2 * Math.PI)
  const angle = Math.min(apart, 2 * Math.PI - apart)
  const [b1, b2] = [Math.acos(WALL / r1), Math.acos(WALL / r2)]
  if (angle <= b1 + b2) return Math.sqrt(Math.max(0, r1 * r1 + r2 * r2 - 2 * r1 * r2 * Math.cos(angle)))
  return Math.sqrt(r1 * r1 - WALL * WALL) + Math.sqrt(r2 * r2 - WALL * WALL) + WALL * (angle - b1 - b2)
}

const SIZE = MOST_HALTS + 1
const table = (width: number, metres: (i: number, halts: number) => number): Float64Array => Float64Array.from({ length: width * SIZE }, (_, n) => metres(Math.floor(n / SIZE), n % SIZE))

const FROM_BOWL = table(RING, (hat, halts) => GAP - SEAT + around(GAP, 0, loopRadius(halts), pegAngle(hat)))
/** From a loop with so many halts to go to one so many places further on. */
const FROM_LOOP = table(RING * SIZE, (n, halts) => around(loopRadius(n % SIZE), 0, loopRadius(halts), STEP * Math.floor(n / SIZE)))

/** Metres on foot to the loop of a hat that has so many halts to go. */
export function metres(from: Here | null, hat: number, halts: number): number {
  if (!from) return FROM_BOWL[hat * SIZE + halts] as number
  return FROM_LOOP[(((hat - from.hat + RING) % RING) * SIZE + from.halts) * SIZE + halts] as number
}

/** The same from the peg of a hat that has just been hauled down. */
export function fromPeg(from: number, hat: number, halts: number): number {
  return FROM_LOOP[((hat - from + RING) % RING) * SIZE * SIZE + halts] as number
}

/** On which side of the camp a hat stands for somebody who comes up the stairs: right of them, behind the well, left of them. */
export function sideOf(hat: number): 0 | 1 | 2 {
  return hat < 3 ? 0 : hat < 7 ? 1 : 2
}
