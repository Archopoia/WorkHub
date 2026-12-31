import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { createRng } from '@/core/rng'
import { same } from '@/i18n/text'
import { declareObservables } from '@/science/calibration'
import { correlation, mean, variance } from '@/science/checks/numbers'
import { type EvidenceKind, type Observable, type StationId } from '@/science/evidence'
import { logistic, phi } from '@/science/gaussian'
import { faultsAt, faultsOf, firstWeek } from '@/science/lab/faults'
import { ahead, dealtAt, groupsAt, growthOf, practiceAt, twinsOf, versions } from '@/science/lab/pairs'
import { edges, picked } from '@/science/lab/edges'
import { AFTER, recovered, rightly, shownAround, shownAt, together, weighAgain, type Lean, type Shown } from '@/science/lab/found'
import { forecasts, hollowOf, questions } from '@/science/lab/lived'
import { againstPast, exposure, leaks, recall, watch, weekly, type Given } from '@/science/lab/monitors'
import { comeBack, firstSteps, live, visit, type Life } from '@/science/lab/play'
import { arrive, AS_ASSUMED, draw, GAMING, HABITS, skillOn, type Inhabitant, type World } from '@/science/lab/population'
import { changedSince, earned, headlines, LabReport, lies, PART_IDS, PARTS } from '@/science/lab/report'
import { claimed, isOpening, sharesRead, skillsAt, speaks } from '@/science/lab/reads'
import { run, type Order, type Progress } from '@/science/lab/run'
import { shape } from '@/science/lab/shape'
import { firstVisits, numbersAt, thingsAt } from '@/science/lab/things'
import type { Answer } from '@/science/lab/worker'
import { worlds } from '@/science/lab/worlds'
import { present } from '@/science/people'
import { REGISTRY, type Answer as Settled } from '@/science/registry'
import { calibrateStation } from '@/science/simulate'
import { Study } from '@/science/study'
import { FACET_IDS, priorCorrelation, type FacetId } from '@/science/taxonomy'
import type { VisitRecord } from '@/journey/model'
import { termsFor } from '@/journey/ledger'
import type { PlaceCard } from '@/quests/catalogue'
import { SKILLS_AT_MOST } from '@/quests/model'
import { STATIONS } from '@/stations'
import type { Deal, Policy, Rules, Station } from '@/stations/contract'
import { faults, textsIn } from './fixtures/wording'

/** One thing a made-up place notes. */
interface Gives {
  loads: Partial<Record<FacetId, number>>
  of: number
  /** What it truly asks for, where that is not what it says. */
  asks?: Partial<Record<FacetId, number>>
  /** All its chances come off, or none does. */
  lumped?: boolean
  kind?: EvidenceKind
  /** Kept for research, and never read as a skill. */
  logged?: boolean
}
interface Chance {
  i: number
  hit: boolean
}

let drawn = 0
/**
 * A place made for one test: it asks, chance by chance, for exactly what the model believes, unless it
 * is told not to. What it notes has a name of its own every time, so no test changes the numbers of another.
 */
function made(id: StationId, gives: readonly Gives[], sets = 2): Station {
  const serial = drawn++
  const observables = gives.map((g, i): Observable => ({
    id: `lab.${id}.${serial}.${i}`, name: same(`Thing ${i + 1} of ${id}`), counts: same('Made for a test.'), loads: g.loads, kind: g.kind ?? 'ability', use: g.logged ? 'logged' : 'scored',
    guess: 0.1, start: { slope: 1.2, difficulty: [-0.8, -0.2, 0.4] }, sources: [],
  }))
  declareObservables(observables)
  const all = gives.reduce((s, g) => s + g.of, 0)
  const rules: Rules<Deal, number, Chance> = {
    deal: (deal) => deal,
    begin: () => 0,
    act: (_, done) => done + 1,
    over: () => false,
    progress: (_, done) => done / all,
    read: ({ band }, record) => ({
      evidence: observables.flatMap((o, i) => {
        const own = record.filter((r) => r.a.i === i)
        return own.length === 0 ? [] : [{ observable: o.id, episode: i, level: band, hits: own.filter((r) => r.a.hit).length, of: own.length }]
      }),
      facts: [], flags: [], commitments: [], measures: {},
    }),
  }
  const policy: Policy<Deal, Chance> = ({ band }, who, rng) =>
    gives.flatMap(({ of, asks, lumped }, i) => {
      const o = observables[i]
      if (!o) return []
      const p = o.guess + (1 - o.guess) * logistic(o.start.slope * (who.behind(asks ? { ...o, loads: asks } : o) - (o.start.difficulty[band - 1] ?? 0)))
      const allOrNone = rng.chance(p)
      return Array.from({ length: of }, () => ({ i, hit: lumped ? allOrNone : rng.chance(p) }))
    }).map((a, t) => ({ t, a }))
  const claims = Object.fromEntries(gives.flatMap((g) => Object.keys(g.loads)).map((f, k) => [f, k === 0 ? 1 : 0.5]))
  return { ...STATIONS.cistern, id, edition: 1, name: same(id), claims, memory: 'mind', families: Array.from({ length: sets }, (_, k) => same(`Rules ${k + 1}`)), observables, rules, policy } as unknown as Station
}

/** Runs something that comes in slices to its end. */
function whole<S, T>(trial: Generator<S, T>): { slices: S[]; result: T } {
  const slices: S[] = []
  let step = trial.next()
  while (!step.done) {
    slices.push(step.value)
    step = trial.next()
  }
  return { slices, result: step.value }
}
const crowdOf = (n: number, seed: string, world?: World): Inhabitant[] => Array.from({ length: n }, (_, i) => draw(`p-${i}`, createRng(seed).fork(i), world))
const about = (o: { pairs: { of100: { value: number } } } | undefined): number => o?.pairs.of100.value ?? Number.NaN

const water = made('cistern', [{ loads: { cause: 1 }, of: 9 }, { loads: { systems: 1 }, of: 6 }])
/** The first steps at the hub, and a place that is there for free play alone. */
const steps = made('baseline', [{ loads: {}, of: 6, kind: 'control' }], 1)
const wander = made('canyon', [{ loads: {}, of: 5, logged: true }])

describe('invented people', () => {
  it('have the skills the model expects of people, and groups that differ in ease alone', () => {
    const all = crowdOf(6000, 'crowd')
    for (const f of ['cause', 'systems', 'empathy'] as const) {
      const own = all.map((a) => a.person.skill[f])
      expect(mean(own)).toBeCloseTo(0, 1)
      expect(variance(own)).toBeCloseTo(1, 1)
    }
    expect(correlation(all.map((a) => a.person.skill.cause), all.map((a) => a.person.skill.systems))).toBeCloseTo(priorCorrelation('cause', 'systems'), 1)
    expect(variance(all.map((a) => a.person.ease))).toBeCloseTo(1, 1)
    // Three groups, three quarters of a standard deviation apart in ease. In skill they are the same.
    GAMING.forEach((gaming, k) => {
      const own = all.filter((a) => a.background.gaming === gaming)
      expect(mean(own.map((a) => a.person.ease))).toBeCloseTo((k - 1) * 0.75, 1)
      expect(Math.abs(mean(own.map((a) => mean(FACET_IDS.map((f) => a.person.skill[f])))))).toBeLessThan(0.05)
    })
  })

  it('meet a place in the usual world exactly as the people of the model do', () => {
    const [o] = water.observables
    for (const [i, someone] of crowdOf(50, 'usual').entries()) {
      const terms = { station: water.id, day: 0, knows: 0.4 }
      const ours = arrive(someone, AS_ASSUMED, terms, createRng(i))
      const theirs = present(someone.person, water.id, 0.4, createRng(i))
      if (o) expect(ours.behind(o)).toBeCloseTo(theirs.behind(o), 12)
      expect(ours.on('cause')).toBeCloseTo(theirs.on('cause'), 12)
      expect(ours.hands).toBe(theirs.hands)
    }
  })

  it('meet it in any other world as the formula says, term by term', () => {
    const world: World = { ...AS_ASSUMED, gain: 0.9, ease: 0.7, knack: 1.5, day: 2, harder: 0.3 }
    const [o] = made('oasis', [{ loads: { systems: 0.6, cause: 0.3 }, of: 1, kind: 'behaviour' }]).observables
    for (const [i, someone] of crowdOf(50, 'formula').entries()) {
      const { skill, ease, knack, gains } = someone.person
      const form = createRng(i).normal()
      const byHand = 0.6 * skill.systems + 0.3 * skill.cause + 0.7 * ease + 1.25 * 1.5 * knack.oasis + 1.15 * 2 * form + 0.4 * (0.9 + 0.58 * gains.oasis) - 0.3 + 0.45
      if (o) expect(arrive(someone, world, { station: 'oasis', day: 0, knows: 0.4, beyond: 0.45 }, createRng(i)).behind(o)).toBeCloseTo(byHand, 12)
    }
  })

  it('show nothing of their skill at a hollow place, and the same nothing every time', () => {
    const world: World = { ...AS_ASSUMED, hollow: true }
    const [o] = water.observables
    if (!o) throw new Error('nothing is noted here')
    const all = crowdOf(1500, 'hollow', world)
    const at = (day: number): number[] => all.map((a, i) => arrive({ ...a, person: { ...a.person, ease: 0 } }, { ...world, knack: 0, day: 0 }, { station: water.id, day, knows: 0 }, createRng(i)).behind(o))
    expect(at(300)).toEqual(at(0))
    expect(Math.abs(correlation(at(0), all.map((a) => a.person.skill.cause)))).toBeLessThan(0.08)
    expect(variance(at(0))).toBeCloseTo(1, 1)
  })

  it('change slowly, and learners grow on top of it', () => {
    for (const someone of crowdOf(20, 'years')) {
      const year = Math.sqrt(0.88) * someone.person.skill.cause + Math.sqrt(0.12) * someone.later.cause
      expect(skillOn(someone, 0).cause).toBeCloseTo(someone.person.skill.cause, 12)
      expect(skillOn(someone, 365).cause).toBeCloseTo(year, 12)
      expect(skillOn({ ...someone, habit: 'learner' }, 365).cause).toBeCloseTo(year + HABITS.grows, 12)
    }
  })
})

