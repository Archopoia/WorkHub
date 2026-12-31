import type { Evidence } from '@/science/evidence'
import { facetStanding, newProfile, takeIn, type Profile } from '@/science/measure'
import type { FacetId } from '@/science/taxonomy'
import type { Band } from '@/stations/contract'
import type { PlaceCard } from './catalogue'

/**
 * What places are expected to tell about somebody new, before anybody has been there. Every number
 * here comes from the measurement model: it is asked what it foretells, and what it would then know.
 */

const STRANGER = newProfile()

/**
 * How a visit can go: worse than foretold or better, each for half of all people. Together the two
 * have the mean and the spread of the forecast.
 *
 * If everybody did just as foretold, the promise would be about a sixth too high. A place tells most
 * about those for whom it is neither too easy nor too hard, and nobody knows beforehand who that is.
 */
const TURNS = [-1, 1]

/** The share of the real differences between people that should show after these places, skill by skill. */
export function certaintyAfter(places: readonly PlaceCard[], level: Band): (id: FacetId) => number {
  const known = newcomers(places, level)
  return (id) => known.reduce((sum, p) => sum + facetStanding(p, id).certainty, 0) / known.length
}

/** The share of the chances at a place that somebody new is expected to take. The higher, the gentler; where nothing counts, nothing is hard. */
export function gentleness(place: PlaceCard, level: Band): number {
  const foretold = visit(STRANGER, place, chances(place, level)).forecasts
  const of = foretold.reduce((sum, f) => sum + f.of, 0)
  return of === 0 ? 1 : foretold.reduce((sum, f) => sum + f.expected * f.of, 0) / of
}

/** What is known of newcomers once they have been to these places, one of them for every way the visits can go. */
function newcomers(places: readonly PlaceCard[], level: Band): Profile[] {
  return places.reduce<Profile[]>((known, place) => known.flatMap((profile) => {
    const { forecasts } = visit(profile, place, chances(place, level))
    return TURNS.map((turn) => visit(profile, place, forecasts.map(({ observable, level: at, of, expected, spread }, episode) => ({ observable, episode, level: at, of, hits: of * Math.min(1, Math.max(0, expected + turn * spread)) }))).profile)
  }), [STRANGER])
}

/** The chances a place gives, none of them taken yet. What is foretold does not depend on what is then shown. */
function chances(place: PlaceCard, level: Band): Evidence[] {
  return place.yields(level).map((y, episode) => ({ ...y, episode, hits: 0 }))
}

function visit(profile: Profile, { station }: PlaceCard, evidence: Evidence[]): ReturnType<typeof takeIn> {
  return takeIn(profile, { station, day: 0, familiar: 0, evidence })
}
