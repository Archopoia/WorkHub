import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createRng, type Rng } from '@/core/rng'
import { langStore, setLang, spaced, type Text } from '@/i18n/text'
import { declareObservables } from '@/science/calibration'
import type { Evidence, Observable } from '@/science/evidence'
import { easeStanding, facetStanding, newProfile, takeIn, type Profile } from '@/science/measure'
import { averagePerson, drawPerson, present, type Person } from '@/science/people'
import { baseline } from '@/stations/baseline'
import { LOST, WAY } from '@/stations/baseline/layout'
import { firstTurn, pageOf, UNNOTED, type Choice, type Page, type Turn } from '@/stations/baseline/paper'
import { Plain } from '@/stations/baseline/Plain'
import { BACK, OFF, possible, rules, things, longest, type Action, type Form, type Reach, type State, type Thing } from '@/stations/baseline/rules'
import { castOf, wearersOf } from '@/stations/baseline/scene'
import { does } from '@/stations/common'
import type { Band, Timed } from '@/stations/contract'
import { faults, textsIn } from './fixtures/wording'

// Without a browser a page shows the language in which it began. Here it shows the present one.
langStore.getInitialState = langStore.getState

/** Every length of a visit, under both sets of rules. */
const SETS = ([1, 2, 3] as const).flatMap((band) => [0, 1].map((family) => ({ band, family })))
const deal = (seed: number, band: Band = 2, family = 0): Form => rules.deal({ seed, band, family, free: false })

/** Hands that do everything as it should be done, but for what is said. */
const reach = (thing: Thing, but: Partial<Reach> = {}): Reach => ({ do: 'reach', thing, by: 'feet', straight: 7, walked: 7, stops: 0, misses: 0, ...but })
const recorded = (actions: readonly Action[]): Timed<Action>[] => actions.map((a, i) => ({ t: 12 * (i + 1), a }))
/** The things in the order of the story, all done in the same way. */
const visit = (form: Form, but: Partial<Reach> = {}): Timed<Action>[] => recorded(things(form).map((thing) => reach(thing, but)))
const evidence = (form: Form, record: readonly Timed<Action>[]): readonly Evidence[] => rules.read(form, record).evidence

/** Hits and chances by observable, and by level where there are two. */
function tally(list: readonly Evidence[]): Record<string, { hits: number; of: number }> {
  const sum: Record<string, { hits: number; of: number }> = {}
  for (const e of list) {
    const key = `${e.observable.replace('baseline.', '')}${e.observable === 'baseline.grip' ? e.level : ''}`
    const at = (sum[key] ??= { hits: 0, of: 0 })
    at.hits += e.hits
    at.of += e.of
  }
  return sum
}
const total = (list: readonly Evidence[], what: 'hits' | 'of'): number => list.reduce((sum, e) => sum + e[what], 0)
const mean = (x: readonly number[]): number => x.reduce((a, b) => a + b, 0) / x.length
const promised = (band: Band): Record<string, number> => Object.fromEntries(baseline.yields(band).map((y) => [`${y.observable.replace('baseline.', '')}${y.observable === 'baseline.grip' ? y.level : ''}`, y.of]))

/** One visit of somebody, drawn anew for every seed. */
function played(form: Form, person: Person, rng: Rng): Timed<Action>[] {
  return baseline.policy(form, present(person, 'baseline', 0, rng.fork('day')), rng.fork('hands'))
}
const withEase = (ease: number): Person => ({ ...averagePerson(), ease })