describe('a place and what is read there', () => {
  it('is read as its things are declared, and the numbers for it come from the model itself', () => {
    const place = made('spans', [{ loads: { learning: 0.6, cause: 0.4 }, of: 3 }, { loads: { persistence: 1 }, of: 11, kind: 'behaviour' }, { loads: { ideas: 0.3, cause: -0.1 }, of: 2 }])
    for (const station of [place, ...Object.values(STATIONS)]) {
      for (const o of station.observables.filter((x) => x.use === 'scored' && x.kind !== 'control')) {
        const read = sharesRead(station, [{ observable: o.id, episode: 0, level: 1, hits: 1, of: 2 }, { observable: o.id, episode: 1, level: 2, hits: 0, of: 1 }])
        const all = Object.values(o.loads).reduce((sum, w) => sum + Math.abs(w), 0)
        for (const f of FACET_IDS) expect(read.get(f) ?? 0, `${o.id} ${f}`).toBeCloseTo(Math.abs(o.loads[f] ?? 0) / all, 9)
      }
    }
  })

  it('speaks about the skills it claims, as far as anything there is read for them', () => {
    const boast = { ...water, claims: { learning: 0.5, systems: 0.5, cause: 1 } }
    expect(claimed(boast)).toEqual(['cause', 'systems', 'learning'])
    expect(skillsAt(boast)).toEqual(['cause', 'systems'])
    // What is read and never claimed is nothing a place speaks about.
    expect(skillsAt({ ...water, claims: { systems: 1 } })).toEqual(['systems'])
    expect([water, steps, wander].map(speaks)).toEqual([true, false, false])
    expect([water, steps, wander].map(isOpening)).toEqual([false, true, false])
  })

  it('is asked about all of them when it is tried, so that every part of it is played, and about nothing in free play', () => {
    const someone = draw('p-1', createRng('asked'))
    const asked = (more: { free?: boolean; about?: FacetId[] }): FacetId[] | undefined => visit(someone, AS_ASSUMED, { station: water, day: 0, band: 2, family: 0, ...more }, createRng('asked')).deal.about
    expect(asked({})).toEqual(['cause', 'systems'])
    expect(asked({ about: ['systems'] })).toEqual(['systems'])
    expect(asked({ free: true })).toBeUndefined()
  })
})

describe('a life in the platform', () => {
  const places = [steps, wander, water, made('oasis', [{ loads: { systems: 1, judgement: 0.5, prioritising: 0.5, learning: 0.5, persistence: 0.5 }, of: 12 }], 3), made('tales', [{ loads: { support: 1 }, of: 16 }])]
  const spoken = places.slice(2)
  const life = (more: Partial<Life> = {}): Life => ({ people: 150, weeks: 80, ...more })
  const mixed = whole(live(places, life({ habits: { usual: 1, learner: 1, trainer: 1, sharer: 1, rusher: 1 } }), createRng('life')))

  it('goes on week by week, and gives a study like any other', () => {
    expect(mixed.slices.map((s) => s.week)).toEqual(Array.from({ length: 80 }, (_, i) => i + 1))
    expect(Study.parse(mixed.result)).toEqual(mixed.result)
    expect(mixed.slices.at(-1)?.visits).toBe(mixed.result.people.reduce((s, p) => s + p.visits.length, 0))
    expect(mixed.result.people.length).toBe(150)
  })

  it('asks every place on the road of a job about the skills of that job alone, and at most three of them', () => {
    const counted = mixed.result.people.flatMap((p) => p.visits.filter((v) => v.counted && v.station !== 'baseline'))
    for (const p of spoken) {
      const asked = counted.filter((v) => v.station === p.id).map((v) => v.deal.about ?? [])
      expect(asked.every((about) => about.length > 0 && about.every((f) => claimed(p).includes(f))), p.id).toBe(true)
      // Over a year, everything a place looks at is asked about by some job.
      expect(new Set(asked.flat()).size, p.id).toBe(claimed(p).length)
      expect(Math.max(...asked.map((about) => about.length)), p.id).toBe(Math.min(SKILLS_AT_MOST, claimed(p).length))
    }
    expect(mixed.result.people.flatMap((p) => p.visits.filter((v) => v.deal.free)).every((v) => v.deal.about === undefined)).toBe(true)
  })

  it('is the same for the same seed, and another one for another', () => {
    const [once, again, other] = ['a', 'a', 'b'].map((seed) => whole(live(places, life({ people: 20 }), createRng(seed))).result)
    expect(again).toEqual(once)
    expect(other).not.toEqual(once)
  })

  it('keeps every rule of the ledger, whatever people want', () => {
    let returns = 0
    for (const { person, visits } of mixed.result.people) {
      expect(visits.map((v) => v.index), person).toEqual(visits.map((_, i) => i))
      expect(visits.map((v) => v.day), person).toEqual(visits.map((v) => v.day).toSorted((a, b) => a - b))
      expect(visits.every((v) => !(v.deal.free && v.counted)), person).toBe(true)
      expect(visits[0]?.station, person).toBe('baseline')
      expect(visits.every((v) => v.station !== wander.id), person).toBe(true)
      for (const p of spoken) {
        const days = visits.filter((v) => v.station === p.id && v.counted).map((v) => v.day)
        days.forEach((day, k) => {
          if (k > 0) expect(day - (days[k - 1] ?? 0), person).toBeGreaterThanOrEqual(28)
          if (k > 3) expect(day - (days[k - 4] ?? 0), person).toBeGreaterThanOrEqual(365)
        })
        returns += Math.max(0, days.length - 1)
      }
    }
    expect(returns).toBeGreaterThan(80)
  })

  it('writes down how well each place was known, just as the ledger of the platform would have', () => {
    const cards = spoken.map((p) => ({ ...p, station: p.id })) as unknown as PlaceCard[]
    const at = (day: number): string => new Date(Date.UTC(2020, 0, 1) + day * 86_400_000).toISOString()
    for (const { person, visits } of mixed.result.people.slice(0, 75)) {
      const records = visits.map(({ station, edition, deal, day, dose, counted, conditions }) => ({ station, edition, deal, startedOn: at(day), dose, counted, conditions })) as unknown as VisitRecord[]
      visits.forEach((v, k) => {
        const terms = termsFor({ visits: records.slice(0, k) }, v.station, v.deal, at(v.day), cards)
        if (v.station === 'baseline') return
        expect(v.familiar, person).toBeCloseTo(terms.familiar, 12)
        expect(v.conditions.grasp === 'known', person).toBe(terms.known)
        if (v.counted) expect(terms.counts, person).toBe(true)
        // The rules somebody has met least come first.
        const met = (family: number): number => visits.slice(0, k).filter((p) => p.station === v.station && p.deal.family === family).reduce((sum, p) => sum + p.dose, 0)
        expect(met(v.deal.family), person).toBe(Math.min(...(cards.find((c) => c.station === v.station)?.families ?? []).map((_, f) => met(f))))
      })
    }
  })

  it('shows trainers as people who know the place, and hurry as visits that end early', () => {
    const only = (habit: 'trainer' | 'rusher'): Study => whole(live(places, life({ people: 80, weeks: 30, habits: { [habit]: 1 } }), createRng(habit))).result
    let firsts = 0
    for (const { person, visits } of only('trainer').people) {
      for (const p of spoken) {
        const own = visits.filter((v) => v.station === p.id)
        const first = own.findIndex((v) => v.counted)
        if (first < 0) continue
        firsts++
        expect(first, person).toBeGreaterThanOrEqual(HABITS.trains)
        // Five visits, dealt in turn: with three sets of rules the one that is left was met once and another twice.
        expect(own[first]?.familiar, person).toBeGreaterThan(1 - Math.exp(-0.8) + Math.exp(-0.8) * 0.5 * (1 - Math.exp(-1.6)) - 0.02)
      }
    }
    expect(firsts).toBeGreaterThan(40)
    const doses = only('rusher').people.flatMap((p) => p.visits.filter((v) => v.station !== 'baseline').map((v) => v.dose))
    expect(mean(doses.map((d) => (d < 1 ? 1 : 0)))).toBeCloseTo(HABITS.leaves, 1)
    expect(Math.min(...doses)).toBeGreaterThan(0.5)
  })

  it('lets solutions get around where people tell others, and nothing in the record says so', () => {
    // The same people twice, with the same luck on their first visit: once in a crowd that talks, and once in one that does not.
    const [talks, silent] = (['sharer', 'usual'] as const).map((habit) => {
      const { people } = whole(live([water], { people: 700, weeks: 40, habits: { [habit]: 1 } }, createRng('sharers'))).result
      return people.map(({ person, visits }) => ({ person, day: visits[0]?.day ?? 0, familiar: visits[0]?.familiar, hits: mean((visits[0]?.evidence ?? []).map((e) => e.hits / e.of)) }))
    })
    const gains = (from: number, to: number): number[] => (talks ?? []).flatMap((one, i) => (one.day >= from && one.day < to ? [one.hits - (silent?.[i]?.hits ?? 0)] : []))
    // A crowd that has hardly begun has nothing to tell.
    expect(mean(gains(0, 7))).toBeCloseTo(0, 1)
    const late = gains(7 * 20, 7 * 40)
    expect(mean(late) / Math.sqrt(variance(late) / late.length)).toBeGreaterThan(4)
    expect(talks?.map(({ person, day, familiar }) => ({ person, day, familiar }))).toEqual(silent?.map(({ person, day, familiar }) => ({ person, day, familiar })))
  })

  it('deals sets of rules in turn to somebody who comes back, and counts what was known', () => {
    const someone = draw('p-1', createRng('turns'))
    const visits = comeBack(someone, AS_ASSUMED, water, [0, 28, 56, 84], createRng('turns'))
    expect(visits[1]?.deal.family).toBe(1 - (visits[0]?.deal.family ?? 0))
    expect(visits[3]?.deal.family).toBe(1 - (visits[2]?.deal.family ?? 0))
    expect(visits[0]?.familiar).toBe(0)
    // By hand: half of (1 - e^-0.8), after 28 of 2980 days.
    expect(visits[1]?.familiar).toBeCloseTo(0.5 * (1 - Math.exp(-0.8)) * Math.exp(-28 / 2980), 12)
    expect(firstSteps(someone, AS_ASSUMED, places, createRng('turns')).map((v) => v.station)).toEqual(['baseline'])
  })

  it('gives twins the same luck, so that more skill never does worse', () => {
    const rng = createRng('twins')
    for (let i = 0; i < 200; i++) {
      const someone = draw(`p-${i}`, rng.fork(i))
      const better = { ...someone, person: { ...someone.person, skill: { ...someone.person.skill, cause: someone.person.skill.cause + 0.5 } } }
      const outing = { station: water, day: 0, band: 2, family: 0 } as const
      const [one, two, again] = [someone, better, someone].map((who) => visit(who, AS_ASSUMED, outing, rng.fork(`visit ${i}`)))
      expect(again).toEqual(one)
      expect(two?.evidence[0]?.hits).toBeGreaterThanOrEqual(one?.evidence[0]?.hits ?? 0)
      expect(two?.evidence[1]).toEqual(one?.evidence[1])
    }
  })
})

