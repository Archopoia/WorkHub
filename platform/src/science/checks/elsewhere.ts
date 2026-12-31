import type { StationId } from '../evidence'
import { LAYOUT } from '../measure'
import { common, mixture } from './mirror'
import { solve } from './numbers'
import type { Result } from './results'

/**
 * What all the other places say about somebody. Whether a place is fair can only be judged between
 * people whose skill is known from somewhere else, never from the place itself.
 */
export interface Elsewhere {
  /** Results at other stations, and how much each of them counts. */
  parts: Array<{ row: Result; weight: number }>
  /** Variance between people of the skill and ease the thing asks for, and the share of it these results explain. */
  spread: number
  certainty: number
}

/** The best straight-line guess at what one thing asks for, from one person's results at every other station. */
export function elsewhere(own: readonly Result[], observable: string, station: StationId): Elsewhere {
  const about = mixture(observable, station, 0).along.filter(([i]) => i <= LAYOUT.ease)
  const spread = common(about, about)
  const seen = own.filter((r) => r.station !== station).map((row) => ({ row, along: mixture(row.observable, row.station, row.familiar).along }))
  if (seen.length === 0) return { parts: [], spread, certainty: 0 }
  const n = seen.length
  const cov = new Float64Array(n * n)
  // The form of the day belongs to one visit; two visits share everything but that.
  const lasting = seen.map(({ row, along }) => ({ row, along: along.filter(([i]) => i !== LAYOUT.form) }))
  seen.forEach((a, i) => {
    for (let j = 0; j <= i; j++) {
      const together = a.row.visit === (seen[j] as { row: Result }).row.visit ? seen : lasting
      const c = common((together[i] as typeof a).along, (together[j] as typeof a).along) + (i === j ? a.row.luck : 0)
      cov[i * n + j] = c
      cov[j * n + i] = c
    }
  })
  const link = lasting.map(({ along }) => common(along, about))
  const weights = solve(cov, link)
  return { parts: seen.map(({ row }, i) => ({ row, weight: weights[i] as number })), spread, certainty: weights.reduce((s, w, i) => s + w * (link[i] as number), 0) / spread }
}
