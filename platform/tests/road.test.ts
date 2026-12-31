import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { placeCard } from '@/quests/catalogue'
import { Quest, Road } from '@/quests/model'
import { dealRoad, exploreDeal, sealHolds } from '@/quests/road'
import { averagePerson, present } from '@/science/people'
import type { Play } from '@/science/practice'
import { cistern } from '@/stations/cistern'
import { replay } from '@/stations/contract'
import { PLACES as PLANNED } from './fixtures/places'

/** The planned land with a third set of rules at every place but the cistern: dealing must not count on there being two. */
const PLACES = PLANNED.map((p) => (p.station === 'cistern' ? p : { ...p, families: [...p.families, { en: 'Family 3', fr: 'Family 3' }] }))

const quest: Quest = {
  story: 'bell',
  stops: [
    { station: 'cistern', band: 2, about: ['cause'] },
    { station: 'heliograph', band: 2, about: ['sharing'] },
    { station: 'mast', band: 1, about: ['leading', 'support'] },
  ],
  nightAfter: 2,
  minutes: 45,
}
const job = { id: 'j-dyehouse', edition: 3, quest }
const chance = (seed: string): Uint8Array => {
  const rng = createRng(seed)
  return Uint8Array.from({ length: 16 }, () => rng.int(0, 255))
}
const deal = (application = 'a-first', entropy = chance('dawn'), met: readonly Play[] = []): Promise<Road> => dealRoad(job, application, entropy, met, PLACES)
const been = (station: Play['station'], family: number, dose = 1, counted = true): Play => ({ station, family, day: 20_000, dose, counted })
const seeds = (road: Road): number[] => road.legs.map((l) => l.deal.seed)

describe('a road', () => {
  it('goes through the places of the quest, in their order and as demanding as the job says', async () => {
    const road = await deal()
    expect(road.legs.map((l) => ({ station: l.station, band: l.deal.band }))).toEqual(quest.stops.map(({ station, band }) => ({ station, band })))
    expect(road).toMatchObject({ job: 'j-dyehouse', edition: 3, application: 'a-first', story: 'bell', nightAfter: 2 })
    expect(road.legs.every((l) => !l.deal.free)).toBe(true)
    expect(Road.parse(road)).toEqual(road)
  })

  it('is the same whenever the same chance is dealt', async () => {
    expect(await deal()).toEqual(await deal())
    // Also while many others are being dealt.
    const crowd = await Promise.all(Array.from({ length: 50 }, (_, i) => deal(`a-${1000 + i}`, chance(`crowd ${i}`))))
    for (const [i, road] of crowd.entries()) expect(await deal(`a-${1000 + i}`, chance(`crowd ${i}`))).toEqual(road)
  })

  it('is another one for everybody who applies for the same job', async () => {
    // Even if a broken device gave everybody the same chance.
    for (const entropy of [(i: number) => chance(`person ${i}`), () => chance('dawn')]) {
      const all = await Promise.all(Array.from({ length: 400 }, (_, i) => deal(`a-${1000 + i}`, entropy(i))))
      expect(new Set(all.flatMap(seeds)).size).toBe(400 * quest.stops.length)
      expect(new Set(all.map((r) => r.seal)).size).toBe(400)
    }
  })

  it('cannot be worked out by somebody who knows everything but the chance', async () => {
    const entropy = chance('dawn')
    const before = seeds(await deal('a-first', entropy))
    for (let byte = 0; byte < entropy.length; byte++) {
      const other = entropy.map((b, i) => (i === byte ? b ^ 1 : b))
      expect(seeds(await deal('a-first', other)).filter((s) => before.includes(s)), `byte ${byte}`).toEqual([])
    }
  })

  it('can be checked with any other tool that knows SHA-256', async () => {
    const entropy = chance('dawn')
    const road = await deal('a-first', entropy)
    const drawn = quest.stops.map((_, i) => createHash('sha256').update(`${Buffer.from(entropy).toString('hex')}/a-first/${i}`).digest())
    expect(seeds(road)).toEqual(drawn.map((d) => d.readUInt32BE(0)))
    const [a = 0, b = 0, c = 0] = drawn.map((d, i) => d.readUInt32BE(4) % (i === 0 ? 2 : 3))
    expect(road.legs.map((l) => l.deal.family)).toEqual([a, b, c])
    // The seal is taken from these letters: every field in alphabetical order, no spaces.
    const [s, t, u] = seeds(road)
    const written = `{"application":"a-first","edition":3,"job":"j-dyehouse","legs":[{"deal":{"about":["cause"],"band":2,"family":${a},"free":false,"seed":${s}},"station":"cistern"},{"deal":{"about":["sharing"],"band":2,"family":${b},"free":false,"seed":${t}},"station":"heliograph"},{"deal":{"about":["leading","support"],"band":1,"family":${c},"free":false,"seed":${u}},"station":"mast"}],"nightAfter":2,"story":"bell"}`
    expect(road.seal).toBe(createHash('sha256').update(written).digest('hex'))
  })

  it('cannot be dealt through a place that is not open', async () => {
    await expect(dealRoad(job, 'a-first', chance('dawn'), [], PLACES.filter((p) => p.station !== 'mast'))).rejects.toThrow(/mast/)
  })
})

