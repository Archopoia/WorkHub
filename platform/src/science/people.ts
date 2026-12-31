import type { Rng } from '@/core/rng'
import { STATION_IDS, type EvidenceKind, type Observable, type StationId } from './evidence'
import { cholesky } from './gaussian'
import { ASSUMPTIONS } from './measure'
import { PRACTICE } from './practice'
import { FACETS, priorCorrelation, type FacetId } from './taxonomy'

/**
 * Synthetic people. They check that the machinery can find again what was put in;
 * they say nothing about real people, and are never shown as if they did.
 */
export interface Person {
  /** True standing on every facet, in reference standard deviations. */
  skill: Record<FacetId, number>
  /** Ease with games and controls. */
  ease: number
  /** Knack for one particular kind of place, unrelated to the skill. */
  knack: Record<StationId, number>
  /** Personal deviation from the usual practice gain. */
  gains: Record<StationId, number>
}

const F = FACETS.length
let factor: Float64Array | null = null

function perStation(make: () => number): Record<StationId, number> {
  return Object.fromEntries(STATION_IDS.map((s) => [s, make()])) as Record<StationId, number>
}

/** Draws somebody from the reference population the model assumes. */
export function drawPerson(rng: Rng, fixed: Partial<Record<FacetId, number>> = {}): Person {
  if (!factor) {
    const cov = new Float64Array(F * F)
    for (const a of FACETS) for (const b of FACETS) cov[a.index * F + b.index] = priorCorrelation(a.id, b.id)
    factor = cholesky(cov, F)
  }
  const z = Array.from({ length: F }, () => rng.normal())
  const skill = {} as Record<FacetId, number>
  for (const f of FACETS) {
    let v = 0
    for (let j = 0; j <= f.index; j++) v += (factor[f.index * F + j] as number) * (z[j] as number)
    skill[f.id] = fixed[f.id] ?? v
  }
  return { skill, ease: rng.normal(), knack: perStation(() => rng.normal()), gains: perStation(() => rng.normal()) }
}

/** Somebody exactly average in everything, useful as a yardstick. */
export function averagePerson(fixed: Partial<Record<FacetId, number>> = {}): Person {
  const skill = Object.fromEntries(FACETS.map((f) => [f.id, fixed[f.id] ?? 0])) as Record<FacetId, number>
  return { skill, ease: 0, knack: perStation(() => 0), gains: perStation(() => 0) }
}

/** What a person brings to one visit: skill, plus everything that is not skill. */
export interface Presence {
  readonly person: Person
  readonly rng: Rng
  /** Effective standing on a facet, here and today. */
  on(facet: FacetId, kind?: EvidenceKind): number
  /** What the model calls the standing behind one observable: its facets plus everything that is not skill. */
  behind(o: Observable): number
  /** Ease with the controls today; matters for speed and slips only. */
  readonly hands: number
}

/** `familiar` is how well they know the place already, 0 to 1. */
export function present(person: Person, station: StationId, familiar: number, rng: Rng): Presence {
  const form = rng.normal()
  const practice = familiar * (PRACTICE.gain + PRACTICE.spread * person.gains[station])
  const beside = (kind: EvidenceKind): number =>
    (kind === 'control' ? 1 : ASSUMPTIONS.ease) * person.ease + ASSUMPTIONS.knack[kind] * person.knack[station] + ASSUMPTIONS.form[kind] * form + (kind === 'control' ? 0 : practice)
  return {
    person,
    rng,
    hands: person.ease + 0.3 * form,
    on: (facet, kind = 'ability') => person.skill[facet] + beside(kind),
    behind: (o) => Object.entries(o.loads).reduce((sum, [f, w]) => sum + (w as number) * person.skill[f as FacetId], beside(o.kind)),
  }
}
