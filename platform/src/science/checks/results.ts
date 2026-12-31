import { observable } from '../calibration'
import type { Evidence, StationId, VisitConditions } from '../evidence'
import type { Study, StudyVisit } from '../study'
import { inUse, likelihood, mixture, successAt, type Batch, type Numbers } from './mirror'

/** What one visit showed about one thing, on its own: the row nearly every check works with. */
export interface Result {
  person: string
  station: StationId
  edition: number
  observable: string
  /** Place of the visit in the person's record, and its day. */
  visit: number
  day: number
  /** The first time this person was seen at this place, with nothing known of it beforehand. */
  first: boolean
  /** How well the place was known, 0 to 1. */
  familiar: number
  conditions: VisitConditions
  background: Readonly<Record<string, string>>
  pieces: readonly Evidence[]
  /** The standing that explains this visit best, in standard deviations, usual practice taken off. */
  at: number
  /** The part of its variance that is the luck of a few chances. */
  luck: number
}

/** Below this the rules of a place are as good as new. Another place for the same skill teaches a little, 0.15 at most. */
const NEW = 0.2

/** The visits that count, in the order in which they were lived. */
export function countedVisits(visits: readonly StudyVisit[]): StudyVisit[] {
  return visits.filter((v) => v.counted).sort((a, b) => a.day - b.day || a.index - b.index)
}

/** The scored evidence of a visit, thing by thing, in the order in which the place noted it. */
export function scored(evidence: readonly Evidence[]): Map<string, Evidence[]> {
  const found = new Map<string, Evidence[]>()
  for (const e of evidence) if (e.of > 0 && observable(e.observable).use === 'scored') found.set(e.observable, [...(found.get(e.observable) ?? []), e])
  return found
}

/** Pieces of one level put together: only their sum matters for what they say. */
export function batches(pieces: readonly Evidence[]): Batch[] {
  const by = new Map<number, Batch>()
  for (const e of pieces) {
    const b = by.get(e.level) ?? { level: e.level, hits: 0, of: 0 }
    by.set(e.level, { level: e.level, hits: b.hits + e.hits, of: b.of + e.of })
  }
  return [...by.values()]
}

/**
 * The standing that explains a visit best. The plain best fit runs off to infinity when everything
 * succeeds or nothing does; adding half the log of the information (Jeffreys, after Warm and Firth)
 * keeps it finite and takes most of the error of small counts away.
 */
export function standingAlone(id: string, numbers: Numbers, seen: readonly Batch[], shift: number): { at: number; luck: number } {
  const { guess } = observable(id)
  const { slope } = numbers(id)
  const parts = seen.map((b) => ({ of: b.of, p: successAt(id, numbers, b.level, shift) }))
  const information = (u: number): number => {
    let i = 0
    for (const { of, p } of parts) {
      const q = Math.min(Math.max(p(u), 1e-9), 1 - 1e-9)
      const l = (q - guess) / (1 - guess)
      i += (of * (slope * l * (1 - q)) ** 2) / (q * (1 - q))
    }
    return Math.max(i, 1e-12)
  }
  const l = likelihood(id, numbers, seen, shift)
  const height = (u: number): number => l(u) + 0.5 * Math.log(information(u))
  let at = 0
  let top = Number.NEGATIVE_INFINITY
  for (let u = -8; u <= 8; u += 0.5) {
    const h = height(u)
    if (h > top) [at, top] = [u, h]
  }
  for (let step = 0.25; step > 1e-5; step /= 2) for (const u of [at - step, at + step]) {
    const h = height(u)
    if (h > top) [at, top] = [u, h]
  }
  return { at, luck: 1 / information(at) }
}

/** Every counted result of a study, person by person. */
export function resultsOf(study: Study, numbers: Numbers = inUse): Result[] {
  const rows: Result[] = []
  for (const { person, visits, background } of study.people) {
    const been = new Set<StationId>()
    countedVisits(visits).forEach((v, visit) => {
      const first = !been.has(v.station) && v.familiar < NEW
      been.add(v.station)
      for (const [id, pieces] of scored(v.evidence)) {
        const { shift } = mixture(id, v.station, v.familiar)
        rows.push({ person, station: v.station, edition: v.edition, observable: id, visit, day: v.day, first, familiar: v.familiar, conditions: v.conditions, background, pieces, ...standingAlone(id, numbers, batches(pieces), shift) })
      }
    })
  }
  return rows
}

/** Rows sorted into heaps by a key. */
export function heaps<T>(rows: readonly T[], key: (row: T) => string): Map<string, T[]> {
  const found = new Map<string, T[]>()
  for (const r of rows) {
    const k = key(r)
    const heap = found.get(k)
    if (heap) heap.push(r)
    else found.set(k, [r])
  }
  return found
}