/** One result, as the sheet would show it with a band that reaches .55 to either side. */
const shownAs = (at: number, truth: number, leans: Lean[] = []): Shown => ({ standing: { mean: at, sd: 0.5, low: at - 0.55, high: at + 0.55, certainty: 0.75 }, truth, leans })

describe('finding again what was put in', () => {
  const endless = made('aqueduct', [{ loads: { precision: 1 }, of: 400 }])
  const played = whole(shownAt(endless, [], AS_ASSUMED, AFTER, 600, createRng('ceiling'))).result

  it('reaches the ceiling that can be worked out on paper, and says so honestly, where the model is right', () => {
    // One visit without end leaves ease, the knack and the day: 1 / (1 + .35² + .95² + .85²). Visits without end leave ease and the knack.
    const once = 1 / (1 + 0.35 ** 2 + 0.95 ** 2 + 0.85 ** 2)
    const ever = 1 / (1 + 0.35 ** 2 + 0.95 ** 2)
    const [row] = recovered(endless, played, 600)
    const [one, , , eight] = row?.after ?? []
    if (!row || !one || !eight) throw new Error('nothing was found')
    expect(one.follows.value).toBeCloseTo(Math.sqrt(once), 1)
    // 400 chances are nearly without end, and we may never claim more than there is to know.
    expect(one.told).toBeLessThan(once)
    expect(one.told).toBeGreaterThan(once - 0.01)
    expect(eight.follows.value).toBeGreaterThan(one.follows.value)
    expect(eight.follows.low).toBeLessThan(Math.sqrt(ever))
    expect(eight.told).toBeLessThan(ever)
    for (const a of row.after) expect(a.inside.high).toBeGreaterThan(0.8)
    expect(row.outcome).not.toBe('breaks')
  }, 90_000)

  it('counts bands and certainty as anybody would by hand', () => {
    const found = weighAgain([shownAs(-1, -1.5), shownAs(0, 0.2), shownAs(1, 0.4), shownAs(2, 1.9)], 1)
    // Three of four bands hold the truth: 1 lies .6 above .4.
    expect(found.inside.value).toBe(0.75)
    expect(found.told).toBe(0.75)
    // Deviations from the means .5 and .25 are -1.5, -.5, .5, 1.5 and -1.75, -.05, .15, 1.65: 5.2 over the root of 5 times 5.81.
    expect(found.follows.value).toBeCloseTo(5.2 / Math.sqrt(5 * 5.81), 3)
    expect(found.real).toBeCloseTo(5.2 ** 2 / (5 * 5.81), 2)
  })

  it('looks apart at people far from the middle, and counts nobody twice', () => {
    // Four people and two skills. The first is far ahead in both, the second far ahead in one and close to the middle in the other.
    const first = [[shownAs(1, 2), shownAs(1.6, 2), shownAs(0, 0.5), shownAs(-1, -2)], [shownAs(2.5, 2), shownAs(0, 0.1), shownAs(0.8, 0.2), shownAs(-1.5, -1.8)]]
    const [ahead10, middle, behind] = edges([[first, first, first, first]])
    expect(ahead10?.who).toBe('ahead')
    expect(ahead10?.people).toBe(2)
    // Three bands of people far ahead, all with the truth at 2: the one up to 1.55 misses it, those from 1.05 to 2.15 and from 1.95 on hold it.
    expect(ahead10?.after[0]?.inside.value).toBeCloseTo(2 / 3, 2)
    expect(ahead10?.after[0]?.truly).toBeCloseTo(100 * phi(2), 0)
    expect(ahead10?.after[0]?.shown).toBeCloseTo((100 * (phi(1) + phi(1.6) + phi(2.5))) / 3, 0)
    expect(middle).toMatchObject({ who: 'middle', people: 2, after: [{ inside: { value: 0.5 } }, {}, {}, {}] })
    expect(behind).toMatchObject({ who: 'behind', people: 1, after: [{ visits: 1, inside: { value: 0.5 } }, { visits: 2 }, { visits: 4 }, { visits: 8 }] })
    expect(edges([])).toEqual([])
  })

  it('finds that bands fail people far from the middle just as often as theory says, although everything is as the model thinks', () => {
    // What is shown after one endless visit is s (t + e), with s the share that is real and e normal: how often does a band of that width hold t, for t in the outer tenths?
    const s = 1 / (1 + 0.35 ** 2 + 0.95 ** 2 + 0.85 ** 2)
    const [half, wobble] = [1.2816 * Math.sqrt(1 - s), Math.sqrt(s * (1 - s))]
    let [kept, all] = [0, 0]
    for (let t = 1.2816; t < 6; t += 0.001) {
      const weight = Math.exp(-0.5 * t * t)
      kept += weight * (phi((half + (1 - s) * t) / wobble) - phi(((1 - s) * t - half) / wobble))
      all += weight
    }
    expect(kept / all).toBeCloseTo(0.41, 1)
    const rows = edges([played])
    const [ahead10, middle, behind] = rows
    const counted = ((ahead10?.after[0]?.inside.value ?? 0) + (behind?.after[0]?.inside.value ?? 0)) / 2
    expect(Math.abs(counted - kept / all)).toBeLessThan(0.12)
    expect(rows.map((r) => r.outcome)).toEqual(['breaks', 'holds', 'breaks'])
    expect(middle?.after[0]?.inside.value).toBeGreaterThan(0.95)
    expect(ahead10?.after[0]?.truly).toBeCloseTo(95, -1)
    expect(ahead10?.after[0]?.shown).toBeLessThan(80)
  })

  it('says of the people shown furthest ahead how many truly are, as theory does', () => {
    const [row, ...others] = picked([played], { visits: 0, looking: [], shown: [] })
    expect(others).toEqual([])
    expect(row?.people).toBe(60)
    for (const [k, r] of recovered(endless, played, 600)[0]?.after.map((a) => a.follows.value).entries() ?? []) {
      // Whoever is shown at z truly stands at r z, give or take the root of 1 - r².
      let [upper, tenth, all] = [0, 0, 0]
      for (let z = 1.2816; z < 6; z += 0.001) {
        const weight = Math.exp(-0.5 * z * z)
        upper += weight * phi((r * z) / Math.sqrt(1 - r * r))
        tenth += weight * phi((r * z - 1.2816) / Math.sqrt(1 - r * r))
        all += weight
      }
      const after = row?.after[k]
      expect(Math.abs((after?.ahead.value ?? 0) - upper / all), 'ahead of the middle').toBeLessThan(0.12)
      expect(Math.abs((after?.among.value ?? 0) - tenth / all), 'among the ten').toBeLessThan(0.17)
      expect(after?.inside.high).toBeGreaterThan(0.8)
    }
  }, 90_000)

  it('finds them by what we show and judges them by what is true', () => {
    // Twenty people and one skill: the two we show furthest ahead are one who truly is and one who is behind the middle.
    const twenty = [...Array.from({ length: 18 }, (_, i) => shownAs(-i / 10, 3)), shownAs(1.4, 1.5), shownAs(1.2, -0.4)]
    const [one, every] = picked([], { visits: 3, looking: [], shown: [twenty] })
    expect(every).toBeUndefined()
    expect(one).toMatchObject({ seen: 'every-place', people: 2, after: [{ visits: 3, ahead: { value: 0.5 }, among: { value: 0.5 }, inside: { value: 0.5 } }] })
    expect(one?.says.en).toContain('50 of 100 of them truly are ahead of the middle, and 50 truly are among the ten.')
  })

  it('says how often the one shown ahead truly is, as counting pairs does', () => {
    expect(rightly(0)).toBe(0.5)
    expect(rightly(1)).toBe(1)
    expect(rightly(0.5)).toBeCloseTo(2 / 3, 12)
    const rng = createRng('pairs')
    for (const r of [0.3, 0.6]) {
      const both = Array.from({ length: 40_000 }, () => {
        const [t, u, e, g] = [rng.normal(), rng.normal(), rng.normal(), rng.normal()]
        return (t - u) * (r * (t - u) + Math.sqrt(1 - r * r) * (e - g)) > 0 ? 1 : 0
      })
      expect(mean(both)).toBeCloseTo(rightly(r), 2)
    }
  })

  it('knows more from several places than from one, and nothing extra from places about something else', () => {
    const two = [made('aqueduct', [{ loads: { precision: 1 }, of: 400 }]), made('watch', [{ loads: { precision: 1 }, of: 400 }])]
    const [found] = together(whole(shownAround(two, 400, createRng('several'))).result, 400)
    // Half of the knack and of the day are left: 1 / (1 + .35² + (.95² + .85²) / 2).
    expect(found?.after.follows.value).toBeCloseTo(Math.sqrt(1 / (1 + 0.35 ** 2 + (0.95 ** 2 + 0.85 ** 2) / 2)), 1)
    expect(found?.places).toEqual(['aqueduct', 'watch'])
    expect(found?.says.en).toContain('2 of these places look at it.')
    expect(together(whole(shownAround(two.slice(0, 1), 400, createRng('several'))).result, 400)).toEqual([])
  }, 90_000)
})

