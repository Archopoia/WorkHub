import type { Observable } from './evidence'

/** Where the numbers of an observable come from. */
export type CalibrationSource = 'assumed' | 'simulated' | 'human'

export interface Calibration {
  observable: string
  source: CalibrationSource
  /** People (or synthetic people) behind it. */
  n: number
  slope: number
  /** Skill needed for even odds, by level (index 0 is level 1). */
  difficulty: readonly number[]
}

const observables = new Map<string, Observable>()
const calibrations = new Map<string, Calibration>()

/** Stations declare what they watch for when they are loaded. */
export function declareObservables(list: readonly Observable[]): void {
  for (const o of list) observables.set(o.id, o)
}

export function observable(id: string): Observable {
  const o = observables.get(id)
  if (!o) throw new Error(`unknown observable ${id}`)
  return o
}

export function allObservables(): Observable[] {
  return [...observables.values()]
}

/** Puts better numbers in place of assumed ones. */
export function calibrate(list: readonly Calibration[]): void {
  for (const c of list) calibrations.set(c.observable, c)
}

export function calibrationOf(id: string): Calibration {
  const known = calibrations.get(id)
  if (known) return known
  const o = observable(id)
  return { observable: id, source: 'assumed', n: 0, slope: o.start.slope, difficulty: o.start.difficulty }
}

/** Difficulty at a level, interpolated between rungs and held at the ends. */
export function difficultyAt(c: Calibration, level: number): number {
  const d = c.difficulty
  if (d.length === 0) return 0
  const x = Math.min(Math.max(level - 1, 0), d.length - 1)
  const i = Math.floor(x)
  const a = d[i] as number
  const b = d[Math.min(i + 1, d.length - 1)] as number
  return a + (b - a) * (x - i)
}
