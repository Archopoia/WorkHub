import { calibrationOf, difficultyAt, observable, type Calibration } from '../calibration'
import { STATION_IDS, type StationId } from '../evidence'
import { logistic, type Direction } from '../gaussian'
import { ASSUMPTIONS, LAYOUT, newProfile } from '../measure'
import { PRACTICE } from '../practice'
import { facet, isFacetId } from '../taxonomy'

/**
 * The measurement model as the checks see it. measure.ts keeps its own copy of these two formulas to
 * itself; a test makes sure that both always say the same.
 */

const PRIOR = newProfile().belief

/** How much two weighted sums of the hidden quantities have in common before anybody has played. */
export function common(a: Direction, b: Direction): number {
  const { cov, size } = PRIOR
  let c = 0
  // Called for every two results of every person, so it reads the pairs in place.
  for (let p = 0; p < a.length; p++) {
    const from = a[p] as Direction[number]
    for (let q = 0; q < b.length; q++) {
      const to = b[q] as Direction[number]
      c += from[1] * to[1] * (cov[from[0] * size + to[0]] as number)
    }
  }
  return c
}

/** Which numbers a record is read with: those in use, or a proposal that is being tried. */
export type Numbers = (observable: string) => Calibration

/** The numbers the platform reads every record with today. */
export const inUse: Numbers = calibrationOf

/** What a result at a place is made of: skills, ease, knack, form, and the gain that comes with practice. */
export function mixture(id: string, station: StationId, familiar: number): { along: Direction; shift: number } {
  const o = observable(id)
  const s = STATION_IDS.indexOf(station)
  const along: Array<readonly [number, number]> = []
  for (const [f, weight] of Object.entries(o.loads)) if (isFacetId(f)) along.push([facet(f).index, weight])
  along.push([LAYOUT.ease, o.kind === 'control' ? 1 : ASSUMPTIONS.ease], [LAYOUT.knack + s, ASSUMPTIONS.knack[o.kind]], [LAYOUT.form, ASSUMPTIONS.form[o.kind]])
  const known = o.kind === 'control' ? 0 : familiar
  if (known > 0) along.push([LAYOUT.gain + s, known * PRACTICE.spread])
  return { along, shift: known * PRACTICE.gain }
}

/** Chances of one observable at one level, pooled. */
export interface Batch {
  level: number
  hits: number
  of: number
}

/** The chance of a success for somebody who stands at u, usual practice included. */
export function successAt(id: string, numbers: Numbers, level: number, shift: number): (u: number) => number {
  const c = numbers(id)
  const { guess } = observable(id)
  const b = difficultyAt(c, level) - shift
  return (u) => guess + (1 - guess) * logistic(c.slope * (u - b))
}

/** Log-likelihood of everything one observable showed in one visit. */
export function likelihood(id: string, numbers: Numbers, batches: readonly Batch[], shift: number): (u: number) => number {
  const parts = batches.map((b) => ({ ...b, p: successAt(id, numbers, b.level, shift) }))
  return (u) => {
    let l = 0
    for (const { p, hits, of } of parts) {
      const q = Math.min(Math.max(p(u), 1e-9), 1 - 1e-9)
      l += hits * Math.log(q) + (of - hits) * Math.log(1 - q)
    }
    return l
  }
}

/** Standings at which whole crowds are weighed: far enough out for everybody, close enough together to add up. */
export const GRID: readonly number[] = Array.from({ length: 71 }, (_, i) => (i - 35) * 0.2)

/** How well each standing on the grid explains what one person showed. The best one is 1. */
export function explained(l: (u: number) => number): Float64Array {
  const logs = Float64Array.from(GRID, l)
  const top = logs.reduce((a, b) => Math.max(a, b), Number.NEGATIVE_INFINITY)
  return logs.map((v) => Math.exp(v - top))
}
