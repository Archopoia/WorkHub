import type { Text } from '@/i18n/text'
import { STATION_IDS, type StationId } from '@/science/evidence'
import type { FacetId } from '@/science/taxonomy'
import { STATIONS } from '@/stations'
import { isBuilt } from '@/stations/common'
import type { Band, Station } from '@/stations/contract'

/**
 * What is known about a finished place without opening it: what it is called, what it speaks of,
 * how long it takes. Enough to compose a quest and to tell people about it, for Houses and players alike.
 */
export interface PlaceCard {
  station: StationId
  edition: number
  name: Text
  pitch: Text
  notice: Text
  shows: Text
  silent: Text
  onlyIf: Text | null
  claims: Partial<Record<FacetId, number>>
  families: Text[]
  minutes: readonly [number, number, number]
  yields(band: Band): ReadonlyArray<{ observable: string; level: number; of: number }>
}

/**
 * Every finished place that speaks of a skill: the ones quests are made of. A place without a landscape is not
 * finished, whatever its rules can do. Free play and the first steps claim nothing, so no quest can be made of them.
 */
export function catalogue(): PlaceCard[] {
  return cards(Object.values(STATIONS).filter(isBuilt))
}

/** The same with the places whose landscape is still to come, for whoever studies the rules. */
export function everyPlace(): PlaceCard[] {
  return cards(Object.values(STATIONS))
}

function cards(stations: readonly Station[]): PlaceCard[] {
  return stations
    .filter((s) => Object.keys(s.claims).length > 0)
    .sort((a, b) => STATION_IDS.indexOf(a.id) - STATION_IDS.indexOf(b.id))
    .map(cardOf)
}

/** The card of one place, for whoever already knows which one is meant. */
export function placeCard(id: StationId): PlaceCard {
  const card = everyPlace().find((p) => p.station === id)
  if (!card) throw new Error(`${id} is not a finished place that a quest can use`)
  return card
}

function cardOf(s: Station): PlaceCard {
  const { id, edition, name, pitch, notice, shows, silent, onlyIf, claims, families, minutes } = s
  return { station: id, edition, name, pitch, notice, shows, silent, onlyIf, claims, families: [...families], minutes, yields: (band) => s.yields(band) }
}