describe('one person and two skills', () => {
  const at = (station: Station, people: number): ReturnType<typeof shape> => shape([{ station, after: AFTER, shown: whole(shownAt(station, [], AS_ASSUMED, AFTER, people, createRng('shape'))).result }], people)

  it('are told in the right order as often as our own numbers say, where the model is right', () => {
    const [row] = at(water, 500)
    expect(row?.after.map((a) => a.visits)).toEqual([1, 2, 4, 8])
    for (const { right, sure } of row?.after ?? []) {
      expect(right.low).toBeGreaterThan(0.5)
      expect(Math.abs(right.value - sure)).toBeLessThan(0.06)
    }
    expect(row?.outcome).not.toBe('breaks')
  }, 90_000)

  it('are told by nothing but luck where both things ask for the same skill, and we are caught being sure of it', () => {
    const twice = made('cistern', [{ loads: { cause: 1 }, of: 12 }, { loads: { systems: 1 }, of: 12, asks: { cause: 1 } }])
    const [row] = at(twice, 500)
    const last = row?.after.at(-1)
    // Nothing here depends on the second skill, and the two are told apart by chance alone.
    expect(last?.right.low).toBeLessThan(0.55)
    expect(last?.sure).toBeGreaterThan(0.65)
    expect(row?.outcome).toBe('breaks')
    expect(row?.says.en).toContain('so we are too sure of it.')
  }, 90_000)

  it('are counted as anybody would by hand, and a place with a single skill draws no shape', () => {
    const [yes, no] = [{ sure: 0.9, right: true }, { sure: 0.7, right: false }]
    const looked = { station: water, after: [1], shown: [[[shownAs(0, 0, [yes]), shownAs(0, 0, [yes]), shownAs(0, 0, [yes]), shownAs(0, 0, [no])], [shownAs(0, 0), shownAs(0, 0), shownAs(0, 0), shownAs(0, 0)]]] }
    const [row] = shape([looked, { ...looked, station: null, shown: [[[shownAs(0, 0)]]] }], 4)
    expect(row).toMatchObject({ station: 'cistern', people: 4, after: [{ visits: 1, right: { value: 0.75 }, sure: 0.85 }] })
    expect(row?.says.en).toContain('truly is higher in 75 of 100 cases')
    expect(shape([{ ...looked, shown: [[[shownAs(0, 0)]]] }], 1)).toEqual([])
  })
})

describe('single things', () => {
  it('are caught when they ask for another skill than the one we read in them', () => {
    const wrong = made('canyon', [{ loads: { sequencing: 1 }, of: 12 }, { loads: { ideas: 1 }, of: 12, asks: { negotiation: 1 } }, { loads: { ideas: 1 }, of: 12, asks: { ideas: 0.5, sequencing: 0.5 } }])
    const [row, ...rest] = thingsAt(wrong, whole(firstVisits(wrong, 2500, createRng('wrong'))).result)
    const [right, other, half] = row?.each ?? []
    expect(rest).toEqual([])
    expect(right?.outcome).toBe('holds')
    expect(right?.asks.map((a) => a.skill)).toEqual(['sequencing'])
    expect(other?.outcome).toBe('breaks')
    expect(other?.asks.find((a) => a.skill === 'negotiation')?.needed.value).toBeGreaterThan(0.8)
    // The place is told by the thing that is furthest from what we read in it.
    expect(row?.outcome).toBe('breaks')
    expect(row?.says.en).toContain('In “Thing 2 of canyon” we read 100% “Original solutions”. The invented people needed')
    expect(half?.outcome).toBe('breaks')
    for (const skill of ['ideas', 'sequencing']) expect(half?.asks.find((a) => a.skill === skill)?.needed.value).toBeCloseTo(0.5, 1)
  }, 90_000)

  it('are left out when hardly more people met them than there are skills to tell apart', () => {
    const place = made('canyon', [{ loads: { sequencing: 1 }, of: 12 }])
    const met = (people: number): number => thingsAt(place, whole(firstVisits(place, people, createRng('few'))).result).length
    // People stand next to their mirror images, so forty of them show twenty directions, and there are 25 skills.
    expect([2, 40, 60].map(met)).toEqual([0, 0, 0])
    expect(met(120)).toBe(1)
  })

  it('are worth one chance when all their chances stand and fall together', () => {
    const lumps = made('canyon', [{ loads: { sequencing: 1 }, of: 8, lumped: true }, { loads: { sequencing: 1 }, of: 8 }])
    const [row] = thingsAt(lumps, whole(firstVisits(lumps, 1500, createRng('lumps'))).result)
    const [lumped, separate] = row?.each ?? []
    expect(lumped?.chances).toBe(8)
    expect(lumped?.worth).toBeCloseTo(1, 0)
    expect(separate?.worth).toBeGreaterThan(7)
    expect(row?.outcome).not.toBe('breaks')
    expect(row?.says.en).toContain('In a visit “Thing 1 of canyon” gives 8 chances. They go together, and count for about 1.')
  }, 90_000)

  it('move nobody when our guesses are right, and everybody when a place is harder than we guessed', () => {
    const off = (station: Station): ReturnType<typeof numbersAt> => numbersAt(station, whole(firstVisits(station, 1600, createRng('numbers'))).result)
    const [fair] = off(made('spans', [{ loads: { persistence: 1 }, of: 40 }]))
    expect(fair?.outcome).not.toBe('breaks')
    expect(Math.abs(fair?.off[0]?.guessed.value ?? 1)).toBeLessThan(0.05)
    const guessedWrong = made('spans', [{ loads: { persistence: 1 }, of: 40 }])
    const asPlayed = guessedWrong.policy
    // Everybody plays as if they had one standard deviation less to bring.
    const [hard] = off({ ...guessedWrong, policy: (form, who, rng) => asPlayed(form, { ...who, behind: (o) => who.behind(o) - 1 }, rng) })
    expect(hard?.outcome).toBe('breaks')
    // Of one deviation in the result, 1 / 2.7475 is taken for skill.
    expect(hard?.off.map((o) => o.skill)).toEqual(['persistence'])
    expect(hard?.off[0]?.guessed.value).toBeCloseTo(-1 / 2.7475, 1)
    expect(Math.abs(hard?.off[0]?.learned.value ?? 1)).toBeLessThan(0.05)
  }, 90_000)
})