describe('nothing that happens later changes what is asked', () => {
  it('reads everything before it begins to deal', async () => {
    const expected = await deal('a-first', chance('dawn'), [been('mast', 0)])
    const entropy = chance('dawn')
    const met = [been('mast', 0)]
    const mine = { ...job, quest: structuredClone(quest) }
    const dealing = dealRoad(mine, 'a-first', entropy, met, PLACES)
    entropy.fill(0)
    met.push(been('mast', 1), been('heliograph', 0), been('cistern', 1))
    mine.id = 'j-another'
    mine.edition = 9
    mine.quest.story = 'barge'
    mine.quest.nightAfter = 0
    mine.quest.stops.reverse()
    for (const s of mine.quest.stops) s.band = 3
    expect(await dealing).toEqual(expected)
  })

  it('has every form ready before the first step, whatever is done on the way', async () => {
    // Three times through the one place that is finished: what is found there the third time must not depend on the first two.
    const stops = [1, 2, 3].map((band) => ({ station: 'cistern' as const, band: band as 1 | 2 | 3, about: ['cause' as const] }))
    const road = await dealRoad({ ...job, quest: { ...quest, stops } }, 'a-first', chance('dawn'), [], [placeCard('cistern')])
    const { rules, policy } = cistern
    const forms = road.legs.map((l) => structuredClone(rules.deal(l.deal)))
    const rng = createRng('walkers')
    const ways = [
      { name: 'somebody very able', record: (i: number) => policy(rules.deal(road.legs[i]?.deal ?? never()), present({ ...averagePerson(), ease: 3 }, 'cistern', 0, rng), rng) },
      { name: 'somebody who only looks around', record: () => [] },
    ]
    for (const { name, record } of ways) {
      for (const [i, leg] of road.legs.entries()) {
        const form = rules.deal(leg.deal)
        expect(form, `${name}, place ${i + 1}`).toEqual(forms[i])
        const played = record(i)
        rules.read(form, played)
        replay(rules, form, played)
        expect(form, `${name}, place ${i + 1}, afterwards`).toEqual(forms[i])
      }
    }
  })

  it('knows of earlier visits only which rules were met, not whether they counted or when', async () => {
    const met = [been('cistern', 0), been('heliograph', 1), been('mast', 2, 0.5)]
    const road = await deal('a-first', chance('dawn'), met)
    expect(await deal('a-first', chance('dawn'), met.map((p) => ({ ...p, counted: !p.counted, day: p.day - 300 })).reverse())).toEqual(road)
    // The mailbox checks seeds without knowing what somebody has met.
    expect(seeds(await deal('a-first', chance('dawn'), []))).toEqual(seeds(road))
  })

  it('is written without a way to look at the character or at results', () => {
    // It takes over types and nothing else, so there is nothing it could ask.
    const code = readFileSync(resolve(__dirname, '../src/quests/road.ts'), 'utf8')
    expect(code).toMatch(/^import type /m)
    expect(code).not.toMatch(/^import (?!type )|import\(/m)
  })
})

describe('the seal', () => {
  const leg = (road: Road, i: number, change: Partial<Road['legs'][number]['deal']>): Road => ({ ...road, legs: road.legs.map((l, k) => (k === i ? { ...l, deal: { ...l.deal, ...change } } : l)) })
  const changes: Record<string, (road: Road) => Road> = {
    'another job': (r) => ({ ...r, job: 'j-another' }),
    'another edition of the job': (r) => ({ ...r, edition: r.edition + 1 }),
    'another application': (r) => ({ ...r, application: 'a-second' }),
    'another story': (r) => ({ ...r, story: 'barge' }),
    'another night': (r) => ({ ...r, nightAfter: 1 }),
    'another form': (r) => leg(r, 1, { seed: (r.legs[1]?.deal.seed ?? 0) + 1 }),
    'a gentler form': (r) => leg(r, 0, { band: 1 }),
    'a harder form': (r) => leg(r, 2, { band: 2 }),
    'other rules': (r) => leg(r, 2, { family: ((r.legs[2]?.deal.family ?? 0) + 1) % 3 }),
    'free play': (r) => leg(r, 0, { free: true }),
    'another place': (r) => ({ ...r, legs: r.legs.map((l, i) => (i === 2 ? { ...l, station: 'tales' } : l)) }),
    'another order': (r) => ({ ...r, legs: [...r.legs].reverse() }),
    'a place less': (r) => ({ ...r, legs: r.legs.slice(1) }),
    'a place twice': (r) => ({ ...r, legs: [...r.legs, ...r.legs.slice(0, 1)] }),
    'another seal': (r) => ({ ...r, seal: r.seal.replace(/^./, (c) => (c === '0' ? '1' : '0')) }),
    'somebody else’s seal': (r) => ({ ...r, seal: 'f'.repeat(64) }),
  }

  it('holds for the road that was dealt, also after it was stored and read again', async () => {
    const road = await deal()
    expect(road.seal).toMatch(/^[0-9a-f]{64}$/)
    expect(await sealHolds(road)).toBe(true)
    expect(await sealHolds(Road.parse(JSON.parse(JSON.stringify(road))))).toBe(true)
    const { seal, nightAfter, legs, ...rest } = road
    const shuffled = { seal, legs: legs.map(({ station, deal: { free, about, family, band, seed } }) => ({ deal: { free, seed, family, about, band }, station })), nightAfter, ...rest }
    expect(Object.keys(shuffled)).not.toEqual(Object.keys(road))
    expect(await sealHolds(shuffled)).toBe(true)
  })

  it.each(Object.entries(changes))('notices %s', async (_, change) => {
    const road = await deal()
    const changed = change(road)
    expect(changed).not.toEqual(road)
    expect(await sealHolds(changed)).toBe(false)
    expect(await sealHolds(road), 'the road itself is left as it was').toBe(true)
  })
})

describe('which rules somebody gets', () => {
  it('are those met least at that place, the time spent with them counted', async () => {
    const met = [
      // At the Mast the first was met whole, the second in two halves of a half, the third a little less.
      been('mast', 0), been('mast', 1, 0.25), been('mast', 1, 0.25), been('mast', 2, 0.45),
      // A visit that did not count leaves its traces all the same.
      been('cistern', 1, 1, false),
      // What was met elsewhere does not matter here: the third set at the Fire has nothing to do with the third at the Mast.
      been('tales', 2), been('tales', 2),
    ]
    for (let i = 0; i < 40; i++) {
      const [first, , third] = (await deal(`a-${1000 + i}`, chance(`person ${i}`), met)).legs
      expect(first?.deal.family).toBe(0)
      expect(third?.deal.family).toBe(2)
    }
  })

  it('come round to all of them before one comes back', async () => {
    const met: Play[] = []
    for (let round = 0; round < 4; round++) {
      const seen = new Set<number>()
      for (let i = 0; i < 3; i++) {
        const [, , third] = (await deal(`a-${round}-${100 + i}`, chance(`${round} ${i}`), met)).legs
        const family = third?.deal.family ?? never()
        seen.add(family)
        met.push(been('mast', family))
      }
      expect([...seen].sort(), `round ${round + 1}`).toEqual([0, 1, 2])
    }
  })

  it('are given equally often to people who are new', async () => {
    const people = 3000
    const roads = await Promise.all(Array.from({ length: people }, (_, i) => deal(`a-${10_000 + i}`, chance(`new ${i}`))))
    for (const [i, families] of [2, 3, 3].entries()) {
      const counts = Array.from({ length: families }, (_, f) => roads.filter((r) => r.legs[i]?.deal.family === f).length)
      expect(counts.reduce((a, b) => a + b, 0)).toBe(people)
      const expected = people / families
      // Chi square; an even draw goes beyond 13.8 once in a thousand times.
      expect(counts.reduce((sum, n) => sum + (n - expected) ** 2 / expected, 0), counts.join(' ')).toBeLessThan(13.8)
    }
    // What somebody gets at one place says nothing about the next.
    const both = Array.from({ length: 9 }, (_, k) => roads.filter((r) => r.legs[1]?.deal.family === Math.floor(k / 3) && r.legs[2]?.deal.family === k % 3).length)
    for (const n of both) expect(Math.abs(n - people / 9)).toBeLessThan(75)
  })
})

describe('a visit for its own sake', () => {
  it('is marked as free, as demanding as asked, and shows rules met least', () => {
    const place = PLACES.find((p) => p.station === 'mast') ?? never()
    const rng = createRng('strolls')
    const deals = Array.from({ length: 200 }, () => exploreDeal(place, [been('mast', 1)], 3, rng))
    for (const d of deals) {
      expect(d).toMatchObject({ band: 3, free: true })
      expect(Number.isInteger(d.seed) && d.seed >= 0 && d.seed < 2 ** 32).toBe(true)
    }
    expect(new Set(deals.map((d) => d.seed)).size).toBe(200)
    const times = [0, 1, 2].map((family) => deals.filter((d) => d.family === family).length)
    expect(times[1]).toBe(0)
    for (const n of [times[0], times[2]]) expect(n, 'about a hundred each').toBeGreaterThan(70)
    expect(exploreDeal(place, [], 1, createRng(5))).toEqual(exploreDeal(place, [], 1, createRng(5)))
  })
})

function never(): never {
  throw new Error('there should be one')
}
