import type { Rng } from '@/core/rng'
import type { Band } from '../contract'
import type { Law } from './crews'

/**
 * The hauling song: three lines to a pull, and in every line rope runs out somewhere.
 *
 *   one    one rope runs out, and its person is too busy to wave; somebody at a tight rope is not
 *   both   the same, and both of them wave
 *   two    two ropes run out, and the one that has lost less is the one that waves
 *   late   the lesser one goes first, with a wave; the larger one follows without
 *   lure   the larger one goes first, without a wave; the lesser one follows with one
 *
 * It has nothing to do with how well anybody was placed: every rope is the neediest three times in a visit.
 */
export type LineKind = 'one' | 'both' | 'two' | 'late' | 'lure'

/** Knots that run out of a rope, at once or as soon as a hand is on some rope. */
export interface Run {
  rope: number
  by: number
  late: boolean
}

export interface Line {
  kind: LineKind
  runs: Run[]
  /** Who waves, with a need or without one. Whoever loses knots late waves from then on. */
  waves: number[]
  /** Second set only: the rope that is wound round its post, so that its person can be spared. */
  free: number | null
}

/** Pulls in a visit, and lines in a pull. */
export const PULLS = 4
export const LINES = 3

/** The lines of a visit: the easy ones that open a pull, and all the others. Late and lure come equally often, or "always the last" would pay. */
export const SONG: Record<Band, { first: readonly LineKind[]; rest: readonly LineKind[] }> = {
  1: { first: ['one', 'both', 'one', 'both'], rest: ['one', 'both', 'two', 'two', 'late', 'late', 'lure', 'lure'] },
  2: { first: ['one', 'both', 'one', 'both'], rest: ['two', 'two', 'late', 'late', 'late', 'lure', 'lure', 'lure'] },
  3: { first: ['one', 'both', 'two', 'two'], rest: ['two', 'two', 'late', 'late', 'late', 'lure', 'lure', 'lure'] },
}

const ROPES = [0, 1, 2, 3] as const

/** Which rope loses most, line after line: each three times and none twice running. */
function neediestInOrder(rng: Rng): number[] {
  let order: number[] = []
  // One order in nine will do; should none ever come up, a rope that is neediest twice running does no harm.
  for (let tries = 0; tries < 400; tries++) {
    order = rng.shuffle([...ROPES, ...ROPES, ...ROPES])
    if (order.every((rope, i) => rope !== order[i - 1])) break
  }
  return order
}

/** Draws the twelve lines of a visit. */
export function drawSong(rng: Rng, law: Law, band: Band): Line[] {
  const first = rng.shuffle(SONG[band].first)
  const rest = rng.shuffle(SONG[band].rest)
  const kinds = first.flatMap((kind, k) => [kind, ...rest.slice((LINES - 1) * k, (LINES - 1) * (k + 1))])
  const needy = neediestInOrder(rng)
  return kinds.map((kind, i) => drawLine(rng, law, band, kind, needy[i] as number))
}

function drawLine(rng: Rng, law: Law, band: Band, kind: LineKind, needy: number): Line {
  const [other, third, last] = rng.shuffle(ROPES.filter((rope) => rope !== needy)) as [number, number, number]
  const by = rng.int(2, 3)
  const alone = kind === 'one' || kind === 'both'
  const crowded = !alone && band === 3 && by === 3
  const runs: Run[] = [{ rope: needy, by, late: kind === 'late' }]
  if (!alone) runs.push({ rope: other, by: crowded || (by === 3 && rng.chance(0.5)) ? 2 : 1, late: kind === 'lure' })
  if (crowded) runs.push({ rope: third, by: 1, late: false })
  return { kind, runs: runs.sort((a, b) => Number(a.late) - Number(b.late)), waves: kind === 'both' ? [needy, other] : [other], free: law === 'least' ? (crowded ? last : third) : null }
}

/** The rope that has lost most once everything has run out. */
export function neediest(line: Line): number {
  return line.runs.reduce((most, run) => (run.by > most.by ? run : most)).rope
}
