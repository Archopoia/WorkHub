import type { Station } from '@/stations/contract'
import { sum } from '../checks/numbers'
import { heaps } from '../checks/results'
import { MOMENTS, type Evidence, type Observable } from '../evidence'
import { ASSUMPTIONS, LAYOUT, newProfile, takeIn, type Profile } from '../measure'
import { FACET_IDS, FACETS, type FacetId } from '../taxonomy'

/**
 * What a place says it looks at, and what the platform reads in the things it notes. The first is the
 * word of the place. The second is asked of the model itself, so that it stays true whatever the
 * model learns to read.
 */

/** The skills a place says it looks at, the one it is built for in front. */
export function claimed({ claims }: Station): FacetId[] {
  const size = (f: FacetId): number => claims[f] ?? 0
  return FACET_IDS.filter((f) => size(f) > 0).sort((a, b) => size(b) - size(a))
}

/** The skills a place says it looks at, as far as the platform reads them in anything that is noted there. */
export function skillsAt(station: Station): FacetId[] {
  const pieces = telling(station).map((o): Evidence => ({ observable: o.id, episode: 0, level: 1, hits: 1, of: 1, moments: [...MOMENTS] }))
  const read = new Set(pieces.flatMap((e) => [...weights(station, e).keys()]))
  return claimed(station).filter((f) => read.has(f))
}

/** Whether a place says anything about a skill. One that is there for free play alone does not, and there is nothing about it to be tried. */
export function speaks(station: Station): boolean {
  return skillsAt(station).length > 0
}

/** The first steps at the hub show ease with the controls and no skill. Everybody takes them before anything else. */
export function isOpening(station: Station): boolean {
  return telling(station).length === 0 && counting(station).length > 0
}

/** The things a place notes that count for something. */
export function counting(station: Station): Observable[] {
  return station.observables.filter((o) => o.use === 'scored')
}

/** Those of them that say something about a skill. */
function telling(station: Station): Observable[] {
  return counting(station).filter((o) => o.kind !== 'control')
}

/** Which skills are read in one thing over many visits, as shares that add up to 1. Some moments of a visit say more than others. */
export function sharesRead(station: Station, pieces: readonly Evidence[]): Map<FacetId, number> {
  const kinds = [...heaps(pieces, (e) => `${e.observable} ${e.moments?.join() ?? ''}`).values()].flatMap((own) => (own[0] ? [{ chances: sum(own.map((e) => e.of)), read: weights(station, own[0]) }] : []))
  const loads = FACET_IDS.map((f): [FacetId, number] => [f, sum(kinds.map((k) => k.chances * Math.abs(k.read.get(f) ?? 0)))])
  const all = sum(loads.map(([, load]) => load))
  return new Map(loads.filter(([, load]) => load > 0).map(([f, load]) => [f, load / all]))
}

/** Somebody nobody knows, whose skills have nothing to do with one another. Whatever a result moves here was read in it, and did not only go along. */
const BLANK: Profile = newProfile()
for (const a of FACETS) for (const b of FACETS) if (a !== b) BLANK.belief.cov[a.index * LAYOUT.size + b.index] = 0

/** How much of each skill the platform reads in one piece of evidence, in the units of a load. Skills it does not read are left out. */
function weights(station: Station, piece: Evidence): Map<FacetId, number> {
  const moved = takeIn(BLANK, { station: station.id, day: 0, familiar: 0, evidence: [{ ...piece, hits: piece.of }] }).profile.belief.mean
  // Ease with games is read in everything that tells of a skill, always by the same amount, and gives the scale.
  const unit = (moved[LAYOUT.ease] ?? 0) / ASSUMPTIONS.ease
  return new Map(FACETS.flatMap(({ id, index }): Array<[FacetId, number]> => (moved[index] ? [[id, moved[index] / unit]] : [])))
}
