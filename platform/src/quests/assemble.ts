import { STATION_IDS, type StationId } from '@/science/evidence'
import { direction, facet, FACET_IDS, type DomainId, type FacetId } from '@/science/taxonomy'
import type { Band } from '@/stations/contract'
import type { PlaceCard } from './catalogue'
import { least } from './choose'
import { PLACES_AT_MOST, type Stop } from './model'
import { certaintyAfter, gentleness } from './outlook'
import { apart, SPRINGS, spotsOf, wayBetween } from './river'

/**
 * From the skills a House asks for to the places of a quest.
 *
 * Small enough to be solved exactly: every set of places that fits the time is looked at, and the
 * best one is kept. The same wishes always give the same quest, in whatever order they come.
 */
export interface Wish {
  facet: FacetId
  /** Gets a second place where the time allows it. A skill that is asked for alone always does. */
  main: boolean
}

export interface Assembly {
  stops: Stop[]
  nightAfter: number
  minutes: number
  /** What each skill gets: its places, and the share of the real differences between people they should show for somebody new. */
  coverage: Array<{ facet: FacetId; stations: StationId[]; certainty: number }>
  /** Skills this quest does not look at, and why. Together with `coverage` this is everything that was asked for. */
  left: Array<{ facet: FacetId; why: 'no-place' | 'no-time' }>
}

/** Minutes of a quest, from the time budget of the game design (r17) and docs/science/synthesis.md, e.6. Estimates until people have played. */
export const TIME = Object.freeze({
  /** The longest quest about one skill, and about two or three. With more than this, people are expected to stop on the way. */
  one: 35,
  several: 45,
  /**
   * The story, by number of places: the call, the ways between the places, the night and the end, from
   * the length of the texts and the pace of the skiff. The first tries at a place are part of its own minutes.
   */
  story: [0, 7.5, 9.5, 12],
})

/** The longest quest that a House can ask for with so many skills. */
export function longest(skills: number): number {
  return skills > 1 ? TIME.several : TIME.one
}

/** Shares of success closer together than this feel alike to somebody who starts. A judgement of ours, not a finding. */
const ALIKE = 0.05

/** What a main skill counts where the skills of a quest are weighed against one another. */
const MAIN = 2

/**
 * What a minute of somebody's free time has to bring: ten more minutes are only asked for when they
 * make a skill surer by a tenth, or a main one by a twentieth. Over the jobs of `roles.json` this
 * saves people every fifth third place, and costs a hundredth of certainty. A judgement of ours.
 */
const MINUTE = 0.01

/** What the minutes of a place count that open quests use already: whoever has been there can bring the result along. */
const SHARED = 0.5

const COLUMN = { 1: 0, 2: 1, 3: 2 } as const

/** Two skills that cannot be told apart yet are asked about as one. This is the one that stands for both. */
export function standsFor(id: FacetId): FacetId {
  return facet(id).mergedWith ?? id
}

const ANSWERS_FOR = new Map(FACET_IDS.map((id) => [id, FACET_IDS.filter((f) => standsFor(f) === id)]))

/** The wishes as places are asked about them: each skill once, always in the order of the taxonomy. */
function asked(wishes: readonly Wish[]): Wish[] {
  const needs = FACET_IDS.flatMap((id) => {
    const same = wishes.filter((w) => standsFor(w.facet) === id)
    return same.length > 0 ? [{ facet: id, main: same.some((w) => w.main) }] : []
  })
  return needs.length > 1 ? needs : needs.map((n) => ({ ...n, main: true }))
}

/** Where a job lies on the compass, in degrees. A main skill counts double there, and nowhere else. */
export function bearing(wishes: readonly Wish[]): number {
  return direction(Object.fromEntries(asked(wishes).map((w) => [w.facet, w.main ? 2 : 1]))).angle
}

/**
 * The best quest for these wishes. Whatever does not fit stands in `left` with the reason.
 * `minutes` can only make it shorter, `near` are places that open quests use already, and `without`
 * places that must not be used.
 */
export function assemble(
  wishes: readonly Wish[],
  level: 1 | 2 | 3,
  { places, minutes = Number.POSITIVE_INFINITY, near = new Set(), without = new Set() }: { places: readonly PlaceCard[]; minutes?: number; near?: ReadonlySet<StationId>; without?: ReadonlySet<StationId> },
): Assembly {
  for (const { facet: id } of wishes) if (facet(id).offer === 'no' || facet(id).report === 'player') throw new Error(`no House can ask for ${id}: only the player is told about it`)
  const needs = asked(wishes)
  const room = Math.min(minutes, longest(needs.length))
  const open = places.filter((p) => !without.has(p.station) && serves(p, needs)).sort((a, b) => STATION_IDS.indexOf(a.station) - STATION_IDS.indexOf(b.station))
  const equal = least(
    setsOf(open, (set) => set.length <= PLACES_AT_MOST && lengthOf(set, level) <= room),
    (set) => seen(set, needs),
  )
  const rated = equal.map((set) => {
    const certainty = certaintyAfter(set, level)
    return { set, told: needs.filter((n) => set.some((p) => says(p, n.facet) > 0)).map((n) => ({ facet: n.facet, certainty: certainty(n.facet), counts: n.main ? MAIN : 1 })) }
  })
  const [{ set, told } = { set: [], told: [] }] = least(rated, (r) => {
    const brought = r.set.filter((p) => near.has(p.station)).reduce((sum, p) => sum + minutesAt(p, level), 0)
    // In thousandths, so that no machine finds a difference where there is none.
    return [Math.round(1000 * (MINUTE * (lengthOf(r.set, level) - SHARED * brought) - r.told.reduce((sum, t) => sum + t.counts * t.certainty, 0)))]
  })

  const stops = inOrder(set, needs, level).map((p): Stop => ({ station: p.station, band: level, about: needs.filter((n) => says(p, n.facet) > 0).map((n) => n.facet) }))
  return {
    stops,
    nightAfter: stops.length < 3 ? 0 : 2,
    minutes: Math.round(lengthOf(set, level)),
    coverage: told.map(({ facet: id, certainty }) => ({ facet: id, certainty, stations: stops.filter((s) => s.about.includes(id)).map((s) => s.station) })),
    left: needs.filter((n) => told.every((t) => t.facet !== n.facet)).map(({ facet: id }) => ({ facet: id, why: open.some((p) => says(p, id) > 0) ? 'no-time' : 'no-place' })),
  }
}

