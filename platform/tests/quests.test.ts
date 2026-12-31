import { describe, expect, it } from 'vitest'
import { createRng, type Rng } from '@/core/rng'
import roles from '@/data/roles.json'
import { FRONT_IDS } from '@/hiring/model'
import { same, type Text } from '@/i18n/text'
import { assemble, bearing, type Assembly, type Wish } from '@/quests/assemble'
import { drawAtlas, redrawAtlas, type Atlas, type PlacedJob } from '@/quests/atlas'
import { catalogue, everyPlace, placeCard, type PlaceCard } from '@/quests/catalogue'
import { Quest, STORY_IDS, type StoryId } from '@/quests/model'
import { certaintyAfter } from '@/quests/outlook'
import { STORIES, storyFor } from '@/quests/stories'
import { calibrationOf, declareObservables, difficultyAt, observable } from '@/science/calibration'
import { STATION_IDS, type StationId } from '@/science/evidence'
import { logistic } from '@/science/gaussian'
import { facetStanding, newProfile, takeIn } from '@/science/measure'
import { drawPerson, present } from '@/science/people'
import { FACETS, facet, isFacetId, type FacetId } from '@/science/taxonomy'
import { STATIONS } from '@/stations'
import { isBuilt } from '@/stations/common'
import { armId, ARMS, course, ringOf, spot, SPOTS } from '@/world/land'
import { PLACES, PLANNED } from './fixtures/places'

type Level = 1 | 2 | 3
const LEVELS: readonly Level[] = [1, 2, 3]

/** Skills by name; a star marks a main one. */
function wish(...skills: string[]): Wish[] {
  return skills.map((s) => {
    const id = s.replace('*', '')
    if (!isFacetId(id)) throw new Error(id)
    return { facet: id, main: s.endsWith('*') }
  })
}

const stations = (a: Assembly): StationId[] => a.stops.map((s) => s.station)
const askable = FACETS.filter((f) => f.offer !== 'no' && f.report !== 'player').map((f) => f.id)

function randomWishes(rng: Rng, most = 3): Wish[] {
  return rng.shuffle(askable).slice(0, rng.int(1, most)).map((id) => ({ facet: id, main: rng.chance(0.4) }))
}

function permutations<T>(items: readonly T[]): T[][] {
  return items.length === 0 ? [[]] : items.flatMap((x, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [x, ...rest]))
}

/** Every way to pick one of the spots of each station, from the map itself. */
function spotLists(list: readonly StationId[]): string[][] {
  return list.reduce<string[][]>((all, id) => all.flatMap((l) => SPOTS.filter((s) => s.station === id).map((s) => [...l, s.id])), [[]])
}

describe('the catalogue', () => {
  it('lists every finished place that speaks of a skill, always in the same order', () => {
    const finished = Object.values(STATIONS).filter((s) => isBuilt(s) && Object.keys(s.claims).length > 0)
    const ids = catalogue().map((p) => p.station)
    expect([...ids].sort()).toEqual(finished.map((s) => s.id).sort())
    expect(ids).toEqual(STATION_IDS.filter((id) => ids.includes(id)))
    expect(ids).not.toContain('baseline')
    expect(ids).not.toContain('canyon')
  })

  it('says of a place what the place says of itself', () => {
    for (const card of catalogue()) {
      const s = STATIONS[card.station]
      expect(placeCard(card.station).edition).toBe(s.edition)
      for (const key of ['name', 'pitch', 'notice', 'shows', 'silent', 'onlyIf', 'claims', 'families', 'minutes'] as const) expect(card[key], key).toEqual(s[key])
      for (const band of LEVELS) expect(card.yields(band)).toEqual(s.yields(band))
    }
  })

  it('makes quests only of places with a landscape, and keeps their order as the land grows', () => {
    const before = catalogue().map((p) => p.station)
    expect(before).toEqual(everyPlace().map((p) => p.station).filter((id) => isBuilt(STATIONS[id])))
    // Whatever is not built yet is put next to the finished places for a moment, the last one first.
    const were = { ...STATIONS }
    for (const id of STATION_IDS.toReversed().filter((id) => !(id in were) || !isBuilt(were[id])))
      STATIONS[id] = { ...STATIONS.cistern, id, claims: id === 'canyon' || id === 'baseline' ? {} : { sequencing: 1 } }
    try {
      expect(catalogue().map((p) => p.station)).toEqual(['cistern', 'caravan', 'watch', 'aqueduct', 'treaty', 'storm', 'heliograph', 'mast', 'oasis', 'herald', 'crossing', 'spans', 'tales'])
      expect(() => placeCard('canyon')).toThrow(/canyon/)
      expect(placeCard('tales').station).toBe('tales')
    } finally {
      for (const id of STATION_IDS) if (id in were) STATIONS[id] = were[id]
      else Reflect.deleteProperty(STATIONS, id)
    }
    expect(catalogue().map((p) => p.station)).toEqual(before)
  })

  it('has no card for a place that is not there', () => {
    expect(() => placeCard('baseline')).toThrow(/baseline/)
  })
})

