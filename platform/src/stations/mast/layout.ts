import { spotOf } from '../shared/scenery'

/** Where the ropes run and who stands where, at the mast and at the small pole by the road. */
export interface Arc {
  /** Begins every name, so that the two do not get mixed up. */
  id: string
  x: number
  z: number
  /** Bearing of every rope, in the order of the works. */
  angles: readonly number[]
  /** Metres from the foot: the forked post, whoever hauls, and the loose end behind them. */
  post: number
  worker: number
  loose: number
  /** Height of the gin over which the ropes run. */
  gin: number
}

const deg = Math.PI / 180
export const MAST: Arc = { id: 'mast', x: 0, z: -11, angles: [36 * deg, 12 * deg, -12 * deg, -36 * deg], post: 9.5, worker: 13, loose: 14.4, gin: 7 }
export const POLE: Arc = { id: 'pole', x: 0, z: 18, angles: [42 * deg, 0, -42 * deg], post: 4, worker: 7, loose: 8.4, gin: 3 }

/** How far a loose end is hauled out before it holds. */
export const HAUL = 1.4
/** The loose end lies this far beside whoever hauls. */
export const BESIDE = 1.5

export const spot = (arc: Arc, work: number, out: number, side = 0): [number, number] => spotOf({ x: arc.x, z: arc.z, a: arc.angles[work] as number }, out, side)
/** Hinge stands behind everybody and sees all the ropes. */
export const hingeSpot = (arc: Arc): [number, number] => [arc.x + (arc === POLE ? -3 : 0), arc.z + (arc === POLE ? 11 : 18.5)]

export const ID = {
  person: (arc: Arc, who: number) => `${arc.id}.person${who}`,
  loose: (arc: Arc, work: number) => `${arc.id}.loose${work}`,
  hinge: 'hinge',
}
