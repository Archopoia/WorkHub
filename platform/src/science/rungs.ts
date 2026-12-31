import data from '@/data/evidence.json'
import type { StationId } from './evidence'

/**
 * How much is known about what a place shows. Every place starts at the bottom and climbs only
 * with people, never with arguments: src/data/evidence.json records who decided it, when, on what.
 */
export const RUNGS = ['E0', 'E1', 'E2', 'E3', 'E4', 'E5', 'E6'] as const
export type Rung = (typeof RUNGS)[number]

interface Standing {
  station: string
  /** The rung holds for this edition of the rules only; a new edition starts again. */
  edition: number
  rung: string
}

/** The rung of one edition of a place. Anything not on record is a drawing-board idea. */
export function rungOf(station: StationId, edition: number): Rung {
  const known = (data.places as readonly Standing[]).find((p) => p.station === station && p.edition === edition)
  return RUNGS.find((r) => r === known?.rung) ?? 'E0'
}