describe('putting a quest together', () => {
  /** Only these places of the land. */
  const only = (...ids: StationId[]): PlaceCard[] => PLACES.filter((p) => ids.includes(p.station))

  it('adds up the minutes as one would on paper', () => {
    // The story takes 7.5, 9.5 or 12 minutes with one, two or three places. The first tries are part of a place.
    const one = assemble(wish('vigilance'), 2, { places: PLACES })
    expect(stations(one)).toEqual(['watch'])
    expect(one.minutes).toBe(Math.round(7.5 + 12))
    const two = assemble(wish('cause', 'sequencing'), 1, { places: only('cistern', 'caravan') })
    expect([...stations(two)].sort()).toEqual(['caravan', 'cistern'])
    expect(two.minutes).toBe(Math.round(9.5 + 9 + 10))
    const three = assemble(wish('cause', 'sequencing', 'precision'), 1, { places: only('cistern', 'caravan', 'aqueduct') })
    expect([...stations(three)].sort()).toEqual(['aqueduct', 'caravan', 'cistern'])
    expect(three.minutes).toBe(12 + 9 + 10 + 11)
  })

  it('takes a second place for a main skill, and for a skill that is asked for alone', () => {
    expect(stations(assemble(wish('cause'), 2, { places: PLACES })).sort()).toEqual(['cistern', 'oasis'])
    // 9.5 + 12 + 11 = 32.5 minutes just fit; with less there is no second place.
    expect(stations(assemble(wish('cause'), 2, { places: PLACES, minutes: 32.5 }))).toHaveLength(2)
    expect(stations(assemble(wish('cause'), 2, { places: PLACES, minutes: 32 }))).toEqual(['cistern'])
    const both = (...skills: string[]): StationId[] => stations(assemble(wish(...skills), 2, { places: only('cistern', 'oasis', 'caravan') })).sort()
    expect(both('cause*', 'sequencing')).toEqual(['caravan', 'cistern'])
    expect(assemble(wish('support*', 'sharing'), 2, { places: PLACES }).coverage.find((c) => c.facet === 'support')?.stations.length).toBeGreaterThanOrEqual(2)
    // Without a main one, each of the two skills has its best place, and one of them a second one, because that place is there anyway.
    expect(stations(assemble(wish('support', 'sharing'), 2, { places: PLACES })).sort()).toEqual(['heliograph', 'mast'])
  })

  it('keeps to 35 minutes for one skill and to 45 for more, and a House can only make it shorter', () => {
    const rng = createRng('time')
    for (let round = 0; round < 60; round++) {
      const wishes = randomWishes(rng)
      const level = rng.pick(LEVELS)
      const skills = new Set(wishes.map((w) => facet(w.facet).mergedWith ?? w.facet)).size
      const usual = assemble(wishes, level, { places: PLACES })
      expect(usual.minutes).toBeLessThanOrEqual(skills > 1 ? 45 : 35)
      expect(assemble(wishes, level, { places: PLACES, minutes: 500 })).toEqual(usual)
      expect(assemble(wishes, level, { places: PLACES, minutes: 25 }).minutes).toBeLessThanOrEqual(25)
    }
  })

  it('asks for more minutes only where they tell something', () => {
    // The Mast looks at judgement too, but not much more than the Carpet does alone. Ten minutes for a hundredth are too many.
    const places = PLACES.map((p) => (p.station === 'mast' ? { ...p, yields: () => [] } : p))
    expect(stations(assemble(wish('negotiation', 'judgement'), 2, { places }))).toEqual(['treaty'])
    // The same skills, and a neighbour that tells a lot about one of them.
    const rich = PLACES.map((p) => (p.station === 'mast' ? { ...p, yields: (band: Level) => [{ observable: 'planned.treaty.3', level: band, of: 40 }] } : p))
    expect(stations(assemble(wish('negotiation', 'judgement'), 2, { places: rich })).sort()).toEqual(['mast', 'treaty'])
  })

  it('says what it leaves out and why', () => {
    expect(assemble(wish('flexibility'), 2, { places: PLACES, without: new Set<StationId>(['caravan', 'oasis']) }).left).toEqual([{ facet: 'flexibility', why: 'no-place' }])
    expect(assemble(wish('cause'), 2, { places: PLACES, minutes: 15 })).toEqual({ stops: [], nightAfter: 0, minutes: 0, coverage: [], left: [{ facet: 'cause', why: 'no-time' }] })
    // Each of the three has a place of its own, and three places do not fit into half an hour.
    const short = assemble(wish('leading*', 'negotiation', 'ideas'), 2, { places: PLACES, minutes: 32 })
    expect(stations(short)).toHaveLength(2)
    expect(short.left).toHaveLength(1)
    expect(short.left[0]?.why).toBe('no-time')
    expect(assemble(wish('leading*', 'negotiation', 'ideas'), 2, { places: PLACES }).left).toEqual([])
    expect(assemble([], 2, { places: PLACES })).toEqual({ stops: [], nightAfter: 0, minutes: 0, coverage: [], left: [] })
  })

  it('keeps the main skill when not everything fits', () => {
    // One place fits. The heliograph would show two of the three skills, but the main one is planning ahead.
    const a = assemble(wish('sequencing*', 'sharing', 'support'), 2, { places: PLACES, minutes: 22 })
    expect(stations(a)).toEqual(['caravan'])
    expect(a.left.map((l) => l.why)).toEqual(['no-time', 'no-time'])
  })

  it('never slips in a place that only some jobs are about', () => {
    // The watch also shows precision, the storm also shows priorities: neither comes unless somebody asks for what it is about.
    for (const level of LEVELS) {
      expect(stations(assemble(wish('precision*', 'flexibility'), level, { places: PLACES }))).not.toContain('watch')
      expect(stations(assemble(wish('prioritising'), level, { places: PLACES }))).toEqual(['caravan'])
    }
    const asked = assemble(wish('pressure'), 2, { places: PLACES })
    expect(asked.stops).toEqual([{ station: 'storm', band: 2, about: ['pressure'] }])
    expect(assemble(wish('pressure', 'prioritising'), 2, { places: PLACES }).stops.find((s) => s.station === 'storm')?.about).toEqual(['prioritising', 'pressure'])
  })

  it('refuses the two skills that only the player is told about, and no other', () => {
    for (const { id } of FACETS) {
      const ask = (): Assembly => assemble([{ facet: id, main: false }], 2, { places: PLACES })
      if (id === 'fairness' || id === 'curiosity') expect(ask).toThrow(id)
      else expect(ask).not.toThrow()
    }
  })

  it('never holds more than three places, however much is asked and however short they are', () => {
    const everything = askable.map((id) => ({ facet: id, main: true }))
    const places = PLACES.map((p): PlaceCard => ({ ...p, minutes: [2, 2, 2] }))
    const a = assemble(everything, 3, { places, minutes: Number.POSITIVE_INFINITY })
    expect(a.stops).toHaveLength(3)
    expect(a.left.length).toBeGreaterThan(0)
  })

  it('asks about two skills as one while nobody can tell them apart', () => {
    expect(facet('systems').mergedWith).toBe('cause')
    const together = assemble(wish('systems', 'cause*'), 2, { places: PLACES })
    expect(together).toEqual(assemble(wish('cause*'), 2, { places: PLACES }))
    expect(assemble(wish('systems'), 2, { places: PLACES })).toEqual(assemble(wish('cause'), 2, { places: PLACES }))
    expect(together.stops.map((s) => s.about)).toEqual([['cause'], ['cause']])
  })

  it('prefers a place for the skill itself to one for a skill it stands for', () => {
    // The Melon Tree is built for systems, which stands under causes until a pilot separates the two. It says less about causes.
    for (const level of LEVELS) expect(stations(assemble(wish('cause', 'sequencing'), level, { places: PLACES })).sort()).toEqual(['caravan', 'cistern'])
  })

  it('prefers places that open quests use, where nothing much speaks against it', () => {
    /** Three places that tell the same in the same time. */
    const alike = PLACES.filter((p) => ['aqueduct', 'crossing', 'spans'].includes(p.station)).map((p): PlaceCard => ({ ...p, claims: { sequencing: 1 }, minutes: [10, 10, 10], yields: (level) => [{ observable: 'planned.caravan.0', level, of: 14 }] }))
    const first = (places: PlaceCard[], ...near: StationId[]): StationId[] => stations(assemble(wish('sequencing', 'cause'), 2, { places: [...places, ...only('cistern')], near: new Set(near), minutes: 35 })).filter((id) => id !== 'cistern')
    expect(first(alike)).toHaveLength(1)
    for (const id of ['aqueduct', 'crossing', 'spans'] as const) expect(first(alike, id)).toEqual([id])
    // But a neighbour is no reason for a place that tells much less.
    const poor = alike.map((p) => (p.station === 'spans' ? { ...p, yields: (level: Level) => [{ observable: 'planned.caravan.0', level, of: 1 }] } : p))
    expect(first(poor, 'spans')).not.toEqual(['spans'])
  })

  it('stays away from places that rest', () => {
    const a = assemble(wish('support'), 2, { places: PLACES, without: new Set<StationId>(['tales']) })
    expect([...stations(a)].sort()).toEqual(['heliograph', 'mast'])
  })

  it('finds the best set there is, checked against every set', () => {
    const speaks = (p: PlaceCard, id: FacetId): number => (id === 'cause' ? Math.max(p.claims.cause ?? 0, p.claims.systems ?? 0) : (p.claims[id] ?? 0))
    const rng = createRng('every set')
    const known = new Map<string, (id: FacetId) => number>()
    const surely = (set: readonly PlaceCard[], level: Level): ((id: FacetId) => number) => {
      const key = `${level} ${set.map((p) => p.station).join(' ')}`
      const sure = known.get(key) ?? certaintyAfter(set, level)
      known.set(key, sure)
      return sure
    }
    let weighed = 0
    for (let round = 0; round < 120; round++) {
      const wishes = randomWishes(rng)
      const level = rng.pick(LEVELS)
      const minutes = rng.pick([20, 28, 35, 45, 90])
      const near = new Set(rng.shuffle(PLACES).slice(0, rng.int(0, 5)).map((p) => p.station))
      const without = new Set(rng.shuffle(PLACES).slice(0, rng.int(0, 3)).map((p) => p.station))
      // One skill for the two that cannot be told apart, main if either is. A skill alone is the main one.
      const needs = new Map<FacetId, boolean>()
      for (const w of wishes) needs.set(w.facet === 'systems' ? 'cause' : w.facet, w.main || (needs.get(w.facet === 'systems' ? 'cause' : w.facet) ?? false))
      if (needs.size === 1) for (const id of needs.keys()) needs.set(id, true)
      const room = Math.min(minutes, needs.size > 1 ? 45 : 35)
      const at = (p: PlaceCard): number => p.minutes[([0, 1, 2] as const)[level - 1] ?? 0]
      const length = (set: readonly PlaceCard[]): number => set.reduce((t, p) => t + at(p), [0, 7.5, 9.5, 12][set.length] ?? 999)
      const open = PLACES.filter((p) => !without.has(p.station) && (p.station !== 'watch' || needs.has('vigilance')) && (p.station !== 'storm' || needs.has('pressure')) && [...needs.keys()].some((id) => speaks(p, id) > 0))
      let left: PlaceCard[][] = []
      for (let bits = 0; bits < 2 ** open.length; bits++) {
        const set = open.filter((_, i) => bits & (1 << i))
        if (set.length <= 3 && length(set) <= room) left.push(set)
      }
      const count = (set: PlaceCard[], times: number, mainOnly: boolean): number => [...needs].filter(([id, main]) => (main || !mainOnly) && set.filter((p) => speaks(p, id) > 0).length >= times).length
      // One reason after the other, each time keeping only the best.
      for (const reason of [(set: PlaceCard[]) => count(set, 1, true), (set: PlaceCard[]) => count(set, 1, false), (set: PlaceCard[]) => count(set, 2, true)]) {
        const top = Math.max(...left.map(reason))
        left = left.filter((set) => reason(set) === top)
      }
      // Then what it is expected to tell, a main skill counting double, against a hundredth for every minute; shared places cost half.
      const worth = (set: readonly PlaceCard[]): number => {
        const sure = surely(set, level)
        const told = [...needs].reduce((t, [id, main]) => t + (set.some((p) => speaks(p, id) > 0) ? (main ? 2 : 1) * sure(id) : 0), 0)
        return told - 0.01 * (length(set) - set.reduce((t, p) => t + (near.has(p.station) ? at(p) / 2 : 0), 0))
      }
      if (left.length > 1) weighed++
      const found = assemble(wishes, level, { places: PLACES, minutes, near, without })
      const mine = PLACES.filter((p) => stations(found).includes(p.station))
      expect(left.map((set) => set.map((p) => p.station).sort().join(' ')), JSON.stringify({ wishes, level, minutes })).toContain([...stations(found)].sort().join(' '))
      expect(worth(mine), JSON.stringify({ wishes, level, minutes })).toBeGreaterThan(Math.max(...left.map(worth)) - 0.0011)
    }
    expect(weighed, 'the cases should include sets that have to be weighed').toBeGreaterThan(40)
  })

  it('takes the place that tells more, and the shorter one when both tell the same', () => {
    /** Two places built for the same skill, which differ only in how many chances they give and in how long they take. */
    const winner = (crossing: { chances: number; minutes: number }, spans: { chances: number; minutes: number }): StationId[] =>
      stations(assemble(wish('sequencing'), 2, {
        minutes: 20,
        places: Object.entries({ crossing, spans }).flatMap(([id, { chances, minutes }]) =>
          PLACES.filter((p) => p.station === id).map((p): PlaceCard => ({ ...p, claims: { sequencing: 1 }, minutes: [minutes, minutes, minutes], yields: (level) => [{ observable: 'planned.caravan.0', level, of: chances }] })),
        ),
      }))
    expect(winner({ chances: 14, minutes: 10 }, { chances: 4, minutes: 8 })).toEqual(['crossing'])
    expect(winner({ chances: 4, minutes: 8 }, { chances: 14, minutes: 10 })).toEqual(['spans'])
    expect(winner({ chances: 14, minutes: 8 }, { chances: 14, minutes: 10 })).toEqual(['crossing'])
    expect(winner({ chances: 14, minutes: 10 }, { chances: 14, minutes: 8 })).toEqual(['spans'])
  })

  it('gives the same quest whatever the order of wishes and places', () => {
    const rng = createRng('shuffled')
    for (let round = 0; round < 40; round++) {
      const wishes = randomWishes(rng)
      const level = rng.pick(LEVELS)
      const minutes = rng.pick([25, 35, 45])
      const first = assemble(wishes, level, { places: PLACES, minutes })
      expect(assemble(rng.shuffle(wishes), level, { places: rng.shuffle(PLACES), minutes })).toEqual(first)
    }
  })

  it('answers for every skill once, and for nothing else', () => {
    const rng = createRng('answers')
    for (let round = 0; round < 60; round++) {
      const wishes = randomWishes(rng)
      const level = rng.pick(LEVELS)
      const a = assemble(wishes, level, { places: PLACES, minutes: rng.pick([20, 35, 45]) })
      const asked = [...new Set(wishes.map((w) => (w.facet === 'systems' ? 'cause' : w.facet)))].sort()
      expect([...a.coverage, ...a.left].map((c) => c.facet).sort()).toEqual(asked)
      for (const c of a.coverage) expect(c.stations).toEqual(a.stops.filter((s) => s.about.includes(c.facet)).map((s) => s.station))
      for (const s of a.stops) {
        expect(s.band).toBe(level)
        const claims = PLACES.find((p) => p.station === s.station)?.claims ?? {}
        for (const id of s.about) expect(claims[id] ?? (id === 'cause' ? claims.systems : undefined), `${s.station} ${id}`).toBeGreaterThan(0)
      }
      if (a.stops.length > 0) expect(Quest.safeParse({ story: 'bell', stops: a.stops, nightAfter: a.nightAfter, minutes: a.minutes }).success).toBe(true)
    }
  })

  it('lets night fall after the second of three places, and never on a shorter road', () => {
    const skills = ['cause', 'sequencing', 'precision']
    for (const [i, night] of [0, 0, 0, 2].entries()) {
      const a = assemble(wish(...skills.slice(0, i)), 1, { places: only('cistern', 'caravan', 'aqueduct') })
      expect(a.stops, `${i} skills`).toHaveLength(i)
      expect(a.nightAfter, `${i} places`).toBe(night)
    }
  })
})