/** How much a place says about a skill: 1 when it is built for it, 0.5 when it also speaks of it. */
function says(place: PlaceCard, id: FacetId): number {
  return Math.max(0, ...(ANSWERS_FOR.get(id) ?? []).map((f) => place.claims[f] ?? 0))
}

/** Whether a place may be used at all. One that only suits some jobs waits until somebody asks for just that; it is never added for the other things it shows. */
function serves(place: PlaceCard, needs: readonly Wish[]): boolean {
  const about = needs.filter((n) => says(place, n.facet) > 0)
  return place.onlyIf === null ? about.length > 0 : about.some((n) => facet(n.facet).offer === 'conditional')
}

/** Usual minutes from the call to the end. */
function lengthOf(set: readonly PlaceCard[], level: Band): number {
  return set.reduce((sum, p) => sum + minutesAt(p, level), TIME.story[set.length] ?? 0)
}

function minutesAt(place: PlaceCard, level: Band): number {
  return place.minutes[COLUMN[level]]
}

/** Every set of places that fits, the empty one first. A set that does not fit cannot be saved by adding to it. */
function* setsOf(open: readonly PlaceCard[], fits: (set: readonly PlaceCard[]) => boolean, set: PlaceCard[] = []): Generator<PlaceCard[]> {
  yield set
  for (const [i, place] of open.entries()) if (fits([...set, place])) yield* setsOf(open.slice(i + 1), fits, [...set, place])
}

/**
 * What comes first when sets of places are compared:
 *   1. every skill is looked at; where not all of them can be, the main ones are;
 *   2. the main ones get a second place, because one place alone cannot tell a skill from a knack for that place.
 *
 * What is equal so far is told apart by what people are expected to have shown at the end, a main
 * skill counting double, against the time it takes them.
 */
function seen(set: readonly PlaceCard[], needs: readonly Wish[]): number[] {
  const main = needs.filter((n) => n.main)
  const lookedAt = (list: readonly Wish[], times: number): number => list.filter((n) => set.filter((p) => says(p, n.facet) > 0).length >= times).length
  return [-lookedAt(main, 1), -lookedAt(needs, 1), -lookedAt(main, 2)]
}

/**
 * The order of the stops, the same for everybody who applies: no two places of the same kind of work
 * in a row where that can be avoided, a gentle one first, and then the shortest way along the river.
 */
function inOrder(chosen: readonly PlaceCard[], needs: readonly Wish[], level: Band): PlaceCard[] {
  const gentlest = Math.max(...chosen.map((p) => gentleness(p, level)))
  const hard = chosen.filter((p) => gentleness(p, level) < gentlest - ALIKE)
  const angle = bearing(needs)
  const springs = least(SPRINGS, (s) => [apart(s.angle, angle)]).map((s) => s.id)
  const [order = []] = least(ordersOf(chosen), (stops) => [
    stops.filter((p, i) => sameWork(p, stops[i + 1])).length,
    hard.some((p) => p === stops[0]) ? 1 : 0,
    walk([...stops.map((p) => spotsOf(p.station)), springs]),
  ])
  return order
}

function* ordersOf(rest: readonly PlaceCard[], order: PlaceCard[] = []): Generator<PlaceCard[]> {
  if (rest.length === 0) yield order
  for (const next of rest) yield* ordersOf(rest.filter((p) => p !== next), [...order, next])
}

/** Two places ask for the same kind of work when they are built for skills of the same part of the compass. */
function sameWork(place: PlaceCard, next: PlaceCard | undefined): boolean {
  const parts = next ? work(next) : []
  return work(place).some((d) => parts.includes(d))
}

function work(place: PlaceCard): DomainId[] {
  const most = Math.max(...Object.values(place.claims))
  return FACET_IDS.filter((id) => place.claims[id] === most).map((id) => facet(id).domain)
}

/** Metres from the hub along the river, stopping once in every group of spots, wherever that is shortest. */
function walk(groups: ReadonlyArray<readonly string[]>): number {
  let reached = new Map([['hub', 0]])
  for (const group of groups) reached = new Map(group.map((to) => [to, Math.min(...[...reached].map(([from, walked]) => walked + wayBetween(from, to).length))]))
  return Math.min(...reached.values())
}