describe('the same person twice', () => {
  it('is told in pairs of people as counting them would', () => {
    const rng = createRng('ahead')
    const truth = Array.from({ length: 4000 }, () => rng.normal())
    const luck = truth.map(() => 0.6 * rng.normal())
    const others = truth.map((t, i) => 0.5 * t + (luck[i] ?? 0))
    const found = ahead(others.map((v) => v + 0.3), others, truth)
    expect(found.lead).toEqual({ value: 0.3, low: 0.3, high: 0.3 })
    // Two people of equal skill differ by luck alone, once for each of them.
    const pairs = luck.flatMap((a, i) => luck.slice(i + 1, i + 6).map((b) => (a + 0.3 > b ? 1 : 0)))
    expect(found.of100.value).toBeCloseTo(100 * mean(pairs), -0.5)
    expect(found.of100.value).toBeCloseTo(100 * phi(0.3 / (0.6 * Math.SQRT2)), -0.5)
  })

  it('is shown further ahead where the draw gives easier rules, by as much as theory says', () => {
    const fair = made('spans', [{ loads: { persistence: 1 }, of: 200 }])
    const asPlayed = fair.policy
    // With the first set of rules everybody plays as if they had one standard deviation less to bring.
    const unfair: Station = { ...fair, policy: (form, who, rng) => asPlayed(form, { ...who, behind: (o) => who.behind(o) - ((form as Deal).family === 0 ? 1 : 0) }, rng) }
    const at = (station: Station): ReturnType<typeof dealtAt> => dealtAt(station, whole(firstVisits(station, 1200, createRng('dealt'))).result)
    const [even] = at(fair)
    expect(even?.outcome).toBe('holds')
    expect(about(even)).toBeLessThan(53)
    const [apart] = at(unfair)
    expect(apart?.outcome).toBe('breaks')
    // Of a deviation in the result a share s is shown as skill, and people of equal skill are shown apart by the root of s (1 - s) anyway.
    const s = 1 / (1 + 0.35 ** 2 + 0.95 ** 2 + 0.85 ** 2)
    expect(apart?.pairs.lead.value).toBeCloseTo(s, 1)
    expect(Math.abs(about(apart) - 100 * phi(s / Math.sqrt(2 * s * (1 - s))))).toBeLessThan(4)
    expect(apart?.says.en).toContain('One is dealt the rules “Rules 2” and the other “Rules 1”.')
    expect(at(made('spans', [{ loads: { persistence: 1 }, of: 20 }], 1))).toEqual([])
  }, 90_000)

  it('gets no lead from training once we take the usual gain off, and a clear one from the best of four visits', () => {
    const { result, slices } = whole(versions(water, [water], 220, createRng('versions')))
    expect(slices).toHaveLength(220)
    const [row] = practiceAt(water, result)
    expect(row?.skills.map((s) => s.skill)).toEqual(['cause', 'systems'])
    for (const { ahead, uncorrected, best } of row?.skills ?? []) {
      expect(uncorrected.value).toBeGreaterThan(ahead.value + 3)
      expect(ahead.value).toBeGreaterThan(44)
      expect(ahead.value).toBeLessThan(56)
      expect(best.value).toBeGreaterThan(65)
    }
    expect(row?.outcome).not.toBe('breaks')
  }, 90_000)
})

describe('worlds that are not as we think', () => {
  const endless = made('aqueduct', [{ loads: { precision: 1 }, of: 400 }])

  it('cost as much certainty as can be worked out on paper', () => {
    const { result } = whole(worlds([endless], [endless], 400, createRng('worlds')))
    // After four visits without end, ease, the knack and a quarter of the day are left beside the skill.
    const real = (ease = 0.35, knack = 0.95, day = 0.85): number => 1 / (1 + ease ** 2 + knack ** 2 + day ** 2 / 4)
    const paper = { 'as-assumed': real(), ease: real(0.7), knack: real(0.35, 1.5 * 0.95), day: real(0.35, 0.95, 1.5 * 0.85), unrelated: real(), harder: real(), hollow: 0 }
    expect(result.map((r) => r.world)).toEqual(Object.keys(paper))
    for (const { world, after, off, outcome } of result) {
      // We cannot know in which world we are, so we claim the same in all of them. 400 chances are a little less than endless ones.
      expect(after.told, world).toBeLessThan(real())
      expect(after.told, world).toBeGreaterThan(real() - 0.04)
      expect(Math.abs(after.real - paper[world as keyof typeof paper]), world).toBeLessThan(0.12)
      expect(Math.abs(off.value - (world === 'harder' ? -0.5 * real() : 0)), world).toBeLessThan(0.09)
      if (world === 'as-assumed') expect(outcome).not.toBe('breaks')
      if (world === 'knack' || world === 'hollow') expect(outcome, world).toBe('breaks')
    }
    expect(result.find((r) => r.world === 'harder')?.says.en).toContain('Everybody would be shown too low')
  }, 90_000)

  it('show ease with games as skill, and hurry as a lack of it, by as much as the place lets through', () => {
    const { result } = whole(versions(endless, [endless], 300, createRng('ease')))
    const [groups] = groupsAt(endless, result)
    // One and a half deviations of ease count .35 each, and of all that a visit shows one part in 2.7475 is taken for skill.
    const s = 1 / 2.7475
    expect(Math.abs((groups?.skills[0]?.ahead.value ?? 0) - 100 * phi((1.5 * 0.35 * s) / Math.sqrt(2 * s * (1 - s))))).toBeLessThan(2.5)
    expect(groups?.outcome).toBe('breaks')
    const twins = twinsOf([{ station: endless, versions: result }])
    const rusher = twins.find((t) => t.twin === 'rusher')
    expect(rusher?.pairs.lead.value).toBeCloseTo(-0.6 / 2.7475, 1)
    expect(rusher?.outcome).toBe('breaks')
    // A year of growth ends one deviation higher. Four visits on the way there show the middle of it at best, and of that less than half is taken for skill.
    const [grown] = growthOf([{ station: endless, versions: result }])
    expect(grown?.shown.value).toBeGreaterThan(0.1)
    expect(grown?.shown.value).toBeLessThan(0.5 / (1 + 0.35 ** 2 + 0.95 ** 2) + 0.05)
    expect(grown?.outcome).toBe('breaks')
  }, 90_000)
})

describe('forecasts', () => {
  it('are worth something for the person they are about, and less than nothing for anybody else', () => {
    const place = made('aqueduct', [{ loads: { precision: 1 }, of: 60 }])
    const lived = whole(live([place], { people: 900, weeks: 60 }, createRng('forecasts'))).result
    const [own] = forecasts(lived)
    expect(own?.kind).toBe('again')
    expect(own?.beyondEase.low).toBeGreaterThan(1.1)
    expect(own?.outcome).not.toBe('breaks')
    // The same results, each of them handed to somebody else who came back.
    const back = lived.people.filter((p) => p.visits.filter((v) => v.counted).length > 1)
    const second = new Map(back.map((p, i) => [p.person, back[(i + 1) % back.length]?.visits.filter((v) => v.counted)[1]?.evidence ?? []]))
    const mixed: Study = { ...lived, people: back.map((p) => ({ ...p, visits: p.visits.filter((v) => v.counted).slice(0, 2).map((v, k) => (k === 1 ? { ...v, evidence: second.get(p.person) ?? [] } : v)) })) }
    const [other] = forecasts(mixed)
    expect(other?.beyondEase.high).toBeLessThan(1)
    expect(other?.outcome).toBe('breaks')
  }, 90_000)
})