describe('the order of the places', () => {
  /** What each place is built for, by the part of the compass, read off the design by hand. */
  const KIND: Partial<Record<StationId, readonly string[]>> = {
    cistern: ['reasoning'], caravan: ['planning'], watch: ['rigour'], aqueduct: ['rigour'], treaty: ['influence'], storm: ['planning'], heliograph: ['cooperation'],
    mast: ['influence'], oasis: ['reasoning', 'planning'], herald: ['influence'], crossing: ['creativity'], spans: ['tenacity'], tales: ['cooperation'],
  }
  const repeats = (list: readonly StationId[]): number => list.filter((id, i) => i > 0 && KIND[id]?.some((k) => KIND[list[i - 1] ?? 'baseline']?.includes(k))).length

  /** The same tasks at every place: planning ahead, as often and as hard as told here. */
  const tasks = (level: Level, of = 14): Array<{ observable: string; level: number; of: number }> => [{ observable: 'planned.caravan.0', level, of }]

  it('changes the kind of work from place to place, then takes the shortest way', () => {
    const rng = createRng('orders')
    const alike = PLACES.map((p): PlaceCard => ({ ...p, yields: () => tasks(2) }))
    for (let round = 0; round < 40; round++) {
      const wishes = randomWishes(rng)
      const a = stations(assemble(wishes, 2, { places: alike }))
      // The springs point outwards from the hub; the road ends at the one closest to where the job points.
      const off = (id: string): number => {
        const { x, z } = spot(id)
        const angle = (bearing(wishes) * Math.PI) / 180
        return Math.abs(Math.atan2(x * Math.cos(angle) + z * Math.sin(angle), x * Math.sin(angle) - z * Math.cos(angle)))
      }
      const end = SPOTS.filter((s) => s.kind === 'spring').reduce((best, s) => (off(s.id) < off(best.id) ? s : best)).id
      const metres = (list: readonly StationId[]): number => Math.min(...spotLists(list).map((spots) => course(['hub', ...spots, end]).length))
      const all = permutations(a)
      const fewest = Math.min(...all.map(repeats))
      expect(repeats(a)).toBe(fewest)
      // All places are equally gentle here, so only the way is left to decide.
      expect(metres(a)).toBe(Math.min(...all.filter((o) => repeats(o) === fewest).map(metres)))
    }
  })

  it('begins with a gentle place', () => {
    const order = (yields: (station: StationId) => ReturnType<typeof tasks>): StationId[] =>
      stations(assemble(wish('support*', 'sharing'), 2, { places: PLACES.filter((p) => p.station === 'heliograph' || p.station === 'tales').map((p): PlaceCard => ({ ...p, yields: () => yields(p.station) })) }))
    // One place at a time offers only hard tasks, and the other only easy ones or none that count.
    for (const hard of ['heliograph', 'tales'] as const) for (const other of [tasks(1), []]) {
      const way = order((station) => (station === hard ? tasks(3) : other))
      expect(way).toHaveLength(2)
      expect(way[1]).toBe(hard)
    }
    // One hard chance among many easy ones does not make a place hard: then the shorter way decides again, and it leads past the Last Light first.
    for (const mixed of [tasks(1), [...tasks(3, 1), ...tasks(1)]]) expect(order((station) => (station === 'heliograph' ? mixed : tasks(1)))).toEqual(['heliograph', 'tales'])
  })
})

