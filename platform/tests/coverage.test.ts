import { describe, expect, it } from 'vitest'
import { catalogue } from '@/quests/catalogue'
import { STATION_IDS } from '@/science/evidence'
import { FACETS, type FacetId } from '@/science/taxonomy'
import { STATIONS } from '@/stations'
import { PLACES } from './fixtures/places'

/**
 * Skills that only one place looks at, until the places of the second round stand: lamps, market,
 * herd and barter. This list may only get shorter.
 */
const SEEN_ONCE: readonly FacetId[] = ['cause', 'sequencing', 'negotiation', 'leading', 'persistence', 'vigilance', 'pressure']

/** The gap beside the road, which is no place of its own, gives a second look at these. */
const BESIDE_THE_ROAD: readonly FacetId[] = ['improvising', 'ideas']

/** What a House may ask for, with the places of the first round that name it. Finished places speak for themselves, the others as they are planned. */
const finished = catalogue()
const places = [...finished, ...PLACES.filter((p) => !finished.some((f) => f.station === p.station))]
const looks = (id: FacetId): string[] => [...places.filter((p) => p.claims[id]).map((p) => p.station), ...(BESIDE_THE_ROAD.includes(id) ? ['the road'] : [])]

describe('what the places look at', () => {
  it('is, for every skill a House may ask for, two places, or one where we say so', () => {
    for (const { id, offer } of FACETS) {
      if (offer === 'no') continue
      if (SEEN_ONCE.includes(id)) expect(looks(id), id).toHaveLength(1)
      else expect(looks(id).length, `${id}: ${looks(id).join(' ')}`).toBeGreaterThanOrEqual(2)
    }
  })

  it('is at most seven skills a place, one or two of them foremost', () => {
    for (const p of places) {
      const claims = Object.values(p.claims)
      expect(claims.length, p.station).toBeLessThanOrEqual(7)
      expect(claims.filter((c) => c === 1).length, p.station).toBeGreaterThan(0)
      expect(claims.filter((c) => c === 1).length, p.station).toBeLessThanOrEqual(2)
    }
  })

  it('has a planned place for every id but the two that only help or entertain', () => {
    const quiet = STATION_IDS.filter((id) => !places.some((p) => p.station === id))
    expect(quiet).toEqual(['baseline', 'canyon'])
    for (const id of quiet) if (Object.hasOwn(STATIONS, id)) expect(STATIONS[id].claims, id).toEqual({})
  })

  it('agrees with the plan wherever a place is finished', () => {
    for (const f of finished) expect(f.claims, f.station).toEqual(PLACES.find((p) => p.station === f.station)?.claims)
  })
})
