import { cholesky, type Direction } from '../gaussian'
import { LAYOUT } from '../measure'
import { common, explained, GRID, inUse, likelihood, mixture, type Numbers } from './mirror'
import { solveWith, sum } from './numbers'
import { batches, type Result } from './results'

/**
 * How far apart two groups are at every place, and how far apart all the other places let one expect
 * them to be. Groups may differ in what they can do; that shows everywhere the same skill is asked
 * for. What one place adds to it, or takes away, is the place's own doing.
 */

/** Where a crowd stands on average on what a thing asks for, and how far each person moves that average. */
export interface Crowd {
  mean: number
  /** By person. The squares add up to the error of the mean, squared. */
  pull: ReadonlyMap<string, number>
}

/** Best fitting average of a crowd whose people differ as much as the model says. Few chances per person do no harm, because nobody is given a number of their own first. */
export function crowd(seen: ReadonlyArray<{ person: string; at: Float64Array }>, spread: number): Crowd {
  let mean = 0
  let pull: number[] = []
  for (let round = 0; round < 12; round++) {
    const weights = GRID.map((u) => Math.exp((-0.5 * (u - mean) ** 2) / spread))
    let information = 0
    const scores = seen.map(({ at }) => {
      let s0 = 0
      let s1 = 0
      let s2 = 0
      for (let k = 0; k < GRID.length; k++) {
        const w = (at[k] as number) * (weights[k] as number)
        const u = GRID[k] as number
        s0 += w
        s1 += w * u
        s2 += w * u * u
      }
      information += (1 - (s2 / s0 - (s1 / s0) ** 2) / spread) / spread
      return (s1 / s0 - mean) / spread
    })
    pull = scores.map((s) => s / information)
    mean += sum(pull)
    if (Math.abs(sum(pull)) < 1e-6) break
  }
  return { mean, pull: new Map(seen.map((s, i) => [s.person, pull[i] as number])) }
}

/** What each person showed about one thing, ready to be weighed in any group. */
export function weighed(rows: readonly Result[], numbers: Numbers = inUse): Array<{ row: Result; person: string; at: Float64Array }> {
  return rows.map((row) => ({ row, person: row.person, at: explained(likelihood(row.observable, numbers, batches(row.pieces), mixture(row.observable, row.station, row.familiar).shift)) }))
}

/** Two groups facing each other over one thing. */
export interface Facing {
  station: string
  /** The skills it speaks about, without ease, knack and form. */
  skills: Direction
  theirs: Crowd
  others: Crowd
}

/** The skills in what a thing asks for. */
export function skillsOf(row: Result): Direction {
  return mixture(row.observable, row.station, 0).along.filter(([i]) => i < LAYOUT.facets)
}

/** How far groups may differ in the same way everywhere, and skill by skill. Which of these worlds we are in is learned from the other places. */
const WORLDS = [0, 0.1, 0.2, 0.4, 0.8].flatMap((everywhere) => [0, 0.1, 0.2, 0.4, 0.8].map((single) => ({ everywhere: everywhere ** 2, single: single ** 2 })))
/** How differently any place may treat two groups before it is worth a word. */
const TOLERATED = 0.15 ** 2

/** One thing that both groups met: how far apart they were, and how far apart they should have been. */
export interface Gap {
  /** How far the group is ahead here, and how far it should be after all the other stations. */
  found: number
  expected: number
  /** Error of the difference between the two, and the part of it that is not knowing the groups' true difference. */
  error: number
  open: number
}

/** For everything both groups met: the gap that was found, and the one to be expected from all other stations. */
export function gaps(all: readonly Facing[]): Gap[] {
  const found = all.map((f) => f.theirs.mean - f.others.mean)
  const whole = all.map((f) => sum(f.skills.map(([, w]) => w)))
  const alike = all.map((a) => all.map((b) => common(a.skills, b.skills)))
  // People who met both things carry their luck and their day from one average into the other.
  const shared = all.map((a) =>
    all.map((b) => {
      let c = 0
      for (const side of ['theirs', 'others'] as const) for (const [person, pull] of a[side].pull) c += pull * (b[side].pull.get(person) ?? 0)
      return c
    }),
  )
  const cell = (m: number[][], i: number, j: number): number => (m[i] as number[])[j] as number
  return all.map((here, k) => {
    const rest = all.flatMap((f, i) => (f.station === here.station ? [] : [i]))
    const n = rest.length
    const seen = rest.map((i) => found[i] as number)
    const views = WORLDS.map(({ everywhere, single }) => {
      const truly = (i: number, j: number): number => everywhere * (whole[i] as number) * (whole[j] as number) + single * cell(alike, i, j)
      const cov = new Float64Array(n * n)
      rest.forEach((i, a) => rest.forEach((j, b) => (cov[a * n + b] = truly(i, j) + cell(shared, i, j) + (i === j ? TOLERATED : 0))))
      const l = cholesky(cov, n)
      const link = rest.map((i) => truly(i, k) + cell(shared, i, k))
      const weights = solveWith(l, link)
      const fit = solveWith(l, seen)
      let log = 0
      for (let i = 0; i < n; i++) log -= Math.log(l[i * n + i] as number) + 0.5 * (fit[i] as number) * (seen[i] as number)
      return { log, expected: sum(weights.map((w, i) => w * (seen[i] as number))), open: truly(k, k) + cell(shared, k, k) - sum(weights.map((w, i) => w * (link[i] as number))) }
    })
    const top = Math.max(...views.map((v) => v.log))
    const chances = views.map((v) => Math.exp(v.log - top))
    const mix = (of: (v: (typeof views)[number]) => number): number => sum(views.map((v, i) => (chances[i] as number) * of(v))) / sum(chances)
    const expected = mix((v) => v.expected)
    const square = mix((v) => v.open + (v.expected - expected) ** 2)
    return { found: found[k] as number, expected, error: Math.sqrt(square), open: Math.max(0, square - cell(shared, k, k)) }
  })
}