describe('what a quest is expected to tell', () => {
  it('agrees with the tools of the measurement study', () => {
    // Two places as the study had them: one with 24 chances of sharing and 8 of support, the other with 16 of support and 8 of initiative.
    // Reference: research/r10-tools/measure.ts with ease .35, a knack of .95 per place, a form of .85 per visit and the prior of the taxonomy.
    //   Belief.updateLikelihood on what 3000 drawn strangers do, on average:          support .5125, sharing .4197
    //   plannedCertainty, the noise of each block averaged over the people who come:  support .4984, sharing .3945
    // The second reads every block along a straight line and so gets a little less out of it. Fed with the noise of
    // somebody exactly average it says .5956 and .5120, which is more than people get.
    declareObservables((['sharing', 'support', 'initiative'] as const).map((id) => ({
      id: `study.${id}`, name: same(id), counts: same('Study.'), loads: { [id]: 1 }, kind: 'ability', use: 'scored', guess: 0.1, start: { slope: 1.2, difficulty: [-0.8, -0.2, 0.4] }, sources: [],
    })))
    const place = (station: StationId, chances: Partial<Record<'sharing' | 'support' | 'initiative', number>>): PlaceCard => ({
      ...(PLACES.find((p) => p.station === station) as PlaceCard),
      yields: (level) => Object.entries(chances).map(([id, of]) => ({ observable: `study.${id}`, level, of })),
    })
    const sure = certaintyAfter([place('heliograph', { sharing: 24, support: 8 }), place('tales', { support: 16, initiative: 8 })], 2)
    expect(Math.abs(sure('support') - 0.5125)).toBeLessThan(0.01)
    expect(Math.abs(sure('sharing') - 0.4197)).toBeLessThan(0.01)
    expect(Math.abs(sure('support') - 0.4984)).toBeLessThan(0.03)
    expect(Math.abs(sure('sharing') - 0.3945)).toBeLessThan(0.03)
  })

  it('is the average over everything that can happen, each weighed by how likely it is', () => {
    /** With one kind of chance per place every outcome can be listed, and the model itself says how likely each one is. */
    function average(id: FacetId, places: readonly PlaceCard[], level: Level, profile = newProfile()): number {
      const [place, ...rest] = places
      if (!place) return facetStanding(profile, id).certainty
      const evidence = place.yields(level).map((y, episode) => ({ ...y, episode, hits: 0 }))
      const [chance] = evidence
      if (!chance || evidence.length > 1) throw new Error(place.station)
      let sum = 0
      let ways = 1
      for (let hits = 0; hits <= chance.of; hits++) {
        const after = takeIn(profile, { station: place.station, day: 0, familiar: 0, evidence: [{ ...chance, hits }] })
        sum += ways * Math.exp(after.forecasts[0]?.logScore ?? 0) * average(id, rest, level, after.profile)
        ways *= (chance.of - hits) / (hits + 1)
      }
      return sum
    }
    /** The place with only its first chances that are most of all about one skill, or about the skill this one stands for. */
    const only = (station: StationId, id: FacetId): PlaceCard => {
      const place = PLACES.find((p) => p.station === station)
      const at = PLANNED.find((p) => p.station === station)?.gives.findIndex((g) => {
        const [most] = Object.entries(g.loads).toSorted((a, b) => b[1] - a[1])
        return most !== undefined && isFacetId(most[0]) && (facet(most[0]).mergedWith ?? most[0]) === id
      }) ?? -1
      if (!place || at < 0) throw new Error(`${station} ${id}`)
      return { ...place, claims: { [id]: 1 }, yields: (band) => place.yields(band).slice(at, at + 1) }
    }
    const cases: Array<[FacetId, StationId[]]> = [['cause', ['oasis']], ['sequencing', ['caravan']], ['precision', ['aqueduct']], ['negotiation', ['treaty']], ['ideas', ['crossing']], ['support', ['tales', 'mast']], ['cause', ['cistern', 'oasis']]]
    for (const [id, list] of cases) for (const level of LEVELS) {
      const places = list.map((station) => only(station, id))
      expect(Math.abs(certaintyAfter(places, level)(id) - average(id, places, level)), `${id} at ${list.join(' and ')}, level ${level}`).toBeLessThan(0.01)
    }
  })

  it('is asked at the level of the job', () => {
    // These places have something to do at the highest level only.
    const places = PLACES.map((p) => ({ ...p, yields: (band: Level) => (band === 3 ? p.yields(band) : []) }))
    const sure = (level: Level): number => assemble(wish('support'), level, { places }).coverage[0]?.certainty ?? Number.NaN
    expect([sure(1), sure(2)]).toEqual([0, 0])
    expect(sure(3)).toBeGreaterThan(0.25)
  })

  it('is the share of real differences that comes out when synthetic people play it', () => {
    const quest = assemble(wish('support*', 'sharing', 'prioritising'), 2, { places: PLACES })
    expect(quest.stops).toHaveLength(3)
    const rng = createRng('played')
    const people = Array.from({ length: 1500 }, (_, i) => {
      const person = drawPerson(rng.fork(`person ${i}`))
      const profile = quest.stops.reduce((before, { station }) => {
        const who = present(person, station, 0, rng.fork(`day ${i} ${station}`))
        const evidence = (PLACES.find((p) => p.station === station)?.yields(2) ?? []).map((y, k) => {
          const o = observable(y.observable)
          const c = calibrationOf(y.observable)
          const p = o.guess + (1 - o.guess) * logistic(c.slope * (who.behind(o) - difficultyAt(c, y.level)))
          return { ...y, episode: k, hits: Array.from({ length: y.of }, () => rng.chance(p)).filter(Boolean).length }
        })
        return takeIn(before, { station, day: 0, familiar: 0, evidence }).profile
      }, newProfile())
      return { person, profile }
    })
    for (const { facet: id, certainty } of quest.coverage) {
      const share = correlation(people.map((p) => p.person.skill[id]), people.map((p) => facetStanding(p.profile, id).mean)) ** 2
      expect(Math.abs(share - certainty), `${id}: promised ${certainty.toFixed(3)}, came out ${share.toFixed(3)}`).toBeLessThan(0.045)
    }
  })

  it('promises more for two places than for one', () => {
    const one = assemble(wish('support'), 2, { places: PLACES, minutes: 20 }).coverage[0]?.certainty ?? 0
    const two = assemble(wish('support'), 2, { places: PLACES }).coverage[0]?.certainty ?? 0
    expect(two).toBeGreaterThan(one + 0.05)
    expect(two).toBeLessThan(1)
  })
})

