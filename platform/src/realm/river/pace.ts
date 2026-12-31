import { clamp } from '@/world/noise'

/** How far ahead of the traveller the water likes to run, metres. */
export const LEAD = 26
/** Over the last metres of a stretch somebody who holds a good line can beat it. */
const LAST = 200

/**
 * How fast the head of the water runs, metres per second. It keeps company: a little ahead of whoever
 * travels beside it, a little slower when they fall behind, never quite waiting. Nothing about it is
 * recorded or scored, and it always arrives.
 */
export function pace({ ahead, along, riding, left }: {
  /** Metres it is in front of the traveller, along the bed. */
  ahead: number
  /** The traveller's own speed along the bed. */
  along: number
  riding: boolean
  /** Metres still to run. */
  left: number
}): number {
  const most = left < LAST ? (riding ? 15 : 5.8) : riding ? 18.5 : 8
  return clamp(along + (LEAD - ahead) * 0.25, 3, most)
}