describe('our own registered questions', () => {
  const answers = (found: ReadonlyArray<{ at: StationId | null; status: 'not-supported' | 'supported' }>): Settled[] =>
    REGISTRY.questions.map((question, i) => {
      const own = i === 0 ? found : []
      const cases = own.map(({ at, status }) => ({ about: { key: `${at}`, places: at ? [{ station: at, edition: 1 }] : [], skills: [], name: null }, status, says: same('Made for a test.'), learning: null, answering: null }))
      return { question, status: own.some((c) => c.status === 'not-supported') ? 'not-supported' : 'supported', cases }
    })
  const oasis = made('oasis', [{ loads: { systems: 1 }, of: 12 }])

  it('notice an empty place only where one of them says so about that place, and says so nowhere else', () => {
    const hollow = (empty: Settled[] | null, usual = answers([])): ReturnType<typeof hollowOf> => hollowOf({ usual, mixed: usual, hollow: empty }, 300, [water, oasis])
    const seen = hollow(answers([{ at: 'oasis', status: 'not-supported' }]))
    expect(seen.at.map((a) => a.after[0]?.found)).toEqual([0, 1])
    expect(seen).toMatchObject({ outcome: 'breaks', stopped: 0 })
    expect(seen.says.en).toContain('notices at 1 of 2 places')
    expect(hollow(answers([{ at: null, status: 'not-supported' }]))).toMatchObject({ outcome: 'holds' })
    // A question that is wrong about a crowd in which nothing is wrong tells nobody anything.
    const always = answers([{ at: 'oasis', status: 'not-supported' }])
    expect(hollow(always, always).at.map((a) => a.after[0]?.found)).toEqual([0, 0])
    expect(hollow(null)).toMatchObject({ outcome: 'breaks', stopped: 1 })
    expect(hollow(null).says.en).toContain('stopped with an error')
  })

  it('are told as unanswered where one of our checks stopped, and that counts as a break where nothing is wrong', () => {
    const [first] = questions({ usual: null, mixed: answers([]), hollow: null }, 300)
    expect(first).toMatchObject({ id: REGISTRY.questions[0]?.id, usual: 'stopped', mixed: 'supported', hollow: 'stopped', outcome: 'breaks' })
    expect(first?.says.en).toContain('our own check stopped with an error')
  })
})

describe('faults that were put in on purpose', () => {
  const place = made('aqueduct', [{ loads: { precision: 1 }, of: 60 }])
  const sister = made('watch', [{ loads: { precision: 1 }, of: 60 }])
  const tried = (stations: readonly Station[]): ReturnType<typeof faultsOf> => {
    const { result: firsts } = whole(firstVisits(place, 800, createRng('newcomers')))
    return faultsOf([{ station: place, found: whole(faultsAt(place, stations, firsts, 400, createRng('faults'))).result }], 400)
  }
  const alone = tried([place])
  const found = (all: ReturnType<typeof faultsOf>, fault: string): Array<{ newcomers: number; found: number; weeks: number | null }> => all.find((f) => f.fault === fault)?.at[0]?.after ?? []

  it('are noticed as soon as the running sums allow, and later where fewer people come', () => {
    // .3 of a deviation is .18 of what results differ by. In a batch of 50 that is 1.2 standard errors, and running sums need about eight such batches, or six for the first of two sets.
    const [much, little] = found(alone, 'harder')
    expect(much?.newcomers).toBe(100)
    // A hundred stories are told of it.
    expect(much?.found).toBeGreaterThan(0.75)
    expect(much?.weeks).toBeGreaterThanOrEqual(5)
    expect(much?.weeks).toBeLessThanOrEqual(10)
    expect(little?.found).toBeLessThan(much?.found ?? 0)
    // Solutions that a tenth of the people know hardly move anything.
    expect(found(alone, 'few')[0]?.found).toBeLessThan(0.35)
    expect(found(alone, 'many')[0]?.found).toBeGreaterThan(found(alone, 'few')[0]?.found ?? 1)
  }, 90_000)

  it('are dated by the first look that saw them, and a check that ends with an error has seen nothing', () => {
    const looks: number[] = []
    const from = (week: number) => (at: number): boolean => { looks.push(at); return at >= week }
    expect(firstWeek([4, 8, 13, 26], from(8))).toBe(8)
    expect(looks).toEqual([26, 13, 8, 4])
    expect(firstWeek([4, 8, 13, 26], from(1))).toBe(4)
    expect(firstWeek([4, 8, 13, 26], from(27))).toBeNull()
    expect(firstWeek([4, 8], () => { throw new Error('not positive definite') })).toBe('stopped')
    expect(firstWeek([4, 8], (at) => { if (at < 8) throw new Error('not positive definite'); return true })).toBe(8)
  })

  it('are judged by many stories, and never by one', () => {
    const after = [100, 25].map((newcomers) => ({ newcomers, found: 0, weeks: null, stopped: 0 }))
    const never = { many: after, few: after, harder: after, quiet: after, expected: after.map((a) => ({ ...a, found: 1 })), touch: after, gain: after }
    const outcomes = (people: number, places = 1): unknown => Object.fromEntries(faultsOf(Array.from({ length: places }, () => ({ station: place, found: never })), people).map((f) => [f.fault, `${f.trials} ${f.outcome}`]))
    expect(outcomes(1600)).toEqual({ many: '200 breaks', few: '200 breaks', harder: '200 breaks', quiet: '200 holds', expected: '100 breaks', touch: '10 breaks', gain: '10 breaks' })
    // Too few people for more than one long look at a place: that one says nothing, and one at each of ten places does.
    expect(outcomes(40)).toMatchObject({ touch: '1 open', gain: '1 open' })
    expect(outcomes(40, 10)).toMatchObject({ touch: '1 breaks', gain: '1 breaks' })
  })

  it('are seldom seen where there are none', () => {
    // Two sets of rules with 52 batches each, and one needless alarm in 465 batches: 1 - e^(-104/465).
    const [year] = found(alone, 'quiet')
    expect(Math.abs((year?.found ?? 1) - 0.2)).toBeLessThan(0.13)
    expect(year?.weeks).toBeNull()
  }, 90_000)

  it('stay hidden on touch screens until a second place looks at the same skill', () => {
    const [none] = found(alone, 'touch')
    expect(none?.found).toBe(0)
    expect(alone.find((f) => f.fault === 'touch')?.says.en).toContain('No other place looks at the same skill yet')
    const [seen] = found(tried([place, sister]), 'touch')
    expect(seen?.found).toBeGreaterThan(0.5)
  }, 90_000)
})