function correlation(a: readonly number[], b: readonly number[]): number {
  const mean = (x: readonly number[]): number => x.reduce((s, v) => s + v, 0) / x.length
  const ma = mean(a)
  const mb = mean(b)
  const cov = a.reduce((s, v, i) => s + (v - ma) * ((b[i] ?? 0) - mb), 0)
  return cov / Math.sqrt(a.reduce((s, v) => s + (v - ma) ** 2, 0) * b.reduce((s, v) => s + (v - mb) ** 2, 0))
}

describe('the atlas of open quests', () => {
  /** A board as it might stand: jobs of real roles, asking for one to three skills. */
  function board(size: number, seed: string): PlacedJob[] {
    const rng = createRng(seed)
    return Array.from({ length: size }, (_, i): PlacedJob => {
      const needs = rng.pick(roles).suggested.filter(isFacetId).filter((id) => id !== 'learning').slice(0, rng.int(1, 3)).map((id, k) => ({ facet: id, main: k === 0 }))
      return { id: `j-${i}`, needs, stops: assemble(needs, 2, { places: PLACES, minutes: 45 }).stops }
    })
  }
  const lengths = new Map(ARMS.map((a) => [armId(a), a.length]))
  const metres = (ids: Iterable<string>): number => [...ids].reduce((sum, id) => sum + (lengths.get(id) ?? Number.NaN), 0)
  const springs = SPOTS.filter((s) => s.kind === 'spring')
  /** Degrees between a spring and the direction of a job, by the angle between two arrows from the hub. */
  function off(springId: string, job: PlacedJob): number {
    const { x, z } = spot(springId)
    const a = (bearing(job.needs) * Math.PI) / 180
    return (Math.acos(Math.min(1, (x * Math.sin(a) - z * Math.cos(a)) / Math.hypot(x, z))) * 180) / Math.PI
  }
  const housesAt = (atlas: Atlas, id: string): number => atlas.spots.get(id)?.length ?? 0

  it('leads every quest from the hub through its places to its spring', () => {
    const jobs = board(60, 'courses')
    const atlas = drawAtlas(jobs)
    expect([...atlas.quests.keys()]).toEqual(jobs.map((j) => j.id))
    for (const j of jobs) {
      const q = atlas.quests.get(j.id)
      expect(q?.spots.map((id) => spot(id).station)).toEqual(j.stops.map((s) => s.station))
      expect(q?.course).toEqual(course(['hub', ...(q?.spots ?? []), q?.spring ?? '']))
      expect(spot(q?.spring ?? '').kind).toBe('spring')
    }
  })

  it('leaves out a job whose place is nowhere on the map, and places all the others as if it were not there', () => {
    const jobs = board(6, 'a bad link')
    const lost: PlacedJob = { id: 'j-lost', needs: wish('cause'), stops: [{ station: 'baseline', band: 2, about: ['cause'] }] }
    const atlas = drawAtlas(jobs)
    expect(atlas.quests.size).toBe(6)
    expect(drawAtlas([...jobs.slice(0, 2), lost, ...jobs.slice(2)])).toEqual(atlas)
    expect(redrawAtlas(atlas.quests, [lost, ...jobs])).toEqual(atlas)
  })

  it('knows for every stretch and every spot who uses it, each job once', () => {
    const atlas = drawAtlas(board(50, 'counts'))
    for (const [id, users] of atlas.arms) expect(users).toEqual([...atlas.quests].filter(([, q]) => q.course.arms.some((a) => armId(a) === id)).map(([job]) => job))
    for (const [id, users] of atlas.spots) expect(users).toEqual([...atlas.quests].filter(([, q]) => q.spring === id || q.spots.includes(id)).map(([job]) => job))
    const used = new Set([...atlas.quests.values()].flatMap((q) => q.course.arms.map(armId)))
    expect(new Set(atlas.arms.keys())).toEqual(used)
  })

  it('never moves a job when another one is published', () => {
    const jobs = board(80, 'later')
    const whole = drawAtlas(jobs)
    for (const n of [1, 2, 7, 31, 32, 33, 64]) for (const [id, q] of drawAtlas(jobs.slice(0, n)).quests) expect(whole.quests.get(id)).toEqual(q)
  })

  it('never moves a job when another one closes', () => {
    const rng = createRng('closing')
    let jobs = board(45, 'closing')
    let atlas = drawAtlas(jobs)
    let movedOtherwise = 0
    for (let day = 0; day < 25; day++) {
      const gone = rng.pick(jobs)
      const fresh = { ...rng.pick(jobs), id: `j-new-${day}` }
      jobs = [...jobs.filter((j) => j !== gone), fresh]
      const next = redrawAtlas(atlas.quests, jobs)
      for (const j of jobs) if (j !== fresh) expect(next.quests.get(j.id)).toEqual(atlas.quests.get(j.id))
      expect(next.quests.has(gone.id)).toBe(false)
      for (const users of [...next.arms.values(), ...next.spots.values()]) {
        expect(users).not.toContain(gone.id)
        expect(users.length).toBeGreaterThan(0)
      }
      if ([...drawAtlas(jobs).quests].some(([id, q]) => q.spring !== next.quests.get(id)?.spring)) movedOtherwise++
      atlas = next
    }
    // Drawing from the open jobs alone would have moved somebody: that is why the plots are kept.
    expect(movedOtherwise).toBeGreaterThan(0)
  })

  it('gives a job another plot once it goes through other places, and only then', () => {
    const jobs = board(12, 'changed')
    const before = drawAtlas(jobs)
    const [first, ...rest] = jobs
    if (!first) throw new Error('empty board')
    const other = { ...first, stops: assemble(wish('ideas*', 'persistence'), 2, { places: PLACES }).stops }
    const after = redrawAtlas(before.quests, [other, ...rest])
    expect(after.quests.get(first.id)?.spots.map((id) => spot(id).station)).toEqual(other.stops.map((s) => s.station))
    for (const j of rest) expect(after.quests.get(j.id)).toEqual(before.quests.get(j.id))
    expect(redrawAtlas(before.quests, jobs)).toEqual(before)
  })

  it('takes the plot that leaves real rides, then needs the least new river, then the shortest way, checked against every plot', () => {
    for (const seed of ['one', 'two', 'three']) {
      const jobs = board(40, seed)
      const atlas = drawAtlas(jobs)
      jobs.forEach((job, k) => {
        const before = drawAtlas(jobs.slice(0, k))
        const free = springs.filter((s) => housesAt(before, s.id) === 0)
        const near = (free.length > 0 ? free : springs).filter((s) => off(s.id, job) <= 22.5)
        const fewest = Math.min(...near.map((s) => housesAt(before, s.id)))
        const closest = Math.min(...free.map((s) => off(s.id, job)))
        const allowed = near.length > 0 ? near.filter((s) => housesAt(before, s.id) === fewest) : free.filter((s) => off(s.id, job) < closest + 1e-6)
        const plots = allowed.flatMap((s) => spotLists(job.stops.map((x) => x.station)).map((spots) => {
          const c = course(['hub', ...spots, s.id])
          // From bank to bank, what each ride after the first place lacks to a quarter of a kilometre, in steps of a minute's walk.
          const lacks = [...spots.slice(1), s.id].map((to, i) => Math.max(0, 240 - (course([spots[i] as string, to]).length - ringOf(spot(spots[i] as string)) - ringOf(spot(to)))))
          return { spring: s.id, hurried: Math.ceil(lacks.reduce((a, b) => a + b, 0) / 60), river: metres(new Set(c.arms.map(armId).filter((id) => !before.arms.has(id)))), length: c.length }
        }))
        const hurried = Math.min(...plots.map((p) => p.hurried))
        const calm = plots.filter((p) => p.hurried === hurried)
        const river = Math.min(...calm.map((p) => p.river))
        const length = Math.min(...calm.filter((p) => p.river === river).map((p) => p.length))
        const got = atlas.quests.get(job.id)
        expect(allowed.map((s) => s.id), job.id).toContain(got?.spring)
        expect(metres(new Set((got?.course.arms ?? []).map(armId).filter((id) => !before.arms.has(id)))), job.id).toBe(river)
        expect(got?.course.length, job.id).toBe(length)
      })
    }
  })

  it('gives every House a spring of its own while there are any, and then lets them share', () => {
    const jobs = board(100, 'springs')
    const full = drawAtlas(jobs.slice(0, springs.length))
    expect(new Set([...full.quests.values()].map((q) => q.spring)).size).toBe(springs.length)
    const crowded = drawAtlas(jobs)
    for (const j of jobs.slice(springs.length)) expect(off(crowded.quests.get(j.id)?.spring ?? '', j)).toBeLessThanOrEqual(22.5)
  })

  it('counts a main skill double when it points a job in its direction', () => {
    const rigour = facet('precision').angle
    const cooperation = facet('support').angle
    expect(bearing(wish('precision', 'support'))).toBeCloseTo((rigour + cooperation) / 2, 6)
    // Two arrows, added by hand. Each is as long as its weight times the weight of its part of the compass: 2 times 2, and 1 times 1.
    const rad = (d: number): number => (d * Math.PI) / 180
    const sum = Math.atan2(4 * Math.sin(rad(rigour)) + Math.sin(rad(cooperation)), 4 * Math.cos(rad(rigour)) + Math.cos(rad(cooperation)))
    expect(bearing(wish('precision*', 'support'))).toBeCloseTo((sum * 180) / Math.PI, 6)
    expect(bearing(wish('systems', 'cause*'))).toBe(bearing(wish('cause')))
  })

  it('shares most of the river between neighbours', () => {
    const jobs = board(20, 'sharing')
    const atlas = drawAtlas(jobs)
    const together = metres(atlas.arms.keys())
    const alone = [...atlas.quests.values()].reduce((sum, q) => sum + metres(new Set(q.course.arms.map(armId))), 0)
    expect(together).toBeLessThan(0.6 * alone)
  })

  it('places three hundred jobs in less than a second', () => {
    const jobs = board(300, 'many')
    const start = performance.now()
    expect(drawAtlas(jobs).quests.size).toBe(300)
    expect(performance.now() - start).toBeLessThan(1000)
  })
})

