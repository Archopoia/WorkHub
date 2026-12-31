import { same, spaced } from '@/i18n/text'
import { declareObservables } from '@/science/calibration'
import type { Observable, StationId } from '@/science/evidence'
import type { FacetId } from '@/science/taxonomy'

/**
 * The whole land as planned, for testing logic that must work with many places while only some are
 * built. Claims, minutes, loads, starting values and chances are those of docs/science/synthesis.md,
 * sections c and d, for a first visit under the first set of rules; small events are left out, except
 * where a skill has nothing else.
 */
interface Planned {
  station: StationId
  name: string
  claims: Partial<Record<FacetId, number>>
  minutes: readonly [number, number, number]
  /** Scored observables: what they load on, how they start, and how many chances one visit gives. */
  gives: readonly Given[]
  onlyIf?: string
}

interface Given {
  loads: Partial<Record<FacetId, number>>
  kind: 'ability' | 'behaviour'
  guess: number
  slope: number
  difficulty: readonly [number, number, number]
  of: number
}

const ability = (loads: Given['loads'], of: number, guess: number, slope: number, ...difficulty: Given['difficulty']): Given => ({ loads, kind: 'ability', of, guess, slope, difficulty })
const behaviour = (loads: Given['loads'], of: number, guess: number, slope: number, ...difficulty: Given['difficulty']): Given => ({ loads, kind: 'behaviour', of, guess, slope, difficulty })