describe('the weekly watch', () => {
  const row = (more: Partial<Given>): Given => ({ person: 'p-1', station: 'cistern', edition: 1, family: 0, day: 0, fresh: true, invited: false, at: 0, ...more })
  /** So many results around a middle, spread by exactly one standard deviation. */
  const cell = (n: number, middle: number, more: Partial<Given>): Given[] => Array.from({ length: n }, (_, i) => row({ ...more, person: `p-${more.family}-${more.fresh}-${i}`, at: middle + (i === n - 1 && n % 2 === 1 ? 0 : i % 2 === 0 ? 1 : -1) }))

  it('calls as it would have at a French entrance test whose questions had got around', () => {
    // 517 newcomers and 139 people who came back (Lenhard and others): the old test led by .61, redrawn signs by .51, new tests by .03 to .18.
    const heard = (lead: number): ReturnType<typeof leaks>[number] | undefined =>
      leaks([...cell(517, 0, { family: 0 }), ...cell(139, lead, { family: 0, fresh: false }), ...cell(30_000, 0, { family: 1 }), ...cell(30_000, 0, { family: 1, fresh: false })], [water]).find((l) => l.family === 0)
    const z95 = (l: ReturnType<typeof heard>): number => (l?.numbers ? l.numbers.lead.value / ((l.numbers.lead.high - l.numbers.lead.value) / 1.96) : Number.NaN)
    for (const [lead, z, verdict] of [[0.61, 6.4, 'act'], [0.51, 5.3, 'act'], [0.3, 3.1, 'look'], [0.18, 1.9, 'fine'], [0.12, 1.3, 'fine'], [0.03, 0.3, 'fine']] as const) {
      const found = heard(lead)
      expect(found?.verdict, `${lead}`).toBe(verdict)
      expect(Math.abs(z95(found) - z), `${lead}`).toBeLessThan(0.1)
    }
    expect(heard(0.61)?.says.en).toBe('With the rules “Rules 1”, people who come back are much further ahead than with the other rules here. Their solutions are known, and they rest from now on.')
  })

  it('stays silent about a set of rules until enough people are new, and enough have come back', () => {
    const [few] = leaks([...cell(100, 0, { family: 0 }), ...cell(100, 0, { family: 0, fresh: false }), ...cell(300, 0, { family: 1 }), ...cell(300, 0, { family: 1, fresh: false })], [water])
    expect(few).toMatchObject({ verdict: 'not-enough-data', numbers: null, counted: { have: 100, needs: 200 } })
  })

  it('counts how many people share one set of rules', () => {
    const met = (sets: readonly number[]): Given[] => sets.flatMap((n, family) => Array.from({ length: n }, (_, i) => row({ person: `p-${family}-${i}`, family })))
    const [two] = exposure(met([60, 40]), [water])
    expect(two).toMatchObject({ skill: 'cause', verdict: 'act', numbers: { sets: 2, most: { value: 0.6 }, met: null } })
    expect(two?.says.en).toContain('seen through only 2 sets of rules')
    expect(two?.says.en).toContain('It takes 2 more.')
    const wide = made('storm', [{ loads: { prioritising: 1 }, of: 5 }], 5)
    const [five] = exposure(met([40, 40, 40, 40, 40]).map((g) => ({ ...g, station: 'storm' as const })), [wide])
    expect(five).toMatchObject({ verdict: 'fine', numbers: { sets: 5, most: { value: 0.2 } } })
    // Three visits out of four go to one of two places. With three sets of its own instead of two, each of them would be met in a quarter of all visits.
    const [uneven] = exposure([...met([75, 75]), ...met([25, 25]).map((g) => ({ ...g, person: `${g.person}-too`, station: 'oasis' as const }))], [water, made('oasis', [{ loads: { cause: 1 }, of: 9 }])])
    expect(uneven).toMatchObject({ verdict: 'act', numbers: { sets: 4, most: { value: 0.375 } } })
    expect(uneven?.says.en).toContain('It takes 1 more.')
    // Whoever has come back three times has met one, two or all of three sets.
    const back = ['a', 'b', 'c', 'd'].flatMap((p, k) => [0, 1, 2].map((v) => row({ person: `p-${p}`, family: Math.min(v, k) })))
    const [three] = exposure([...met([40, 40, 40]), ...back], [made('cistern', [{ loads: { cause: 1 }, of: 9 }], 3)])
    expect(three?.numbers?.met).toBe(0.5)
  })

  it('asks only people drawn by lot what coming back gives', () => {
    const back = (n: number, better: number, invited: boolean): Given[] => Array.from({ length: n }, (_, i) => `p-${invited}-${i}`).flatMap((person, i) => [row({ person }), row({ person, day: 35, fresh: false, invited, at: i < better ? 1 : -1 })])
    for (const [better, verdict] of [[150, 'fine'], [168, 'look'], [210, 'act'], [90, 'act']] as const) expect(recall(back(300, better, true))[0]?.verdict, `${better}`).toBe(verdict)
    const [both] = recall([...back(300, 150, true), ...back(400, 300, false)])
    expect(both).toMatchObject({ verdict: 'fine', numbers: { drawn: { value: 0.5 }, alone: { value: 0.75 } } })
    expect(both?.says.en).toContain('Among those who came back of their own accord it was 75')
    expect(recall(back(200, 100, true))[0]?.verdict).toBe('not-enough-data')
  })

  it('watches newcomers everywhere, and asks what coming back gives only where somebody can come back', () => {
    const places = [steps, water]
    const seen = watch(whole(live(places, { people: 700, weeks: 60, habits: { usual: 3, learner: 1 } }, createRng('watch'))).result, places)
    expect(new Set(seen.weeks.map((w) => w.station))).toEqual(new Set(['baseline', 'cistern']))
    expect(new Set([...seen.leaks, ...seen.recall].map((w) => w.station))).toEqual(new Set(['cistern']))
    expect(seen.exposure.map((e) => e.skill)).toEqual(['cause', 'systems'])
    // Everybody takes the first steps, and hears that they are watched as well.
    expect(seen.weeks.find((w) => w.station === 'baseline')).toMatchObject({ verdict: 'fine', counted: { have: 700 } })
  }, 90_000)

  it('holds every batch against all that came before it', () => {
    const rng = createRng('past')
    for (let k = 0; k < 20; k++) {
      const batches = Array.from({ length: 25 }, () => Array.from({ length: rng.int(20, 45) }, () => rng.normal(rng.range(-1, 1), 1.3)))
      const slow = batches.flatMap((batch, i) => {
        const past = batches.slice(0, i).flat()
        return past.length < 200 ? [] : [(mean(batch) - mean(past)) / Math.sqrt(variance(past) * (1 / batch.length + 1 / past.length))]
      })
      againstPast(batches).forEach((v, i) => expect(v).toBeCloseTo(slow[i] ?? Number.NaN, 9))
      expect(againstPast(batches)).toHaveLength(slow.length)
    }
  })

  it('raises an alarm for nothing about as seldom as the textbook says, and notices a change about as fast', () => {
    const rng = createRng('textbook')
    const batch = (shift = 0): number[] => Array.from({ length: 20 }, () => rng.normal(shift))
    // Two running sums with slack 1/2 and alarm 5 go off for nothing once in 465 batches (Montgomery), so in one year of 52 in about ten.
    const needless = Array.from({ length: 1500 }, () => (weekly(Array.from({ length: 62 }, () => batch())).alarm === null ? 0 : 1))
    expect(mean(needless)).toBeGreaterThan(0.06)
    expect(mean(needless)).toBeLessThan(1 - Math.exp(-52 / 465) + 0.04)
    // A change of one standard error is noticed after 10.4 batches on average.
    const past = Array.from({ length: 150 }, () => batch())
    const quiet = past.map((b) => b.map((v) => v - mean(b)))
    const waits = Array.from({ length: 400 }, () => (weekly([...quiet, ...Array.from({ length: 120 }, () => batch(1 / Math.sqrt(20)))]).alarm ?? 270) - 149)
    expect(mean(waits)).toBeGreaterThan(9)
    expect(mean(waits)).toBeLessThan(12.5)
    expect(weekly([...quiet, ...Array.from({ length: 120 }, () => batch(1 / Math.sqrt(20)))]).better).toBe(true)
  }, 90_000)
})

