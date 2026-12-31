import { same, spaced } from '@/i18n/text'
import { declareObservables } from '@/science/calibration'
import type { Observable, StationId } from '@/science/evidence'
import type { FacetId } from '@/science/taxonomy'

/**
 * A land that never changes, for the tests of the checks. They ask whether a fault that was put in is
 * found, and how often that happens depends on how many things are counted and how hard they are. If
 * this followed the plan, every new place would move their numbers. The plan is in places.ts.
 */
interface Planned {
  station: StationId
  name: string
  claims: Partial<Record<FacetId, number>>
  minutes: readonly [number, number, number]
  /** Scored observables: what they load on and how many chances one visit gives. */
  gives: ReadonlyArray<{ loads: Partial<Record<FacetId, number>>; of: number }>
  onlyIf?: string
  families?: number
}

export const PLANNED: readonly Planned[] = [
  { station: 'cistern', name: 'The Cistern', claims: { cause: 1, systems: 0.5 }, minutes: [9, 12, 13], families: 2, gives: [{ loads: { cause: 1 }, of: 9 }, { loads: { systems: 1 }, of: 6 }] },
  { station: 'caravan', name: 'One Day of Water', claims: { sequencing: 1, prioritising: 0.5, flexibility: 0.5 }, minutes: [7, 7, 8], gives: [{ loads: { sequencing: 1 }, of: 20 }, { loads: { prioritising: 1 }, of: 10 }] },
  { station: 'watch', name: 'The Narrow Pass', claims: { vigilance: 1, precision: 0.5, flexibility: 0.5 }, minutes: [9, 9, 9], onlyIf: 'Does the job really consist of watching for rare events for long stretches?', gives: [{ loads: { vigilance: 1 }, of: 40 }, { loads: { precision: 1 }, of: 20 }] },
  { station: 'aqueduct', name: 'The Upper Aqueduct', claims: { precision: 1, reliability: 0.5, judgement: 0.5 }, minutes: [9, 10, 10], gives: [{ loads: { precision: 1 }, of: 40 }, { loads: { reliability: 1 }, of: 12 }] },
  { station: 'treaty', name: 'The Carpet', claims: { negotiation: 1, briefing: 0.5, empathy: 0.5, judgement: 0.5 }, minutes: [11, 12, 12], gives: [{ loads: { negotiation: 1 }, of: 12 }, { loads: { empathy: 0.8, negotiation: 0.3 }, of: 6 }] },
  { station: 'storm', name: 'The Night of Leaks', claims: { prioritising: 1, pressure: 0.5 }, minutes: [8, 8, 9], onlyIf: 'Does the job really bring several urgent things at once?', gives: [{ loads: { prioritising: 1 }, of: 20 }] },
  { station: 'heliograph', name: 'The Mirror Towers', claims: { sharing: 1, support: 0.5, judgement: 0.5 }, minutes: [11, 12, 13], gives: [{ loads: { sharing: 1 }, of: 24 }, { loads: { support: 1 }, of: 8 }] },
  { station: 'mast', name: 'The Mast', claims: { leading: 1, empathy: 0.5, support: 0.5, judgement: 0.5 }, minutes: [9, 9, 10], gives: [{ loads: { leading: 1 }, of: 14 }, { loads: { support: 1 }, of: 6 }] },
  { station: 'oasis', name: 'The Steps', claims: { systems: 1, resources: 1 }, minutes: [8, 9, 10], gives: [{ loads: { systems: 1 }, of: 12 }, { loads: { resources: 1 }, of: 12 }] },
  { station: 'herald', name: 'The Two Ribbons', claims: { briefing: 1, sharing: 0.5, precision: 0.5 }, minutes: [10, 11, 12], gives: [{ loads: { briefing: 1 }, of: 16 }, { loads: { sharing: 1 }, of: 8 }] },
  { station: 'crossing', name: 'The Crossing', claims: { ideas: 1, improvising: 0.5 }, minutes: [9, 10, 10], gives: [{ loads: { ideas: 1 }, of: 9 }, { loads: { improvising: 1 }, of: 6 }] },
  { station: 'spans', name: 'The High Spans', claims: { persistence: 1, challenge: 0.5 }, minutes: [9, 10, 10], gives: [{ loads: { persistence: 1 }, of: 12 }, { loads: { challenge: 1 }, of: 6 }] },
  { station: 'tales', name: 'The Evening Fire', claims: { support: 1, fairness: 0.5, initiative: 0.5 }, minutes: [6, 6, 6], gives: [{ loads: { support: 1 }, of: 16 }, { loads: { initiative: 1 }, of: 8 }] },
]

const DIFFICULTY = [-0.8, -0.2, 0.4]

declareObservables(
  PLANNED.flatMap((p) =>
    p.gives.map(
      (g, i): Observable => ({
        id: `planned.${p.station}.${i}`,
        name: same(`${p.name} ${i}`),
        counts: same('Planned.'),
        loads: g.loads,
        kind: 'ability',
        use: 'scored',
        guess: 0.1,
        start: { slope: 1.2, difficulty: DIFFICULTY },
        sources: [],
      }),
    ),
  ),
)

/** The planned places in the shape of the catalogue. */
export const PLACES = PLANNED.map((p) => ({
  station: p.station,
  edition: 1,
  name: same(p.name),
  pitch: same(`What one does at ${p.name}.`),
  notice: same(`What is noted at ${p.name}.`),
  shows: same(`What ${p.name} shows.`),
  silent: same(`What ${p.name} does not tell.`),
  onlyIf: p.onlyIf ? { en: p.onlyIf, fr: spaced('fr', p.onlyIf) } : null,
  claims: p.claims,
  families: Array.from({ length: p.families ?? 3 }, (_, i) => same(`Family ${i + 1}`)),
  minutes: p.minutes,
  yields: (band: 1 | 2 | 3): Array<{ observable: string; level: number; of: number }> => p.gives.map((g, i) => ({ observable: `planned.${p.station}.${i}`, level: band, of: g.of })),
}))