export const PLANNED: readonly Planned[] = [
  { station: 'cistern', name: 'The Cistern', claims: { cause: 1, systems: 0.5, reliability: 0.5, learning: 0.5 }, minutes: [9, 12, 13], gives: [ability({ cause: 1 }, 9, 0.06, 1.3, -1.4, -0.9, -0.3), ability({ systems: 1 }, 6, 0.12, 1.2, -0.6, -0.1, 0.3), behaviour({ reliability: 1 }, 9, 0, 0.6, -2.2, -2.2, -2.2)] },
  { station: 'caravan', name: 'One Day of Water', claims: { sequencing: 1, prioritising: 0.5, resources: 0.5, reliability: 0.5, challenge: 0.5, initiative: 0.5, flexibility: 0.5 }, minutes: [10, 11, 12], gives: [ability({ sequencing: 1, prioritising: 0.3 }, 14, 0.25, 0.8, -0.2, 0.4, 1.2), behaviour({ prioritising: 1, resources: 0.3 }, 11, 0.55, 0.7, 0.8, 0.9, 1.9), ability({ flexibility: 0.7, sequencing: 0.5 }, 5, 0.35, 0.9, -0.5, 0.2, 1), behaviour({ reliability: 1 }, 12, 0, 0.6, -2.2, -2.2, -2.2)] },
  { station: 'watch', name: 'The Narrow Pass', claims: { vigilance: 1, precision: 0.5, flexibility: 0.5 }, minutes: [12, 12, 12], onlyIf: 'Does the job really consist of watching for rare events for long stretches?', gives: [ability({ vigilance: 1 }, 26, 0.09, 0.4, -2.9, -2.9, -2.9), ability({ precision: 0.5, vigilance: 0.5 }, 16, 0.08, 0.75, 0.8, 0.8, 0.8)] },
  { station: 'aqueduct', name: 'The Upper Aqueduct', claims: { precision: 1, challenge: 0.5 }, minutes: [11, 11, 11], gives: [ability({ precision: 1 }, 15, 1 / 3, 0.45, -3.2, -1.2, -0.8)] },
  { station: 'treaty', name: 'The Carpet', claims: { negotiation: 1, judgement: 0.5, empathy: 0.5, briefing: 0.5, learning: 0.5 }, minutes: [11, 11, 11], gives: [ability({ negotiation: 1 }, 12, 0.06, 1.2, 0.5, 0.7, 0.8), ability({ empathy: 0.8, negotiation: 0.3 }, 6, 0.25, 1.2, -0.3, -0.3, -0.3), behaviour({ briefing: 1 }, 6, 0, 1, -0.3, -0.3, -0.3), ability({ judgement: 0.8, negotiation: 0.4 }, 6, 0.15, 1.2, -0.1, 0.5, 0.6)] },
  { station: 'storm', name: 'The Ten Hats', claims: { prioritising: 1, pressure: 0.5, learning: 0.5 }, minutes: [11, 11, 12], onlyIf: 'Does the job really bring several urgent things at once?', gives: [ability({ prioritising: 1 }, 4, 0.18, 1, -0.9, -0.5, -0.3), ability({ prioritising: 0.8, pressure: 0.5 }, 8, 0.12, 1, -0.7, -0.3, -0.1)] },
  { station: 'heliograph', name: 'The Last Light', claims: { sharing: 1, judgement: 0.5, support: 0.5, learning: 0.5 }, minutes: [11, 11, 11], gives: [ability({ sharing: 1 }, 6, 0.1, 1.1, 0.2, 0.7, 0.9), behaviour({ sharing: 1 }, 6, 0.25, 1.3, 0, 0.1, 0.2), behaviour({ support: 1 }, 8, 0.5, 1, -0.75, -0.75, -0.75), ability({ judgement: 1 }, 1, 0.1, 1.1, -0.3, -0.3, -0.3)] },
  { station: 'mast', name: 'The Mast', claims: { leading: 1, judgement: 0.5, support: 0.5, empathy: 0.5, learning: 0.5 }, minutes: [10, 10, 10], gives: [ability({ leading: 1, judgement: 0.5 }, 8, 0.07, 0.9, -0.6, 0, 0.6), behaviour({ support: 0.8, empathy: 0.5 }, 7, 0.25, 1.2, -1.2, -1, -0.5), ability({ leading: 0.9, support: 0.3 }, 6, 0.25, 1.2, -0.1, -0.1, -0.1)] },
  { station: 'oasis', name: 'The Melon Tree', claims: { systems: 1, resources: 1, initiative: 0.5, flexibility: 0.5, learning: 0.5 }, minutes: [11, 11, 12], gives: [ability({ systems: 1 }, 11, 0.2, 1, 0.9, 0.9, 0.7), ability({ resources: 1, systems: 0.4 }, 6, 0.3, 0.8, 1.2, 1.2, 1.5)] },
  { station: 'herald', name: 'The Three Ledges', claims: { briefing: 1, precision: 0.5, sharing: 0.5, learning: 0.5 }, minutes: [10, 10, 10], gives: [ability({ briefing: 1 }, 15, 0.5, 1.1, -1.3, -0.7, -0.4), behaviour({ sharing: 0.8, briefing: 0.5 }, 6, 0.25, 1.2, -1, -0.5, -0.2), ability({ precision: 0.8, briefing: 0.4 }, 7, 0.33, 1, -2, -2, -2)] },
  { station: 'crossing', name: 'The Crossing', claims: { improvising: 1, ideas: 1, learning: 0.5 }, minutes: [11, 11, 11], gives: [ability({ ideas: 1 }, 5, 0.2, 0.5, 0.3, 0.5, 0.7), ability({ improvising: 1, ideas: 0.5 }, 8, 0.3, 0.5, 0.5, 0.7, 0.9)] },
  { station: 'spans', name: 'The High Spans', claims: { persistence: 1, challenge: 0.5, learning: 0.5 }, minutes: [12, 12, 12], gives: [behaviour({ persistence: 1 }, 11, 0, 0.5, -4.2, -3.9, -3.6), behaviour({ challenge: 1 }, 3, 0, 0.5, -0.5, -0.5, -0.5), ability({ learning: 0.6, cause: 0.4 }, 3, 0.45, 0.8, -1.9, -1.9, -1.9)] },
  { station: 'tales', name: 'The Evening Fire', claims: { support: 1, initiative: 0.5, fairness: 0.5 }, minutes: [10, 11, 11], gives: [behaviour({ support: 1 }, 8, 0.5, 1, -0.6, -0.3, 0.1), behaviour({ initiative: 1 }, 6, 0.5, 1, 0.2, 0.2, 0.2)] },
]

declareObservables(
  PLANNED.flatMap((p) =>
    p.gives.map(
      ({ loads, kind, guess, slope, difficulty }, i): Observable => ({
        id: `planned.${p.station}.${i}`,
        name: same(`${p.name} ${i}`),
        counts: same('Planned.'),
        loads,
        kind,
        use: 'scored',
        guess,
        start: { slope, difficulty: [...difficulty] },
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
  families: [same('Family 1'), same('Family 2')],
  minutes: p.minutes,
  yields: (band: 1 | 2 | 3): Array<{ observable: string; level: number; of: number }> => p.gives.map((g, i) => ({ observable: `planned.${p.station}.${i}`, level: band, of: g.of })),
}))