describe('the forms of the Rose', () => {
  it('hold as many jars as the sheet says, and a part for each of the six', () => {
    for (const { band, family } of SETS) {
      const form = deal(3, band, family)
      expect(form.tea).toBe(family === 0)
      expect(form.jars).toHaveLength((family === 0 ? 0 : 2) + (band === 3 ? 2 : 0))
      expect(things(form)).toHaveLength((family === 0 ? 5 : 0) + 2 * form.jars.length)
      const { pillow, nose, pair, rider, guest } = castOf(form)
      expect([pillow, nose, ...pair, rider, guest].toSorted((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5])
      const wearers = wearersOf(form)
      expect(wearers).toHaveLength(form.jars.length)
      expect(new Set([...wearers, nose, guest]).size, 'nobody wears two jars, and the guest wears none').toBe(form.jars.length + 2)
    }
  })

  it('make every visit about equally long: 9 of 15 pairs and 11 of 15 fours, and all six places', () => {
    expect(WAY.map((metres) => Math.round(metres * 10) / 10)).toEqual([23.5, 14.7, 16.2, 22.9, 29.3, 28.2])
    for (const { band, family, sets, least, most } of [{ band: 2, family: 1, sets: 9, least: 36, most: 48 }, { band: 3, family: 0, sets: 9, least: 36, most: 48 }, { band: 3, family: 1, sets: 11, least: 80, most: 96 }] as const) {
      const seen = new Set<string>()
      for (let seed = 0; seed < 600; seed++) {
        const { jars } = deal(seed, band, family)
        expect(new Set(jars).size).toBe(jars.length)
        const way = jars.reduce((sum, i) => sum + (WAY[i] as number), 0)
        expect(way).toBeGreaterThanOrEqual(least)
        expect(way).toBeLessThanOrEqual(most)
        seen.add(jars.toSorted((a, b) => a - b).join(''))
      }
      expect(seen.size).toBe(sets)
      expect(new Set([...seen].join('')).size).toBe(LOST.length)
    }
  })

  it('come in hundreds: any of the 720 casts can be dealt', () => {
    for (const { band, family } of SETS) {
      const casts = new Set<string>()
      const forms = new Set<string>()
      for (let seed = 0; seed < 8000; seed++) {
        const form = deal(seed, band, family)
        casts.add(form.parts.join(''))
        forms.add(JSON.stringify(form))
      }
      expect(casts.size).toBe(720)
      expect(forms.size).toBeGreaterThanOrEqual(720)
    }
  })
})

describe('what hands can do at the Rose', () => {
  /** Every order in which everything can be done. */
  const orders = (form: Form, done: State = []): State[] => {
    const next = possible(form, done)
    return next.length === 0 ? [done] : next.flatMap((thing) => orders(form, rules.act(form, done, { do: 'help', thing }, 0)))
  }

  it('ends with everything done in whatever order it is done', () => {
    for (const [band, family, count] of [[2, 0, 2], [2, 1, 6], [3, 0, 60], [3, 1, 2520]] as const) {
      const form = deal(8, band, family)
      const all = orders(form)
      expect(all).toHaveLength(count)
      for (const done of all) {
        expect(rules.progress(form, done)).toBe(1)
        expect(rules.over(form, done)).toBe(true)
      }
    }
  })

  it('leaves everything as it was when a thing cannot be done yet, is done already, or is not there', () => {
    const form = deal(8, 3, 0)
    const frog = rules.act(form, rules.begin(form), reach('frog'), 1)
    expect(frog).toEqual(['frog'])
    for (const thing of ['frog', 'small', 'home', 'cup', 'nose0', 'back0', 'nose2'] as const) expect(rules.act(form, frog, reach(thing), 2), thing).toBe(frog)
    const second = deal(8, 2, 1)
    const start = rules.begin(second)
    for (const thing of ['frog', 'cup', 'back0', 'nose2'] as const) expect(rules.act(second, start, reach(thing), 1), thing).toBe(start)
  })

  it('lets nobody have a jar on before the kettle has called them, and all of them after it', () => {
    const form = deal(8, 3, 0)
    const home: State = ['great', 'frog', 'small', 'home']
    expect(possible(form, home.slice(0, 3))).toEqual(['home'])
    expect(possible(form, home)).toEqual(['cup', 'nose0', 'nose1'])
    expect(possible(deal(8, 3, 1), [])).toEqual(['nose0', 'nose1', 'nose2', 'nose3'])
  })
})

describe('the length of a visit to the Rose', () => {
  /** Metres on the first morning, as the sheet lays the things out: to the frog, the great kettle, the star, the fire and the rug. */
  const MORNING = [13, 25, 14, 12, 7]
  /** Seconds in which there is something to see and nothing to do: waking up, her empty kettle and the shut frog, a cough, the ride, her try at the full kettle, whistle and tea, the last picture. */
  const SEEN = { tea: 6 + 16 + 3 + 6 + 3 + 19 + 5, jars: 3 + 6 + 5 }

  /** At three metres a second, with a detour now and then, and 2.5 s for every thing in hand. `looks`: seconds somebody needs before they set out. */
  function minutes(form: Form, looks: number): number {
    const todo = things(form).length
    const metres = (form.tea ? 12 + MORNING.reduce((a, b) => a + b) : 27) + form.jars.reduce((sum, i) => sum + 2 * (WAY[i] as number), 0)
    // The practice is two things more, and the great rope has two halts.
    const hands = todo + 2 + (form.tea ? 1 : 0)
    return ((form.tea ? SEEN.tea : SEEN.jars) + (1.2 * metres) / 3 + 2.5 * hands + looks * (todo + 2)) / 60
  }
  /** Band 1 is for coming back, band 2 for the first morning, and studies in band 3 get either set. */
  const DEALT: ReadonlyArray<readonly [Band, readonly number[]]> = [[1, [1]], [2, [0]], [3, [0, 1]]]

  it('is what the place says, for somebody who looks around for a while', () => {
    for (const [band, families] of DEALT) {
      const all = families.flatMap((family) => Array.from({ length: 200 }, (_, seed) => minutes(deal(seed, band, family), 6)))
      expect(Math.abs(mean(all) - (baseline.minutes[band - 1] as number)), `band ${band}`).toBeLessThan(0.35)
    }
  })

  it('is what the invented people take, too', () => {
    for (const [band, families] of DEALT) {
      const all = families.flatMap((family) => Array.from({ length: 200 }, (_, seed) => {
        const form = deal(seed, band, family)
        return ((played(form, averagePerson(), createRng(seed)).at(-1)?.t ?? 0) + (form.tea ? 5 : 11)) / 60
      }))
      expect(Math.abs(mean(all) - (baseline.minutes[band - 1] as number)), `band ${band}`).toBeLessThan(0.35)
    }
  })
})

describe('what is read at the Rose', () => {
  it('gives best play every chance it promises, on 500 forms a band and set of rules', () => {
    for (const { band, family } of SETS) {
      for (let seed = 1; seed <= 500; seed++) {
        const form = deal(seed, band, family)
        const read = tally(evidence(form, visit(form)))
        for (const { hits, of } of Object.values(read)) expect(hits).toBe(of)
        expect(Object.fromEntries(Object.entries(read).map(([key, { of }]) => [key, of]))).toEqual(promised(band))
      }
      expect(rules.read(deal(1, band, family), visit(deal(1, band, family))).measures.reaches).toBe(things(deal(1, band, family)).length)
    }
    expect([1, 2, 3].map((band) => baseline.yields(band as Band).reduce((sum, y) => sum + y.of, 0))).toEqual([12, 12, 24])
  })

  it('reads a morning worked out by hand', () => {
    const form = deal(2)
    const morning = recorded([
      // 6.9 m where 7 would still be straight, one halt, hauled at the first press.
      reach('frog', { straight: 6, walked: 6.9, stops: 1 }),
      // 6.5 m where 5.9 would be straight, two halts, one press that met nothing.
      reach('great', { straight: 5, walked: 6.5, stops: 2, misses: 1 }),
      // Nothing to be done yet at the fire: this never happened.
      reach('cup'),
      // Nobody has been shown how to pick something up: the presses are not read.
      reach('small', { straight: 5.2, walked: 6.1, misses: 3 }),
      // Part of it was jumped: only the hands are read.
      reach('home', { by: 'air', walked: 12, stops: 4 }),
      // Round six animals: only the hands are read.
      reach('cup', { walked: 9, stops: 3, misses: 1 }),
    ])
    const { evidence: read, measures, facts, flags, commitments } = rules.read(form, morning)
    const row = (observable: string, episode: number, hits: number, level = 1): Evidence => ({ observable: `baseline.${observable}`, episode, level, hits, of: 1 })
    expect(read).toEqual([
      row('straight', 0, 1), row('straight', 1, 0), row('straight', 3, 1),
      row('steady', 0, 1), row('steady', 1, 0), row('steady', 3, 1),
      row('grip', 4, 1), row('grip', 5, 0),
      row('grip', 0, 1, 2), row('grip', 1, 0, 2),
    ])
    expect(measures).toEqual({ reaches: 5, helped: 0, stops: 10, misses: 5, winding: 1.17 })
    expect([facts, flags, commitments], 'nobody is told anything about their hands').toEqual([[], [], []])
  })

  it('hands on half of the chances of a kind as hits, whatever happened', () => {
    const form = deal(5, 2, 1)
    const hands = (misses: number[]): number[] => evidence(form, recorded(things(form).map((thing, i) => reach(thing, { walked: 7 + 3 * (misses[i] as number) })))).filter((e) => e.observable === 'baseline.straight').map((e) => e.hits)
    expect(hands([1, 1, 1, 1])).toEqual([0.5, 0.5, 0.5, 0.5])
    expect(hands([0, 1, 1, 1])).toEqual([1, 1 / 3, 1 / 3, 1 / 3])
    expect(hands([0, 1, 1, 0])).toEqual([1, 0, 0, 1])
    for (const { band, family } of SETS) {
      const other = deal(5, band, family)
      for (const { hits, of } of Object.values(tally(evidence(other, visit(other, { walked: 20, stops: 9, misses: 9 }))))) expect(hits).toBeCloseTo(of / 2, 10)
    }
  })

  it('takes nothing for low that was not measured', () => {
    for (const { band, family } of SETS) {
      const form = deal(6, band, family)
      const all = visit(form)
      expect(evidence(form, [])).toEqual([])
      expect(evidence(form, all.slice(0, 2)), 'two reaches are too few').toEqual([])
      expect(evidence(form, visit(form, { by: 'other', straight: 0, walked: 0 })), 'on paper nobody walks').toEqual([])
      const helped = rules.read(form, all.map(({ t, a }) => ({ t, a: { do: 'help', thing: a.thing } })))
      expect(helped.evidence, 'somebody else did it').toEqual([])
      expect(helped.measures).toEqual({ reaches: 0, helped: all.length, stops: 0, misses: 0 })
      expect(Object.keys(tally(evidence(form, visit(form, { by: 'air' })))), 'in the air only the hands are read').toEqual(['grip1', 'grip2'])
      expect(Object.keys(tally(evidence(form, visit(form, { straight: 4.4 })))), 'a few steps say nothing about walking').toEqual(['grip1', 'grip2'])
      for (let n = 3; n <= all.length; n++) {
        const read = evidence(form, all.slice(0, n))
        expect(total(read, 'of'), 'whoever leaves is only read as far as they went').toBeGreaterThan(0)
        expect(total(read, 'hits')).toBe(total(read, 'of'))
      }
    }
  })

  it('does not read the same thing twice, nor a rope that was hauled before the practice was over', () => {
    const form = deal(7)
    const all = visit(form)
    expect(evidence(form, all.flatMap((x) => [x, x])).map((e) => ({ ...e, episode: 0 }))).toEqual(evidence(form, all).map((e) => ({ ...e, episode: 0 })))
    const early = recorded(things(form).map((thing) => (thing === 'frog' ? { do: 'help', thing } : reach(thing))))
    expect(tally(evidence(form, early))).toEqual({ straight: { hits: 3, of: 3 }, steady: { hits: 3, of: 3 }, grip1: { hits: 2, of: 2 }, grip2: { hits: 1, of: 1 } })
  })

  it('takes one chance for one empty press, and never more than three for one stumble', () => {
    for (const { band, family } of SETS) {
      const form = deal(9, band, family)
      const all = visit(form)
      const chances = total(evidence(form, all), 'of')
      expect(chances).toBe(band === 3 ? 24 : 12)
      all.forEach((_, i) => {
        const slip = (but: Partial<Reach>): number => chances - total(evidence(form, all.map((x, k) => (k === i ? { t: x.t, a: { ...x.a, ...but } as Action } : x))), 'hits')
        expect(slip({ misses: 4 })).toBeLessThanOrEqual(1)
        expect(slip({ stops: 1 }), 'one halt is free').toBe(0)
        expect(slip({ walked: 30, stops: 9, misses: 9 })).toBeLessThanOrEqual(3)
      })
    }
  })

  it('leaves room for eight directions and a view that never turns', () => {
    const worst = 1 / Math.cos(Math.PI / 8)
    expect(worst).toBeCloseTo(1.08, 2)
    for (let metres = 4.5; metres <= 7; metres += 0.1) expect(longest(metres) - worst * metres).toBeGreaterThan(0.4)
  })
})

describe('ways to play the Rose without a thought', () => {
  /** Raw hits by kind of chance, before anything is lifted to the floor, and what is handed on of all of them. */
  function earned(but: Partial<Reach>): { straight: number; steady: number; grip: number; handedOn: number } {
    const form = deal(12)
    const record = visit(form, but)
    const reaches = record.flatMap(({ a }) => (a.do === 'reach' ? [a] : []))
    const share = (hit: (a: Reach) => boolean): number => mean(reaches.map((a) => (hit(a) ? 1 : 0)))
    const read = evidence(form, record)
    return { straight: share((a) => a.walked <= longest(a.straight)), steady: share((a) => a.stops <= 1), grip: share((a) => a.misses === 0), handedOn: total(read, 'hits') / total(read, 'of') }
  }

  it('reads what hands do and nothing else: whoever presses all the time, walks in zigzags or keeps stopping shows it in one count only', () => {
    expect(earned({})).toEqual({ straight: 1, steady: 1, grip: 1, handedOn: 1 })
    expect(earned({ misses: 12 })).toEqual({ straight: 1, steady: 1, grip: 0, handedOn: 10 / 12 })
    expect(earned({ walked: 11 })).toEqual({ straight: 0, steady: 1, grip: 1, handedOn: 10 / 12 })
    expect(earned({ stops: 5 })).toEqual({ straight: 1, steady: 0, grip: 1, handedOn: 10 / 12 })
    expect(earned({ walked: 11, stops: 5, misses: 12 })).toEqual({ straight: 0, steady: 0, grip: 0, handedOn: 0.5 })
  })
})

describe('people at the Rose', () => {
  it('hit as often as the sheet says when they are average', () => {
    const hits: Record<string, number[]> = { straight: [], steady: [], hand: [], haul: [] }
    for (let i = 0; i < 2400; i++) {
      const rng = createRng(4000 + i)
      const form = deal(i, ((i % 3) + 1) as Band, i % 2)
      for (const { a } of played(form, withEase(0), rng)) {
        if (a.do !== 'reach') continue
        if (a.thing !== 'cup') {
          hits.straight?.push(a.walked <= longest(a.straight) ? 1 : 0)
          hits.steady?.push(a.stops <= 1 ? 1 : 0)
        }
        if (a.thing !== 'small') hits[a.thing === 'frog' || a.thing === 'great' || OFF.includes(a.thing) ? 'haul' : 'hand']?.push(a.misses === 0 ? 1 : 0)
      }
    }
    for (const [key, share] of [['straight', 0.81], ['steady', 0.95], ['hand', 0.79], ['haul', 0.71]] as const) expect(Math.abs(mean(hits[key] as number[]) - share), key).toBeLessThan(0.03)
  })

  it('show their hands, and hardly which form they were dealt', () => {
    for (const { band, family } of SETS) {
      const [low, mid, high] = [-1, 0, 1].map((ease) => {
        const perForm = Array.from({ length: 20 }, (_, k) => {
          const form = deal((k + 1) * 977, band, family)
          return mean(Array.from({ length: 40 }, (__, i) => {
            const read = evidence(form, played(form, withEase(ease), createRng(k * 100 + i)))
            return total(read, 'hits') / total(read, 'of')
          }))
        })
        const m = mean(perForm)
        return { m, between: Math.sqrt(mean(perForm.map((x) => (x - m) ** 2))) }
      }) as [{ m: number; between: number }, { m: number; between: number }, { m: number; between: number }]
      expect(mid.m - low.m, `band ${band}, set ${family}`).toBeGreaterThan(0.1)
      expect(high.m - mid.m, `band ${band}, set ${family}`).toBeGreaterThan(0.06)
      for (const { between } of [low, mid, high]) expect(between).toBeLessThan(0.03)
    }
  })

  it('tell unsure hands from sure ones in every count', () => {
    const shares = (ease: number): Record<string, number> => {
      const all: Evidence[] = []
      for (let i = 0; i < 700; i++) {
        const form = deal(i, ((i % 3) + 1) as Band, i % 2)
        all.push(...evidence(form, played(form, withEase(ease), createRng(9000 + i))).map((e) => ({ ...e, level: 1 })))
      }
      return Object.fromEntries(Object.entries(tally(all)).map(([key, { hits, of }]) => [key, hits / of]))
    }
    const low = shares(-1.3)
    const high = shares(1.3)
    for (const [key, a, b] of [['straight', 0.56, 0.95], ['steady', 0.78, 0.99], ['grip1', 0.6, 0.91]] as const) {
      expect(Math.abs((low[key] as number) - a), key).toBeLessThan(0.03)
      expect(Math.abs((high[key] as number) - b), key).toBeLessThan(0.03)
    }
  })

  it('go to the frog first in two visits of three, and never carry two jars at a time', () => {
    let frogs = 0
    for (let i = 0; i < 900; i++) {
      const form = deal(i, 3, 0)
      const order = played(form, averagePerson(), createRng(i)).map(({ a }) => a.thing)
      if (order[0] === 'frog') frogs++
      form.jars.forEach((_, k) => expect(order.indexOf(BACK[k] as Thing)).toBe(order.indexOf(OFF[k] as Thing) + 1))
    }
    expect(Math.abs(frogs / 900 - 2 / 3)).toBeLessThan(0.05)
  })
})

describe('what the Rose is worth to the model', () => {
  /** A place that reads one skill, with as many chances as places usually have. */
  const other: Observable = {
    id: 'cistern.any', name: { en: '', fr: '' }, counts: { en: '', fr: '' }, loads: { systems: 1 }, kind: 'ability', use: 'scored', guess: 0.2,
    start: { slope: 1.2, difficulty: [-0.6, 0, 0.6] }, sources: [],
  }
  declareObservables([...baseline.observables, other])

  function afterRose(person: Person, rng: Rng, clumsy = false): Profile {
    const form = deal(rng.int(0, 1e6))
    const record = played(form, person, rng).map(({ t, a }) => ({ t, a: clumsy ? reach(a.thing, { walked: 14, stops: 4, misses: 2 }) : a }))
    return takeIn(newProfile(), { station: 'baseline', day: 0, familiar: 0, evidence: evidence(form, record) }).profile
  }
  /** What the model believes about the skill after one more place. */
  function believed(person: Person, profile: Profile, rng: Rng): number {
    const who = present(person, 'cistern', 0, rng.fork('day'))
    const read = [5, 6, 5].map((of, i): Evidence => ({ observable: other.id, episode: i, level: i + 1, of, hits: Array.from({ length: of }, () => does(who, other, rng, i + 1)).filter(Boolean).length }))
    return facetStanding(takeIn(profile, { station: 'cistern', day: 0, familiar: 0, evidence: read }).profile, 'systems').mean
  }

  it('finds the ease of invented people again, about as well as the sheet says', () => {
    const people = Array.from({ length: 300 }, (_, i) => drawPerson(createRng(i)))
    const truth = people.map((p) => p.ease)
    const found = people.map((p, i) => easeStanding(afterRose(p, createRng(50000 + i))).mean)
    const [mx, my] = [mean(truth), mean(found)]
    const spread = (x: readonly number[], m: number): number => Math.sqrt(mean(x.map((v) => (v - m) ** 2)))
    const r = mean(truth.map((v, i) => (v - mx) * ((found[i] as number) - my))) / (spread(truth, mx) * spread(found, my))
    expect(Math.abs(r - 0.73)).toBeLessThan(0.07)
  })

  it('brings two people of equal skill and unequal hands closer together, and leaves little to gain from being clumsy on purpose', () => {
    const gaps = Array.from({ length: 90 }, (_, i) => {
      const person = drawPerson(createRng(700 + i))
      // The same luck for everybody who is compared, so that only what differs between them shows.
      const luck = (label: string): Rng => createRng(i).fork(label)
      const seen = (ease: number, profile: (p: Person) => Profile): number => {
        const p = { ...person, ease }
        return believed(p, profile(p), luck('elsewhere'))
      }
      const rose = (p: Person): Profile => afterRose(p, luck('rose'))
      return {
        without: seen(1.5, newProfile) - seen(-1.5, newProfile),
        with: seen(1.5, rose) - seen(-1.5, rose),
        clumsy: seen(person.ease, (p) => afterRose(p, luck('rose'), true)) - seen(person.ease, rose),
      }
    })
    const without = mean(gaps.map((g) => g.without))
    const withRose = mean(gaps.map((g) => g.with))
    expect(without).toBeGreaterThan(0.22)
    expect(withRose / without).toBeLessThan(0.7)
    expect(withRose, 'it evens out, it does not turn round').toBeGreaterThan(0)
    expect(mean(gaps.map((g) => g.clumsy))).toBeLessThan(0.2)
  })
})

describe('what the scribe may remember of the Rose', () => {
  const { line, values, plain, of } = baseline.echo

  it('is the rope the traveller hauled first with their own hands', () => {
    expect(of([reach('frog'), reach('great')])).toBe(0)
    expect(of([{ do: 'help', thing: 'frog' }, reach('great', { by: 'other' })])).toBe(1)
    expect(of(visit(deal(3, 3, 1)).map(({ a }) => a)), 'the second set has no ropes').toBeNull()
  })

  it('takes up equally much room for everybody', () => {
    for (const lang of ['en', 'fr'] as const) for (const x of values) expect(Math.abs(line[lang].replace('{x}', x[lang]).length / plain[lang].length - 1)).toBeLessThan(0.1)
  })
})

describe('the Rose on paper', () => {
  interface Open {
    done: State
    turn: Turn
    /** What was said about the practice on the way here. */
    proofs: boolean[]
    page: Page
  }
  /** Turns the pages in every way they can be turned, and shows each place once, with the way on from there. */
  function everyWay(form: Form, known: boolean, look: (at: Open, way: Choice, then: Open) => void): Open[] {
    const ends: Open[] = []
    const seen = new Set<string>()
    const open = (done: State, turn: Turn, proofs: boolean[]): Open => ({ done, turn, proofs, page: pageOf(form, done, turn) })
    const walk = (at: Open): void => {
      const key = JSON.stringify([at.done, at.turn, at.proofs])
      if (seen.has(key)) return
      seen.add(key)
      if (at.page.choices.length === 0) ends.push(at)
      for (const way of at.page.choices) {
        const then = open(way.thing ? rules.act(form, at.done, reach(way.thing, { by: 'other' }), 0) : at.done, way.to ?? at.turn, way.proof === undefined ? at.proofs : [...at.proofs, way.proof])
        look(at, way, then)
        walk(then)
      }
    }
    walk(open(rules.begin(form), firstTurn(form, known), []))
    return ends
  }
  const said = (page: Page): Text[] => [page.head, ...page.lines.map((line) => ('says' in line ? line.says : line)), ...page.choices.map((c) => c.label)]

  it('comes to its end by every way through, and offers only what hands can do', () => {
    for (const { band, family } of SETS) {
      for (const known of [false, true]) {
        const form = deal(21 + band, band, family)
        const ends = everyWay(form, known, (at, way, then) => {
          expect(then.done !== at.done || then.turn !== at.turn, 'every button does something').toBe(true)
          if (way.thing) expect(then.done, `${way.label.en} is possible`).toHaveLength(at.done.length + 1)
          expect(then.page.head, 'the focus moves to a heading that says something new').not.toEqual(at.page.head)
          expect(at.proofs.length, 'nothing is done before the practice is over').toBeGreaterThanOrEqual(way.thing && !known ? 1 : 0)
        })
        expect(ends.length).toBeGreaterThan(0)
        for (const end of ends) {
          expect(rules.over(form, end.done)).toBe(true)
          expect(end.proofs, 'the practice is judged once, and never for somebody who has been here before').toHaveLength(known ? 0 : 1)
        }
      }
    }
  })

  it('gives three goes at the practice, and has Saucer do it after the third', () => {
    for (const family of [0, 1]) {
      const form = deal(4, 2, family)
      const proofs = new Map<number, Set<boolean>>()
      everyWay(form, false, (at, way) => {
        if (at.turn.at !== 'arms') return
        expect(at.page.choices).toHaveLength(3)
        const right = way.label.en === 'Give it to Saucer'
        if (right) expect(way.proof).toBe(true)
        else expect(way.proof).toBe(at.turn.missed === 2 ? false : undefined)
        proofs.set(at.turn.missed, (proofs.get(at.turn.missed) ?? new Set()).add(right))
      })
      expect([...proofs.keys()].toSorted()).toEqual([0, 1, 2])
    }
  })

  it('leaves the ropes, the cup and the jars in the order anybody likes', () => {
    const orders = (band: Band, family: number): number => new Set(everyWay(deal(30, band, family), true, () => {}).map(({ done }) => done.join())).size
    expect(orders(2, 0)).toBe(2)
    expect(orders(2, 1)).toBe(2)
    // Two ropes, then a cup and two jars, one jar in the arms at a time.
    expect(orders(3, 0)).toBe(2 * 6)
    expect(orders(3, 1)).toBe(24)
  })

  it('is written with care in both languages, whichever animals play the parts', () => {
    const all = new Map<string, Text>()
    for (const { band, family } of SETS) {
      for (let seed = 1; seed <= 12; seed++) {
        for (const known of [false, true]) {
          everyWay(deal(seed, band, family), known, ({ page }, _, then) => {
            for (const p of [page, then.page]) {
              const texts = said(p)
              for (const lang of ['en', 'fr'] as const) expect(new Set(texts.map((x) => x[lang])).size, 'no sentence twice on a page').toBe(texts.length)
              for (const x of texts) all.set(x.en, x)
            }
          })
        }
      }
    }
    expect(all.size).toBeGreaterThan(90)
    const own = textsIn({ ...baseline, UNNOTED }).map(({ text }) => text)
    expect([...all.values(), ...own].flatMap(faults)).toEqual([])
    for (const { en, fr } of all.values()) expect(`${en}${fr}`, 'every blank is filled').not.toMatch(/[{}]/)
  })

  it('says first that nothing is noted, then shows the page that lies open, and leaves nothing to be measured', () => {
    const form = deal(4)
    const show = (state: State, known: boolean): string =>
      renderToStaticMarkup(createElement(Plain, { form, state, known, act: () => state, clock: () => 0, proven: () => {}, tale: { house: { en: '', fr: '' }, role: { en: '', fr: '' }, act: 'middle', seed: 1 } }))
    for (const lang of ['en', 'fr'] as const) {
      setLang(lang)
      for (const [state, known] of [[[], false], [[], true], [['great'], true], [['frog', 'great', 'small'], true]] as Array<[State, boolean]>) {
        const page = pageOf(form, state, firstTurn(form, known))
        const html = show(state, known)
        expect(html.startsWith(`<p>${spaced(lang, UNNOTED[lang])}</p><h2 tabindex="-1">${spaced(lang, page.head[lang])}</h2>`)).toBe(true)
        for (const x of said(page)) expect(html).toContain(spaced(lang, x[lang]))
        expect(html.split('<button').length - 1).toBe(page.choices.length)
      }
    }
    setLang('en')
  })
})