describe('the whole laboratory', () => {
  // The last of them says it looks at a skill that nothing there is read for.
  const boast = made('tales', [{ loads: { support: 1 }, of: 16 }])
  const places = [steps, water, made('oasis', [{ loads: { systems: 1 }, of: 12 }], 5), wander, { ...boast, claims: { ...boast.claims, learning: 0.5 } }]
  const order: Order = { seed: 'small', people: 48, crowd: 260 }
  const first = whole<Progress, LabReport>(run(places, order))

  it('gives the same report for the same order', () => {
    expect(whole(run(places, order)).result).toEqual(first.result)
  }, 90_000)

  it('says how far it has come, from the beginning to the end', () => {
    const done = first.slices.map((s) => s.done)
    expect(done).toEqual(done.toSorted((a, b) => a - b))
    expect(done[0]).toBeLessThan(0.01)
    expect(done.at(-1)).toBeGreaterThan(0.8)
    expect(Math.max(...done)).toBeLessThan(1)
    expect(new Set(first.slices.map((s) => s.doing.en)).size).toBeGreaterThan(5)
  })

  it('tries every place there is, and takes the first steps for what they are', () => {
    const { result } = first
    const open = ['cistern', 'oasis', 'tales']
    // What the file holds is shorter, and reads back as the same report.
    const stored = JSON.stringify(z.encode(LabReport, result))
    expect(LabReport.parse(JSON.parse(stored))).toEqual(result)
    expect(stored.length).toBeLessThan(JSON.stringify(result).length)
    // Free play alone leaves nothing that could be tried. The first steps are part of every visit.
    expect(result.places.map((p) => p.station)).toEqual(['baseline', ...open])
    expect(changedSince(result, places)).toEqual([])
    for (const part of ['recovered', 'things', 'numbers', 'practice', 'groups', 'dealt'] as const) expect([...new Set(result[part].map((r) => r.station))], part).toEqual(open)
    for (const f of result.faults) expect(f.at.map((a) => a.station), f.fault).toEqual(open)
    expect(result.together.map((t) => [t.skill, t.places])).toEqual([['cause', ['cistern']], ['systems', ['cistern', 'oasis']], ['support', ['tales']]])
    const [unread, ...more] = result.recovered.filter((r) => r.after.length === 0)
    expect(more).toEqual([])
    expect(unread).toMatchObject({ station: 'tales', skill: 'learning', people: 0, outcome: 'breaks' })
    expect(headlines(result, 'breaks').filter((b) => b.part === 'recovered').map((b) => b.says.en).join()).toContain('tales: This place says it looks at “Learning')
    // All of these places are just as the model believes. Few people are no reason to call a break, and luck does it once in some 600 times.
    const judged = (['recovered', 'together', 'shape', 'things', 'numbers', 'dealt', 'practice'] as const).flatMap((part) => result[part].filter((r) => r.outcome === 'breaks' && r !== unread).map((r) => `${part}: ${r.says.en}`))
    expect(judged.length, judged.join('\n')).toBeLessThanOrEqual(1)
    // Two places and all of them together look at more than one skill.
    expect(result.shape.map((r) => r.station)).toEqual(['cistern', null])
    expect(result.questions).toHaveLength(24)
    // Two places look at one skill, so an unfair one could be told from people who truly differ.
    expect(result.faults.find((f) => f.fault === 'touch')?.says.en).not.toContain('No other place')
  })

  it('tells in front which part broke and which held, in the words of that part, and of which place', () => {
    const { result } = first
    expect(result.breaks.length).toBeGreaterThan(3)
    for (const outcome of ['breaks', 'holds'] as const) {
      const told = headlines(result, outcome)
      expect(told.map(({ part, row }) => ({ part, row }))).toEqual(result[outcome])
      for (const { part, row, says, people, outcome: own } of told) {
        const found = result[part][row]
        expect(own).toBe(outcome)
        expect(people).toBe(found?.people)
        const place = found && 'station' in found ? result.places.find((p) => p.station === found.station)?.name : undefined
        expect(says.en).toBe(place ? `${place.en}: ${found?.says.en}` : found?.says.en)
        expect(says.fr).toBe(place ? `${place.fr} : ${found?.says.fr}` : found?.says.fr)
      }
    }
    // One place cannot be confused with another, and needs no name.
    const alone: LabReport = { ...result, recovered: result.recovered.map((r) => ({ ...r, station: 'tales' })) }
    expect(headlines(alone, 'breaks').some((b) => b.says.en.startsWith('This place says'))).toBe(true)
  })

  it('says that something broke wherever anything did, and that it held only where nothing broke or is open', () => {
    const { result } = first
    for (const part of ['edges', 'picked', 'shape', 'things', 'numbers', 'practice', 'groups', 'dealt', 'growth'] as const) {
      expect(result.breaks.some((h) => h.part === part), part).toBe(result[part].some((r) => r.outcome === 'breaks'))
      expect(result.holds.some((h) => h.part === part), part).toBe(result[part].every((r) => r.outcome === 'holds'))
    }
  })

  it('has no word about people that we promised never to use, and no slip of the pen', () => {
    for (const { at, text } of [...textsIn(first.result), ...textsIn(PARTS)]) expect(faults(text), at).toEqual([])
  })

  it('answers through its worker as it does here', async () => {
    const answers: Answer[] = []
    const self = { onmessage: null as ((event: { data: Order }) => void) | null, postMessage: (answer: Answer) => answers.push(answer) }
    vi.stubGlobal('self', self)
    // Two places of our own instead of the real ones, whose number will grow and would make this take ever longer.
    vi.doMock('@/stations', () => ({ STATIONS: { baseline: steps, cistern: water } }))
    await import('@/science/lab/worker')
    self.onmessage?.({ data: { seed: 'worker', people: 8, crowd: 12 } })
    vi.doUnmock('@/stations')
    vi.unstubAllGlobals()
    expect(answers.slice(0, -1).every((a) => a.kind === 'progress')).toBe(true)
    const last = answers.at(-1)
    expect(last?.kind).toBe('report')
    if (last?.kind === 'report') expect(LabReport.parse(z.encode(LabReport, last.report)).places.map((p) => p.station)).toEqual(['baseline', 'cistern'])
  }, 90_000)
})

describe('what is judged', () => {
  it('holds inside its bounds, breaks clearly outside, and is open in between', () => {
    expect(lies({ value: 50, low: 46, high: 54 }, 44, 56)).toBe('holds')
    expect(lies({ value: 58, low: 54, high: 62 }, 44, 56)).toBe('open')
    // Outside, but by no more than luck brings when hundreds of things are tried: half as far again reaches 54.5.
    expect(lies({ value: 62, low: 57, high: 67 }, 44, 56)).toBe('open')
    expect(lies({ value: 64, low: 59, high: 69 }, 44, 56)).toBe('breaks')
    expect(lies({ value: 38, low: 35, high: 41 }, 44, 56)).toBe('breaks')
  })

  it('may be a little too sure, and never clearly so', () => {
    const right = { value: 0.6, low: 0.56, high: 0.64 }
    expect(earned(0.5, right)).toBe('holds')
    expect(earned(0.65, right)).toBe('holds')
    expect(earned(0.67, right)).toBe('breaks')
    expect(earned(0.67, { value: 0.6, low: 0.52, high: 0.68 })).toBe('open')
  })

  it('is out of date as soon as a place is new, dealt by other rules or read with other numbers', () => {
    const places = [{ station: 'cistern' as const, edition: 1, name: same('cistern'), numbers: 'assumed' as const }]
    const later = made('oasis', [{ loads: { systems: 1 }, of: 12 }])
    expect(changedSince({ places }, [water])).toEqual([])
    expect(changedSince({ places }, [water, later])).toEqual([later])
    expect(changedSince({ places }, [water, wander])).toEqual([])
    expect(changedSince({ places }, [{ ...water, edition: 2 }]).map((s) => s.id)).toEqual(['cistern'])
    expect(changedSince({ places: places.map((p) => ({ ...p, numbers: 'simulated' as const })) }, [water])).toEqual([water])
  })
})

describe('the sentences', () => {
  it('exist in both languages, with the same blanks and the right marks', () => {
    const folder = resolve(__dirname, '../src/science/lab')
    const written = readdirSync(folder).flatMap((file) => [...readFileSync(resolve(folder, file), 'utf8').matchAll(/en: '((?:[^'\\]|\\.)*)',\s*fr: '((?:[^'\\]|\\.)*)'/g)].map(([, en = '', fr = '']) => ({ file, en, fr })))
    expect(written.length).toBeGreaterThan(80)
    const blanks = (s: string): string[] => [...s.matchAll(/\{(\w+)\}/g)].map(([, name = '']) => name).toSorted()
    for (const { file, en, fr } of written.filter((w) => w.en !== '')) {
      expect(faults({ en, fr }), file).toEqual([])
      expect(blanks(fr), `${file}: ${en}`).toEqual(blanks(en))
      expect(`${en}${fr}`, file).not.toMatch(/[–]/)
    }
  })
})

describe('what was found last time', () => {
  const file = (name: string): string => resolve(__dirname, `../src/data/${name}`)

  it('can be read by the page, is small enough for it, and says everything in plain words', () => {
    expect(existsSync(file('lab.json'))).toBe(true)
    expect(statSync(file('lab.json')).size).toBeLessThan(200_000)
    const report = LabReport.parse(JSON.parse(readFileSync(file('lab.json'), 'utf8')))
    expect(report.breaks.length).toBeGreaterThan(0)
    expect(report.people).toBeGreaterThan(5000)
    // A skill that nothing is read for needs nobody to say so.
    for (const part of PART_IDS) for (const r of report[part]) if (!('after' in r && Array.isArray(r.after) && r.after.length === 0)) expect(r.people, r.says.en).toBeGreaterThan(0)
    for (const { at, text } of textsIn(report)) expect(faults(text), at).toEqual([])
  })

  it('has learned the numbers of every place by the rules it has today: if not, run npm run calibrate', () => {
    const Numbers = z.object({ n: z.int().min(1), slope: z.number(), difficulty: z.array(z.number()) })
    const Learned = z.array(Numbers.extend({ observable: z.string(), source: z.literal('simulated'), n: z.int().min(300), probe: Numbers }))
    const learned = Learned.parse(JSON.parse(readFileSync(file('calibration.json'), 'utf8')))
    const things = Object.values(STATIONS).flatMap((s) => s.observables.map((o) => o.id))
    expect(learned.map((c) => c.observable)).toEqual(things)
    // So few people are tried again in a moment, and give the very same numbers as long as nothing has changed.
    const now = Object.values(STATIONS).flatMap((s) => calibrateStation(s, learned[0]?.probe.n ?? 0))
    for (const { observable, probe } of learned) {
      const again = now.find((c) => c.observable === observable)
      for (const [k, v] of [probe.slope, ...probe.difficulty].entries()) expect([again?.slope, ...(again?.difficulty ?? [])][k], observable).toBeCloseTo(v, 6)
    }
  }, 90_000)
})
