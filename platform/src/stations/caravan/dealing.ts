import { createRng } from '@/core/rng'
import type { Band, Deal } from '../contract'
import { MUSICIANS, programme, redraw, unpacked, type Drawn, type Family } from './days'
import type { Circle, Day, Kind } from './rounds'
import { HOUSES } from './story'
import { seenFrom, turnNet, VIEWS, type Valley, type View } from './valley'
import valleys from './valleys.json'

/**
 * Deals a visit. The valleys were found beforehand by `tools/find-valleys.ts`, because finding one takes a third of a
 * second. Each is then laid the one way round or the other, its cairns are moved on about their places, its houses get
 * other looks and its days another order, so that nobody can learn the list by heart.
 */

export interface Form {
  band: Band
  /** Set of rules: 0 with the musicians, 1 with the reeds. */
  family: Family
  valley: Valley
  /** Three mornings to practise. */
  lessons: readonly Day[]
  /** The six that count. */
  days: readonly Day[]
}

/** The valleys found for a band and a set of rules, those of free play and those of applications apart. */
export const listed = (band: Band, family: Family, free: boolean): readonly (readonly number[])[] => (free ? valleys.free : valleys.kept)[family]?.[band - 1] ?? []

const drawn = new Map<string, Drawn>()

/** One entry of the list as it was found. Kept, because it is drawn from scratch and many visits share it. */
export function visitFrom(band: Band, family: Family, free: boolean, entry: number): Drawn {
  const key = `${band} ${family} ${free} ${entry}`
  const found = unpacked(listed(band, family, free)[entry] ?? [])
  const visit = drawn.get(key) ?? redraw({ band, family, number: found.number }, free, found)
  drawn.set(key, visit)
  return visit
}

/** The days on which something trails behind Noon: the strap on one of them, the goat on the other. */
const TRAILS = [2, 4]

export function dealForm({ seed, band, family: set, free }: Deal): Form {
  const rng = createRng(seed).fork('caravan')
  const family: Family = set === MUSICIANS ? 0 : 1
  const { valley, lessons, days } = visitFrom(band, family, free, seed % listed(band, family, free).length)
  const view = rng.pick(VIEWS)
  const things = rng.shuffle(['strap', 'goat'] as const)
  return {
    band,
    family,
    valley: {
      ...turnNet(valley, view),
      houses: valley.houses.map((h) => seenFrom(h, view)),
      looks: rng.shuffle(HOUSES.map((_, i) => i)).slice(0, valley.houses.length),
      cutter: valley.cutter === null ? null : seenFrom(valley.cutter, view),
    },
    lessons: rng.shuffle(lessons).map((day) => turned(day, view)),
    days: inOrder(days, programme(free), rng.shuffle).map((day, i) => ({ ...turned(day, view), behind: things[TRAILS.indexOf(i)] ?? null })),
  }
}

const turned = (day: Day, view: View): Day => ({
  ...day,
  circles: day.circles.map((c): Circle => ({ ...c, at: seenFrom(c.at, view) })),
  way: day.way.map((at) => seenFrom(at, view)),
})

/** Days of one kind change places with one another, and with no others. */
function inOrder(days: readonly Day[], kinds: readonly Kind[], shuffle: (list: readonly Day[]) => Day[]): Day[] {
  const byKind = new Map(kinds.map((kind) => [kind, shuffle(days.filter((d) => d.change === kind))]))
  return kinds.flatMap((kind) => byKind.get(kind)?.splice(0, 1) ?? [])
}