describe('the stories', () => {
  const NEVER = {
    en: /\b(emotion\w*|stress\w*|anxi\w*|frustrat\w*|mood|calm|composure|honest\w*|integrity|personality|potential|talent\w*|match\w*|rank\w*|intelligen\w*|IQ|resilien\w*|agile|weak\w*|poor\w*|fail\w*|cheat\w*|suspicious)\b/i,
    fr: /(émotion|stress|anxi|frustr|humeur|\bcalme|sang-froid|honnête|intégrité|personnalité|potentiel|talent|\bQI\b|intelligen|résilien|agile|faible|mauvais|échec|échou|trich|suspect|classement)/i,
  }
  /** Nothing in a story may hang on how a place goes: no condition, no thanks for a result, no race against time. */
  const DEPENDS = {
    en: /\b(if you (succeed|manage|win|do|can)|only if|thanks to you|because of you|well done|in time|too late|reward|win|lose|save[ds]?|must)\b/i,
    fr: /(si vous (réussissez|arrivez|gagnez|faites|pouvez)|seulement si|grâce à vous|à cause de vous|bravo|à temps|trop tard|récompens|gagn|perd|sauv|il faut que)/i,
  }
  const texts = (id: StoryId): Array<[string, Text]> => {
    const { name, thread, witness, opening, night, ending } = STORIES[id]
    return Object.entries({ name, thread, witness, opening, night, ending })
  }

  it('are eight, each complete in both languages and written the way we write', () => {
    expect(Object.keys(STORIES)).toEqual([...STORY_IDS])
    for (const id of STORY_IDS) {
      expect(STORIES[id].id).toBe(id)
      for (const [part, { en, fr }] of texts(id)) {
        const where = `${id} ${part}`
        for (const s of [en, fr]) {
          expect(s.trim(), where).toBe(s)
          expect(s, where).not.toBe('')
          expect(s, `${where}: typewriter apostrophe, dash or exclamation mark`).not.toMatch(/['—–!]/)
        }
        // French wants a space before these marks; `spaced` turns it into one that never breaks.
        expect(fr, where).not.toMatch(/[\p{L}\d)][;:?]/u)
        expect(en, where).not.toMatch(NEVER.en)
        expect(fr, where).not.toMatch(NEVER.fr)
        expect(en, where).not.toMatch(DEPENDS.en)
        expect(fr, where).not.toMatch(DEPENDS.fr)
      }
    }
    for (const language of ['en', 'fr'] as const) expect(new Set(STORY_IDS.map((id) => STORIES[id].name[language])).size).toBe(STORY_IDS.length)
  })

  it('fit on a page and can be read aloud', () => {
    for (const id of STORY_IDS) {
      for (const [part, text] of texts(id)) for (const s of [text.en, text.fr]) for (const sentence of s.split(/[.?]\s/)) expect(sentence.split(/\s+/).length, `${id} ${part}: ${sentence}`).toBeLessThanOrEqual(32)
      const { opening, night, ending } = STORIES[id]
      for (const language of ['en', 'fr'] as const) expect(`${opening[language]} ${night[language]} ${ending[language]}`.split(/\s+/).length, id).toBeLessThanOrEqual(160)
    }
  })

  it('suit every kind of House at least twice', () => {
    for (const id of STORY_IDS) for (const front of STORIES[id].suits) expect(FRONT_IDS as readonly string[]).toContain(front)
    for (const front of FRONT_IDS) expect(STORY_IDS.filter((id) => STORIES[id].suits.includes(front)).length, front).toBeGreaterThanOrEqual(2)
  })

  it('begin with one that suits, and are the same for the same job', () => {
    const { stops } = assemble(wish('support*', 'sharing'), 2, { places: PLACES })
    for (const front of FRONT_IDS) {
      const story = storyFor({ front, stops }, [])
      expect(STORIES[story].suits).toContain(front)
      expect(storyFor({ front, stops }, [])).toBe(story)
      // Once it has been told, the next House of the same kind is offered another one.
      expect(storyFor({ front, stops }, [story])).not.toBe(story)
    }
  })

  it('are told equally often, whoever opens a House', () => {
    const rng = createRng('stories')
    const count = (taken: readonly StoryId[]): number[] => STORY_IDS.map((id) => taken.filter((t) => t === id).length)
    for (const fronts of [FRONT_IDS, ['infirmary'] as const, ['loom', 'depot'] as const]) {
      const taken: StoryId[] = []
      for (let i = 0; i < 80; i++) taken.push(storyFor({ front: rng.pick(fronts), stops: assemble(randomWishes(rng), 2, { places: PLACES }).stops }, taken))
      // Eighty jobs, eight stories: ten each, give or take one.
      expect(Math.min(...count(taken)), fronts.join(' ')).toBeGreaterThanOrEqual(9)
      expect(Math.max(...count(taken)), fronts.join(' ')).toBeLessThanOrEqual(11)
    }
  })
})
