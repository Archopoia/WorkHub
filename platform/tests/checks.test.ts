import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createRng, type Rng } from '@/core/rng'
import raw from '@/data/hypotheses.json'
import { trBoth, type Text } from '@/i18n/text'
import { calibrationOf, declareObservables } from '@/science/calibration'
import { anyDay } from '@/science/checks/anyday'
import { boxes, correlated, oneness, pairs, twoSkills } from '@/science/checks/boxes'
import { trial } from '@/science/checks/difficulty'
import { drift, runningSums } from '@/science/checks/drift'
import { delta, fairness, mantelHaenszel } from '@/science/checks/fairness'
import { foretell, walk } from '@/science/checks/foretell'
import { gates, ranges, steps, use } from '@/science/checks/gates'
import { grasped } from '@/science/checks/grasped'
import { BACKGROUND, groupings } from '@/science/checks/groups'
import { invent, type Invention, type InventedPlace } from '@/science/checks/invent'
import { inUse } from '@/science/checks/mirror'
import { adjusted, betaPart, chiSquareTail, fQuantile, leastSquares, mean, quantile, ratio } from '@/science/checks/numbers'
import { distance, distances, exact, invitations, twoShares } from '@/science/checks/outcomes'
import { atWork, atWorkOf, known, profiled, REASONING } from '@/science/checks/outside'
import { pattern, patterns, unevenness } from '@/science/checks/pattern'
import { practice } from '@/science/checks/practice'
import { asked, READINGS } from '@/science/checks/readings'
import { recovered } from '@/science/checks/recovered'
import { heaps, resultsOf, standingAlone } from '@/science/checks/results'
import { retest, sameness } from '@/science/checks/retest'
import { waiting, type Check } from '@/science/checks/verdict'
import { lengthened, omega, splitHalf, within } from '@/science/checks/within'
import type { StationId } from '@/science/evidence'
import { profileOf } from '@/science/measure'
import type { Person } from '@/science/people'
import { evaluate, half, halfOf, judge, REGISTRY } from '@/science/registry'
import { RUNGS } from '@/science/rungs'
import type { Study, StudyVisit } from '@/science/study'
import { PLACES } from './fixtures/steadyLand'

// How far a place has come is decided by people and changes with the years. Here one place stands on the first rung and all others at the bottom.
vi.mock('@/data/evidence.json', () => ({ default: { places: [{ station: 'cistern', edition: 2, rung: 'E1' }] } }))

const HOURS = ['under-1', 'over-7'] as const
/** Everybody goes everywhere once, every other day, in an order of their own. */
const tour = (rng: Rng, start = 0): Array<{ place: InventedPlace; day: number }> => rng.shuffle(PLACES).map((place, i) => ({ place, day: start + 2 * i }))
const invented = (seed: string, people: number, more: Partial<Invention> = {}): Study => invent({ seed, people, route: (_, rng) => tour(rng), ...more })
/** The same study with every visit seen through other eyes. */
const changed = (study: Study, change: (visit: StudyVisit, who: number) => StudyVisit): Study => ({ ...study, people: study.people.map((p, who) => ({ ...p, visits: p.visits.map((v) => change(v, who)) })) })
const some = (study: Study, people: number): Study => ({ ...study, people: study.people.slice(0, people) })
const verdicts = (checks: ReadonlyArray<Check<unknown>>): string[] => checks.map((c) => c.verdict)
/** The numbers of a check, which must be there. */
const told = <N>(check: Check<N> | undefined): N => {
  if (!check?.numbers) throw new Error(`No numbers: ${check?.says.en ?? 'no such check'}`)
  return check.numbers
}

describe('the mathematics behind the checks', () => {
  // Every value below was worked out in Python with scipy, statsmodels or by hand.
  it('knows the usual distributions', () => {
    for (const [a, b, x, p] of [[0.5, 0.5, 0.3, 0.36901011956554536], [2, 30, 0.05, 0.46340309014265507], [74.5, 74.5, 0.55, 0.8890845478225787], [1, 0.5, 0.99, 0.9]] as const) expect(betaPart(a, b, x)).toBeCloseTo(p, 12)
    for (const [x, df, p] of [[3.84, 1, 0.05004352124870519], [25, 12, 0.014822874597441575], [0.4, 3, 0.9402424948393607], [80, 40, 0.0001763028977385677]] as const) expect(chiSquareTail(x, df) / p).toBeCloseTo(1, 11)
    for (const [p, a, b, f] of [[0.975, 99, 99, 1.4862337676192938], [0.025, 40, 80, 0.5667736495720809], [0.975, 7, 21, 2.968630335010687]] as const) expect(fQuantile(p, a, b)).toBeCloseTo(f, 10)
    for (const [p, z] of [[1e-12, -7.034483825301131], [0.0001, -3.7190164854556804], [0.02, -2.053748910631823], [0.5, 0], [0.8, 0.8416212335729143], [0.975, 1.959963984540054], [0.99999, 4.264890793923841]] as const) expect(quantile(p)).toBeCloseTo(z, 10)
  })

  it('draws a line through points and says how sure it is', () => {
    const { b, se } = leastSquares([[1, 1, 0], [1, 2, 1], [1, 3, 0], [1, 4, 1], [1, 5, 1], [1, 6, 0], [1, 7, 1]], [2.1, 3.9, 4.2, 6.4, 7.1, 6.8, 9.3])
    ;[1.031168831168829, 1.000649350649351, 1.1409090909090904].forEach((v, i) => expect(b[i]).toBeCloseTo(v, 10))
    ;[0.21178887739514302, 0.04775708054077119, 0.1930079431414741].forEach((v, i) => expect(se[i]).toBeCloseTo(v, 10))
  })

  it('counts people and never the values they gave', () => {
    const { value, error } = ratio([[3, 4], [1, 2], [5, 5], [0, 3], [2, 4]])
    expect(value).toBeCloseTo(11 / 18, 12)
    expect(error).toBeCloseTo(0.17232894166843987, 12)
    // Every person said the same twice: twice the values, and not a bit more certainty.
    expect(ratio([[6, 8], [2, 4], [10, 10], [0, 6], [4, 8]]).error).toBeCloseTo(error, 12)
  })

  it('shares out the chance of a false alarm among many questions', () => {
    const found = adjusted([0.001, 0.008, 0.039, 0.041, 0.042, 0.06, 0.074, 0.205, 0.212, 0.216])
    ;[0.01, 0.04, 0.084, 0.084, 0.084, 0.1, 0.10571428571428572, 0.216, 0.216, 0.216].forEach((v, i) => expect(found[i]).toBeCloseTo(v, 12))
    // The order in which one asks makes no difference.
    expect(adjusted([0.042, 0.001])).toEqual([0.042, 0.002])
  })

  it('halves a visit at random and brings the agreement back to its full length', () => {
    const people = [[3, 2, 3, 1], [0, 1, 1, 0], [2, 2, 1, 3], [1, 0, 2, 1], [3, 3, 2, 3], [0, 1, 0, 2]]
    const orders = [[0, 1, 2, 3], [0, 2, 1, 3], [0, 3, 1, 2]]
    let dealt = 0
    const { half: middle, times } = splitHalf(people, (order) => order.splice(0, 4, ...(orders[Math.floor(dealt++ / people.length)] as number[])), orders.length)
    expect(middle).toBeCloseTo(0.7508384575005099, 12)
    expect(times).toBe(2)
    expect(lengthened(middle, times)).toBeCloseTo(0.8576901590023377, 12)
  })

  it('finds what three parts have in common', () => {
    // Three parts that say 2, 1 and 1 of the same thing, with luck of 1, 1 and 2: (2 + 1 + 1)² of 20 is common.
    const [f, a, b, c] = [1, 2, 4, 7].map((k) => Array.from({ length: 8 }, (_, i) => ([0, 1, 2].filter((bit) => (k >> bit) & (i >> bit) & 1).length % 2 ? -1 : 1))) as [number[], number[], number[], number[]]
    const parts = f.map((v, i): [number, number, number] => [2 * v + (a[i] as number), v + (b[i] as number), v + Math.SQRT2 * (c[i] as number)])
    expect(omega(parts)).toBeCloseTo(0.8, 12)
    expect(omega(parts.map(([x, y, z]) => [x, y, -z]))).toBeNull()
  })

  it('compares two visits as the textbook does', () => {
    const { level, order } = sameness([[1, 2, 0, 1], [1, 3, 3, 2], [3, 8, 1, 4], [6, 4, 3, 3], [6, 5, 5, 6], [7, 5, 6, 2], [8, 7, 7, 9], [9, 9, 9, 8]])
    expect(level.value).toBeCloseTo(0.7276887871853546, 12)
    expect(order).toBeCloseTo(0.7294865007940708, 12)
    expect([level.low, level.high].map((v) => Math.round(100 * v))).toEqual([43, 93])
    // Everybody gains the same: the order stays, the level does not.
    const gained = sameness([[1, 3], [2, 4], [3, 5], [4, 6], [6, 8]])
    expect(gained.order).toBeCloseTo(1, 12)
    expect(gained.level.value).toBeLessThan(0.75)
  })

  it('tells whether two skills are one', () => {
    const agree = (i: number, j: number): number => (i < 2 && j < 2 ? 0.5 : i >= 2 && j >= 2 ? 0.8 : 0.4)
    expect(oneness(agree, [[0, 1]], [[2, 3]], [[0, 2], [0, 3], [1, 2], [1, 3]])).toBeCloseTo(0.4 / Math.sqrt(0.5 * 0.8), 12)
    // Places that do not even agree with themselves cannot be compared with others.
    expect(oneness((i, j) => (i === 0 && j === 1 ? -0.1 : 0.4), [[0, 1]], [[2, 3]], [[0, 2]])).toBe(Number.POSITIVE_INFINITY)
  })

  it('compares groups at equal skill as Mantel and Haenszel did', () => {
    const { odds, error, square, chance } = mantelHaenszel([[20, 10, 15, 15], [25, 5, 20, 10], [10, 20, 8, 22]])
    expect(odds).toBeCloseTo(1.8780487804878048, 12)
    expect(error).toBeCloseTo(0.3280036147772548, 12)
    expect(square).toBeCloseTo(3.0958369470945364, 12)
    expect(chance).toBeCloseTo(0.078492779526381, 12)
    expect(delta(3, 0.2).value).toBeCloseTo(-2.581738878370058, 12)
    expect([delta(3, 0.2), delta(1.8, 0.2), delta(1.2, 0.1), delta(odds, error)].map((d) => d.grade)).toEqual(['C', 'B', 'A', 'A'])
  })

  it('compares how often two groups were invited', () => {
    const { ratio: found, chance } = twoShares(12, 100, 60, 300)
    expect(found.value).toBeCloseTo(0.6, 12)
    expect(found.low).toBeCloseTo(0.3369491003070162, 12)
    expect(found.high).toBeCloseTo(1.0684106284064285, 12)
    expect(chance).toBeCloseTo(0.07133494897796906, 12)
    expect(exact(12, 88, 60, 240)).toBeCloseTo(0.07338917152581165, 10)
    // Nobody at all: the light has to go on all the more.
    const none = twoShares(0, 300, 60, 300)
    expect(none.ratio.value).toBeCloseTo(0.008264462809917356, 12)
    expect(none.ratio.high).toBeCloseTo(0.13303514734998137, 12)
    expect(none.chance).toBeLessThan(1e-15)
  })

  it('measures how far apart two groups are', () => {
    const { value, low, high } = distance([1.2, 0.4, 2.2, 1.9, 0.7], [0.1, 0.9, 1.4, -0.3, 0.6, 0.2])
    expect(value).toBeCloseTo(1.163939567428576, 12)
    expect((high - low) / 2 / 1.959963984540054).toBeCloseTo(0.6544054200463365, 12)
  })

  it('adds up small differences until they cannot be luck', () => {
    // One standard error off every week, half of which is forgiven: past five after the eleventh.
    expect(runningSums(new Array<number>(20).fill(1)).alarm).toBe(10)
    expect(runningSums(new Array<number>(20).fill(-1)).alarm).toBe(10)
    expect(runningSums([1.5, -2, 1, 0.4, 3])).toEqual({ above: [1, 0, 0.5, 0.4, 2.9], below: [0, 1.5, 0, 0, 0], alarm: null })
  })

  it('knows how uneven a record may be', () => {
    expect(unevenness([0.3, -1.2, 2.6, 0.1, -0.4, 3.1])).toBeCloseTo(0.006059622149897557, 12)
  })

  it('widens a range that is read again and again', () => {
    for (const [r, n, low, high] of [[0.3, 60, -0.11598295082913386, 0.6264468994859371], [0.2, 200, -0.013523030958109339, 0.3960783464424256], [0.5, 900, 0.4173329921857743, 0.574459844426191]] as const) {
      const range = anyDay(correlated(r, n), n, 'relation')
      expect(range.value).toBe(r)
      expect(range.low).toBeCloseTo(low, 10)
      expect(range.high).toBeCloseTo(high, 10)
    }
    // Looked at after every person who comes, an ordinary range is wrong sooner or later far too often. This one is not.
    const rng = createRng('any day')
    const wrong = { once: 0, anyDay: 0 }
    for (let study = 0; study < 400; study++) {
      let total = 0
      let [once, always] = [false, false]
      for (let n = 1; n <= 1500; n++) {
        total += rng.normal()
        if (n < 100 || n % 10 > 0) continue
        const range = { value: total / n, low: total / n - 1.96 / Math.sqrt(n), high: total / n + 1.96 / Math.sqrt(n) }
        const wide = anyDay(range, n, 'difference')
        once ||= range.low > 0 || range.high < 0
        always ||= wide.low > 0 || wide.high < 0
      }
      if (once) wrong.once++
      if (always) wrong.anyDay++
    }
    expect(wrong.once / 400).toBeGreaterThan(0.2)
    expect(wrong.anyDay / 400).toBeLessThan(0.05)
  })
})

describe('one visit on its own, and a whole record', () => {
  beforeAll(() => declareObservables([{ id: 'checks.plain', name: { en: 'Plain', fr: 'Simple' }, counts: { en: 'Plain.', fr: 'Simple.' }, loads: { cause: 1 }, kind: 'ability', use: 'scored', guess: 0, start: { slope: 1.5, difficulty: [0] }, sources: [] }]))

  it('stays finite when everything succeeds or nothing does', () => {
    // Without guessing this has an answer on paper: half a success and half a miss are added.
    const seven = standingAlone('checks.plain', inUse, [{ level: 1, hits: 7, of: 10 }], 0)
    expect(seven.at).toBeCloseTo(0.5080933680312644, 4)
    expect(seven.luck).toBeCloseTo(0.20486772486772487, 4)
    const none = standingAlone('checks.plain', inUse, [{ level: 1, hits: 0, of: 10 }], 0)
    expect(none.at).toBeCloseTo(-2.0296816251489487, 4)
    expect(none.luck).toBeCloseTo(1.0243386243386243, 3)
    // Usual practice makes the place easier, so the same visit then says less.
    expect(standingAlone('checks.plain', inUse, [{ level: 1, hits: 7, of: 10 }], 0.4).at).toBeCloseTo(0.1080933680312644, 4)
  })

  it('reads a record exactly as the platform does', () => {
    // One piece of evidence for each thing, so that both learn from the same pieces.
    const study = changed(invented('mirror', 12, { route: (_, rng) => [...tour(rng), ...tour(rng, 60)] }), (v) => ({ ...v, evidence: [...heaps(v.evidence, (e) => e.observable).values()].map((own) => ({ ...(own[0] as (typeof own)[number]), hits: own.reduce((s, e) => s + e.hits, 0), of: own.reduce((s, e) => s + e.of, 0) })) }))
    for (const { person, visits } of study.people) {
      const [mine, theirs] = [walk(person, visits).belief, profileOf(visits).profile.belief]
      mine.mean.forEach((m, i) => expect(m).toBeCloseTo(theirs.mean[i] as number, 6))
      mine.cov.forEach((c, i) => expect(c).toBeCloseTo(theirs.cov[i] as number, 6))
    }
  })
})

/** People who are exactly as we assume, with a known test and a rating at work of one skill. */
let well: Study
/** Everybody's results, records and forecasts in that study, worked out once, and every question of fairness. */
let results: ReturnType<typeof resultsOf>
let records: ReturnType<typeof profiled>
let forecasts: ReturnType<typeof foretell>
let equal: ReturnType<typeof fairness>

beforeAll(() => {
  well = invented('all is well', 500, {
    // They begin over half a year, and come back to the first five places six weeks later.
    route: (_, rng) => {
      const start = rng.int(0, 200)
      return [...tour(rng, start), ...PLACES.slice(0, 5).map((place, i) => ({ place, day: start + 70 + 2 * i }))]
    },
    background: (who) => ({ gaming: HOURS[who % 2] as string }),
    conditions: (who, rng) => ({ lang: who % 4 < 2 ? 'en' : 'fr', grasp: rng.chance(0.92) ? 'shown' : 'missed' }),
    outside: ({ skill }, _, rng) => ({ [REASONING]: 0.6 * skill.cause + 0.8 * rng.normal(), precision: 0.65 * skill.precision + 0.76 * rng.normal(), [atWorkOf('precision')]: 0.55 * skill.precision + 0.84 * rng.normal(), invited: rng.chance(0.3) ? 1 : 0 }),
  })
  results = resultsOf(well)
  records = profiled(well)
  forecasts = records.flatMap((r) => r.foretold)
  equal = fairness(results)
}, 90_000)

describe('people who are as we expect them', () => {
  it('finds nothing wrong within a visit, between visits and between places', () => {
    const one = within(results)
    expect(one).toHaveLength(25)
    expect(new Set(verdicts(one))).toEqual(new Set(['fine']))
    // Two ways to the same number, which know nothing of each other. The second needs three episodes.
    const both = one.flatMap((c) => {
      const { halves, omega: other } = told(c)
      return other === null ? [] : [halves.value - other]
    })
    expect(both).toHaveLength(20)
    for (const apart of both) expect(Math.abs(apart)).toBeLessThan(0.05)

    const again = retest(results).filter((c) => c.numbers)
    expect(again).toHaveLength(10)
    expect(verdicts(again)).not.toContain('act')
    for (const c of again) expect(Math.abs(told(c).left.value)).toBeLessThan(0.2)

    expect(new Set(verdicts(pairs(results)))).toEqual(new Set(['fine']))
    const two = twoSkills(results)
    expect(two).toHaveLength(10)
    expect(verdicts(two)).not.toContain('act')
    expect(two.filter((c) => c.verdict === 'fine').length).toBeGreaterThanOrEqual(7)
  }, 90_000)

  it('sees skills, and says that one place alone never speaks for one', () => {
    const all = boxes(results)
    const { beyond, again, together, skill, rest, ahead } = told(all)
    expect(all.verdict).toBe('look')
    expect(all.says.en).toContain('One place alone therefore never speaks for a skill.')
    expect(beyond.low).toBeGreaterThan(0.15)
    expect(again?.value).toBeGreaterThan(skill.value)
    expect(skill.value).toBeGreaterThan(rest.value)
    // By our own assumptions the place and the day speak louder than the skill, and nobody may hide it.
    expect(together.value).toBeGreaterThan(skill.value)
    expect(ahead.high).toBeLessThan(0)
  })

  it('foretells no more and no less than it can', () => {
    const { early, late } = { early: ranges(forecasts), late: gates(forecasts).lasting }
    expect(early.verdict).toBe('fine')
    expect(told(early).inside.value).toBeCloseTo(0.8, 1)
    expect(told(early).middle.value).toBeCloseTo(0.5, 1)
    for (const t of told(early).tenths) expect(Math.abs(t.value - 0.1)).toBeLessThan(0.02)
    const slope = told(steps(forecasts)).slope
    expect(slope.low < 1 && slope.high > 1).toBe(true)
    expect(use(forecasts).verdict).toBe('fine')
    expect(late.numbers).not.toBeNull()
    // Surprises that hang together with nothing are as large as luck.
    expect(mean(forecasts.map((r) => r.surprise))).toBeCloseTo(0, 1)
    expect(mean(forecasts.map((r) => r.surprise ** 2))).toBeCloseTo(1, 1)
    expect(patterns(forecasts).verdict).toBe('fine')
  })

  it('raises no false alarm about any group, any place or any week', () => {
    expect(equal).toHaveLength(50)
    expect(verdicts(equal)).not.toContain('act')
    expect(verdicts(distances(results))).not.toContain('act')
    expect(verdicts(invitations(well))).not.toContain('act')
    expect(new Set(verdicts(drift(forecasts)))).toEqual(new Set(['fine']))
  }, 90_000)

  it('finds the gain from practice that was put in', () => {
    const [all, ...places] = practice(results)
    const { gain, assumed } = told(all)
    expect(all?.verdict).not.toBe('act')
    expect(assumed).toBe(0.4)
    expect(gain.low < 0.4 && gain.high > 0.4).toBe(true)
    // Too few have been to any single place to say it there.
    expect(new Set(verdicts(places))).toEqual(new Set(['not-enough-data']))
  })

  it('finds every skill that was put in, and people who know what is asked', () => {
    const found = recovered(well, results)
    expect(found).toHaveLength(25)
    expect(verdicts(found)).not.toContain('act')
    for (const c of found) expect(told(c).follows.value).toBeGreaterThan(0.65)
    const clear = grasped(well)
    expect(clear).toHaveLength(26)
    expect(new Set(verdicts(clear))).toEqual(new Set(['fine']))
  })

  it('agrees with a known test and with others who see the work', () => {
    const [test, ...rest] = known(records)
    expect(rest).toHaveLength(0)
    expect(test).toMatchObject({ skill: 'precision', verdict: 'fine' })
    expect(told(test).test.value).toBeGreaterThan(told(test).reasoning.value)
    const [work] = atWork(records)
    expect(work).toMatchObject({ skill: 'precision', verdict: 'fine' })
    expect(told(work).beyond.low).toBeGreaterThan(0)
  })
})

describe('faults put in on purpose', () => {
  it('finds a place that is harder for one group, and leaves a true difference alone', () => {
    // People who play a lot are more at ease and better at one skill. That is no fault of any place. The pass being harder for the others is.
    const study = invented('unfair', 500, {
      background: (who) => ({ gaming: HOURS[who % 2] as string }),
      person: (p, b) => (b.gaming === 'over-7' ? { ...p, ease: p.ease + 1, skill: { ...p.skill, support: p.skill.support + 0.5 } } : p),
      harder: (m) => (m.observable === 'planned.watch.0' && m.background.gaming === 'under-1' ? 0.87 : 0),
    })
    const found = fairness(resultsOf(study))
    const [guilty, ...others] = found.filter((c) => c.verdict === 'act')
    expect(others).toHaveLength(0)
    expect(guilty).toMatchObject({ observable: 'planned.watch.0', people: 500 })
    expect(told(guilty).chance).toBeLessThan(0.05)
    expect(guilty?.says.en).toMatch(/video games/)
    // The skill they are truly better at shows at three places, and is told as their skill.
    const support = found.filter((c) => ['planned.heliograph.1', 'planned.mast.1', 'planned.tales.0'].includes(c.observable))
    expect(support).toHaveLength(3)
    for (const c of support) expect(told(c).shift.low < 0 && told(c).shift.high > 0).toBe(true)
  }, 90_000)

  it('notices the week in which solutions got around', () => {
    const study = invented('leak', 640, { route: (who) => PLACES.slice(0, 4).map((place, i) => ({ place, day: Math.floor(who / 32) * 7 + i })), harder: (m) => (m.station === 'watch' && m.day >= 84 ? -0.7 : 0) })
    const found = drift(foretell(study))
    const leaking = found.filter((c) => c.verdict === 'act')
    expect(new Set(leaking.map((c) => c.station))).toEqual(new Set(['watch']))
    for (const c of leaking) {
      expect(Math.abs((told(c).since ?? 0) - 84)).toBeLessThanOrEqual(14)
      expect(told(c).size).toBeGreaterThan(0.2)
      expect(c.says.en).toContain('go better than expected')
      expect(c.says.en).toContain('March 2020')
    }
  }, 90_000)

  it('notices when coming back helps more than we take off', () => {
    const six = PLACES.slice(0, 6)
    const study = invented('practice', 300, { route: () => [...six.map((place, i) => ({ place, day: i })), ...six.map((place, i) => ({ place, day: 60 + i }))], harder: (m) => (m.visit >= 6 ? -0.4 : 0) })
    const [all] = practice(resultsOf(study))
    expect(all?.verdict).toBe('act')
    expect(told(all).gain.low).toBeGreaterThan(0.5)
    expect(all?.says.en).toContain('helps more than we thought')
  })

  it('is not taken in when only people with an unlucky first day come back', () => {
    const six = PLACES.slice(0, 6)
    const all = invented('unlucky', 520, { route: () => [...six.map((place, i) => ({ place, day: i })), ...six.map((place, i) => ({ place, day: 60 + i }))] })
    const unlucky = new Set(resultsOf(all).filter((r) => r.first && r.at < 0).map((r) => `${r.person}:${r.station}`))
    const rows = resultsOf({ ...all, people: all.people.map((p) => ({ ...p, visits: p.visits.filter((v) => v.index < 6 || unlucky.has(`${p.person}:${v.station}`)) })) })
    const first = new Map(rows.filter((r) => r.first).map((r) => [`${r.person}:${r.observable}`, r.at]))
    const plain = mean(rows.filter((r) => !r.first).map((r) => 0.4 + (r.at - (first.get(`${r.person}:${r.observable}`) ?? 0)) / r.familiar))
    // Simply holding the second visit against the first would call luck a gain.
    expect(plain).toBeGreaterThan(1)
    const [found] = practice(rows)
    expect(found?.verdict).not.toBe('act')
    expect(Math.abs(told(found).gain.value - 0.4)).toBeLessThan(0.25)
  }, 90_000)

  it('finds in one study a place of pure luck, one that nobody remembers, one that nobody understands and one that sees something else', () => {
    const rng = createRng('broken')
    // Somebody else sits down for the second visit to the pass.
    const seats = well.people.map((p) => p.visits.find((v) => v.station === 'watch' && v.index >= PLACES.length))
    const broken = changed(well, (v, who) => {
      if (v.station === 'caravan') return { ...v, evidence: v.evidence.map((e) => ({ ...e, hits: Array.from({ length: e.of }, () => rng.chance(0.5)).filter(Boolean).length })) }
      if (v.station === 'watch' && v.index >= PLACES.length) return { ...v, evidence: (seats[(who + 1) % seats.length] ?? v).evidence }
      if (v.station === 'mast' && v.conditions.lang === 'fr') return { ...v, conditions: { ...v.conditions, grasp: who % 3 ? 'missed' : 'shown' } }
      return v
    })
    const rows = resultsOf(broken)
    const acts = <C extends Check<unknown> & { station: StationId }>(checks: readonly C[]): string[] => [...new Set(checks.filter((c) => c.verdict === 'act').map((c) => c.station))]
    expect(acts(within(rows))).toEqual(['caravan'])
    expect(acts(retest(rows)).sort()).toEqual(['caravan', 'watch'])
    expect(grasped(broken).filter((c) => c.verdict === 'act').map((c) => [c.station, c.lang])).toEqual([['mast', 'fr']])
    // Rules that note another person's skill find nothing of what was put in.
    const strangers: Study = { ...well, people: well.people.map((p, who) => ({ ...p, truth: (well.people[(who + 1) % well.people.length] as (typeof well.people)[number]).truth ?? {} })) }
    expect(new Set(verdicts(recovered(strangers, results)))).toEqual(new Set(['act']))
  }, 90_000)

  it('notices places that only see themselves', () => {
    const nothing = (p: Person): Person => ({ ...p, skill: Object.fromEntries(Object.keys(p.skill).map((f) => [f, 0])) as Person['skill'], knack: Object.fromEntries(Object.entries(p.knack).map(([s, v]) => [s, 1.45 * v])) as Person['knack'] })
    const study = invented('themselves', 400, { person: nothing })
    const rows = resultsOf(study)
    expect(boxes(rows).verdict).toBe('act')
    expect(verdicts(pairs(rows))).not.toContain('fine')
    expect(pairs(rows).filter((c) => c.verdict === 'act').length).toBeGreaterThanOrEqual(5)
    const told = foretell(study)
    expect(steps(told).verdict).toBe('act')
    expect(use(told).verdict).toBe('act')
    expect(gates(told).mayWrite).toBeNull()
  }, 90_000)

  it('notices one skill under two names, and reasoning under another', () => {
    const study = invented('disguise', 420, {
      background: (who) => ({ gaming: HOURS[who % 2] as string }),
      person: (p, _, rng) => ({ ...p, skill: { ...p.skill, precision: p.skill.sharing, support: 0.95 * p.skill.cause + 0.31 * rng.normal() } }),
      outside: ({ skill }, _, rng) => {
        const reasoning = 0.8 * skill.cause + 0.6 * rng.normal()
        return { [REASONING]: reasoning, support: rng.normal(), [atWorkOf('support')]: 0.5 * reasoning + 0.87 * rng.normal() }
      },
    })
    const same = twoSkills(resultsOf(study)).find((c) => [c.a, c.b].sort().join() === 'precision,sharing')
    expect(same?.verdict).not.toBe('fine')
    expect(told(same).together?.value).toBeGreaterThan(0.8)
    const people = profiled(study)
    expect(known(people)).toMatchObject([{ skill: 'support', verdict: 'act' }])
    // It goes with the work, but only because reasoning does.
    const [work] = atWork(people)
    expect(work?.verdict).not.toBe('fine')
    expect(told(work).work.value).toBeGreaterThan(0.2)
    expect(work?.says.en).toContain('A short test of reasoning may tell as much.')
  }, 90_000)

  it('notices ranges that are too narrow, and places that are harder than we think', () => {
    const wide = foretell(invented('wide', 110, { person: (p) => ({ ...p, knack: Object.fromEntries(Object.entries(p.knack).map(([s, v]) => [s, 2 * v])) as Person['knack'] }) }))
    expect(ranges(wide).verdict).toBe('act')
    expect(told(ranges(wide)).inside.high).toBeLessThan(0.75)
    const harder = ranges(foretell(invented('harder', 110, { harder: () => 0.8 })))
    expect(harder.verdict).toBe('look')
    expect(told(harder).middle.high).toBeLessThan(0.45)
  }, 90_000)

  it('stops at a build that counts all or nothing, and never blames the person', () => {
    const broken = foretell(changed(some(well, 120), (v) => (v.index % 2 ? v : { ...v, evidence: v.evidence.map((e) => ({ ...e, hits: v.index % 4 ? e.of : 0 })) })))
    expect(patterns(broken).verdict).toBe('act')
    const own = [...heaps(broken, (r) => r.person).values()].map((rows) => pattern(rows))
    const held = own.filter((c) => c.verdict === 'look')
    expect(held.length).toBeGreaterThan(80)
    expect(new Set(held.map((c) => c.says.en))).toEqual(new Set(['These results do not hang together the way results usually do. We hold the estimate, look for a technical fault and offer a free visit.']))
  }, 90_000)

  it('lights up when one group is invited less often, or not at all', () => {
    const fewer = (keep: number): Study => ({ ...well, people: well.people.map((p, who) => ({ ...p, outside: { ...p.outside, invited: who % 2 ? (who % 20 < 20 * keep ? 1 : 0) : who % 10 < 4 ? 1 : 0 } })) })
    const gaming = (study: Study): ReturnType<typeof invitations> => invitations(study).filter((c) => c.grouped.id === 'gaming')
    for (const keep of [0.2, 0]) {
      const found = gaming(fewer(keep))
      expect(found).toHaveLength(13)
      expect(new Set(verdicts(found))).toEqual(new Set(['act']))
      expect(told(found[0]).ratio.value).toBeLessThan(0.55)
      expect(found[0]?.says.en).toContain('less than four fifths')
    }
    // Nobody was invited at all: there is nothing to compare, and nothing is claimed.
    expect(invitations({ ...well, people: well.people.map((p) => ({ ...p, outside: { invited: 0 } })) })).toEqual([])
  })

  it('lights up when the results of two groups lie far apart', () => {
    const study = invented('apart', 420, { route: () => [{ place: PLACES[2] as InventedPlace, day: 0 }], background: (who) => ({ age: who % 2 ? 'under-30' : '45-and-over' }), person: (p, b) => (b.age === 'under-30' ? p : { ...p, skill: { ...p.skill, vigilance: p.skill.vigilance - 1.3 } }) })
    const found = distances(resultsOf(study)).find((c) => c.observable === 'planned.watch.0')
    expect(found).toMatchObject({ verdict: 'act', group: { id: '45-and-over' }, against: { id: 'under-30' } })
    expect(told(found).apart.high).toBeLessThan(-0.35)
  })
})

describe('learning how hard a place is', () => {
  it('changes nothing when the numbers in use are right', () => {
    const out = trial(halfOf(well, 'learning'), halfOf(well, 'answering'))
    expect(out.verdict).toBe('fine')
    expect(out.people).toBe(500)
    expect(told(out).gain.low).toBeLessThanOrEqual(0)
    // Sixteen things in a hundred may lie outside of their range by luck, or because it was read off a straight line.
    const inside = told(out).learned.flatMap((l) => l.difficulty.map((d, i) => d.low <= (l.was.difficulty[i] as number) && d.high >= (l.was.difficulty[i] as number)))
    expect(inside.filter(Boolean).length / inside.length).toBeGreaterThan(0.84)
  }, 90_000)

  it('finds places that are harder or easier than we guessed, and offers new numbers to a person', () => {
    const off: Partial<Record<StationId, number>> = { watch: 0.8, cistern: -0.7, treaty: 0.6, mast: -0.5 }
    const study = (seed: string): Study => invented(seed, 184, { background: (who) => ({ gaming: HOURS[who % 2] as string }), harder: (m) => off[m.station] ?? 0 })
    const out = trial(study('wrong, first half'), study('wrong, other half'))
    expect(out.verdict).toBe('act')
    const { gain, learned, moved } = told(out)
    expect(gain.low).toBeGreaterThan(0)
    expect(moved?.by).toBeLessThan(0.1)
    for (const l of learned) {
      const [by, put] = [mean(l.now.difficulty.map((d, i) => d - (l.was.difficulty[i] as number))), off[l.station]]
      expect(Math.abs(by - (put ?? 0)), l.now.observable).toBeLessThan(0.45)
      if (put) expect(by / put, l.now.observable).toBeGreaterThan(0.6)
      expect(l.now.source).toBe('simulated')
      // Below three hundred people the slope stays where it was.
      expect(l.slope).toBeNull()
      expect(l.now.slope).toBe(calibrationOf(l.now.observable).slope)
    }
  }, 90_000)

  it('keeps the old numbers when the new ones would move one group against another', () => {
    // Two age groups who hardly ever go to the same places. Where the younger go, everything is easier than we think.
    const [mine, theirs, both] = [PLACES.slice(0, 6), PLACES.slice(7), PLACES[6] as InventedPlace]
    const study = (seed: string): Study =>
      invented(seed, 364, {
        background: (who) => ({ age: who % 2 ? 'under-30' : '45-and-over' }),
        route: (who, rng) => rng.shuffle([...(who % 2 ? mine : theirs), both]).map((place, i) => ({ place, day: 2 * i })),
        harder: (m) => (m.background.age === 'under-30' && m.station !== both.station ? -0.8 : 0),
      })
    const out = trial(study('moves, first half'), study('moves, other half'))
    expect(told(out).gain.low).toBeGreaterThan(0)
    expect(told(out).moved?.by).toBeGreaterThan(0.1)
    expect(out.verdict).toBe('look')
    expect(out.says.en).toContain('The numbers stay as they are until somebody has found out why.')
    expect(out.says.fr).toMatch(/l’écart entre les .* et les /)
  }, 90_000)
})

describe('too few people', () => {
  it('says nothing that could be quoted, whatever is asked', () => {
    const few = some(well, 24)
    const rows = resultsOf(few)
    const ahead = foretell(few)
    const people = profiled(few)
    const checks: Array<[string, ReadonlyArray<Check<unknown>>, needs: number, of: string]> = [
      ['within', within(rows), 100, 'people'],
      ['retest', retest(rows), 159, 'returns'],
      ['boxes', [boxes(rows)], 300, 'people'],
      ['pairs', pairs(rows), 300, 'people'],
      ['two skills', twoSkills(rows), 300, 'people'],
      ['ranges', [ranges(ahead), gates(ahead).ranges], 1000, 'visits'],
      ['steps', [steps(ahead), gates(ahead).steps, gates(ahead).lasting], 2100, 'visits'],
      ['use', [use(ahead), gates(ahead).use], 1232, 'visits'],
      ['drift', drift(ahead), 120, 'people'],
      ['patterns', [patterns(ahead)], 100, 'people'],
      ['one record', [pattern(ahead.slice(0, 7))], 8, 'results'],
      ['fairness', fairness(rows), 200, 'group'],
      ['distances', distances(rows), 200, 'group'],
      ['invitations', invitations({ ...few, people: few.people.map((p, who) => ({ ...p, outside: { invited: who % 2 } })) }), 200, 'group'],
      ['practice', practice(rows), 1500, 'visits'],
      ['trial', [trial(few, few)], 2100, 'visits'],
      ['known test', known(people), 250, 'people'],
      ['work', atWork(people), 200, 'people'],
      ['put in', recovered(few, rows), 500, 'people'],
      ['grasped', grasped(few), 30, 'people'],
    ]
    for (const [name, list, needs, of] of checks) {
      expect(list.length, name).toBeGreaterThan(0)
      for (const c of list) {
        expect(c.verdict, name).toBe('not-enough-data')
        expect(c.numbers, name).toBeNull()
        expect(c.counted, name).toMatchObject({ needs, of })
        expect(c.says.en, name).toMatch(/^Not enough data yet: /)
        expect(c.says.fr, name).toMatch(/^Pas encore assez de données : /)
      }
    }
    expect(gates(ahead).mayWrite).toBeNull()
  }, 90_000)

  it('does not even count fewer than ten people aloud', () => {
    expect(waiting(3, 200, 'group').says).toEqual({ en: 'Not enough data yet: it takes 200 people in each group, and the smallest has fewer than 10.', fr: 'Pas encore assez de données : il faut 200 personnes dans chaque groupe, et le plus petit en compte moins de 10.' })
    expect(waiting(140, 1500, 'visits').says.en).toBe('Not enough data yet: 140 first visits so far, and it takes 1,500.')
  })
})

/** Every question with its seal, as they were on the last day before the first player. A question may only be added, never changed or taken away. */
const SEALED: Record<string, string> = {
  'put-in': '4bd565c11fc91df7',
  clear: '3f6002b7903626cd',
  'one-visit': 'd1ef821a1b29cafd',
  'a-month-later': 'a4766cb948784212',
  'by-heart': '6763b470e5ac3e8a',
  'plain-luck': '40193f5c6429b2e2',
  'two-places': '4c67db0ce9661a9d',
  'skills-seen': 'e89d03151a0051cd',
  'two-skills': '7f2fbe7746d30043',
  ranges: '873d6f34f1ad510b',
  'full-steps': 'dd69d65fb4e9f402',
  'other-places': 'cf464d1d00814a29',
  'a-quarter-later': '36d811e66f23d356',
  'alike-language': 'c62db3cdf8bc9435',
  'alike-controls': '67182ea8eca5a948',
  'alike-play': '58b4394e088ad1a6',
  'alike-age': 'dc8fd1d78c4f6707',
  'alike-sex': '7c0a78f4dcb14590',
  'known-test': '13db61b80a34b28e',
  'right-name': 'aebadd481bc19ff7',
  'at-work': '3841f3b3bbc90123',
  'beyond-reasoning': 'ba015a77526c9d63',
  'as-hard-as-before': '945c5e4915c69bbe',
  'invited-alike': 'd58a020f2cb4f252',
}

describe('the questions decided before the first player', () => {
  const plainly = (text: string): number[] => [...text.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => Number(m[0].replace(',', '.')))

  it('are sealed, and nobody has bent one since', () => {
    for (const { seal, ...question } of raw.questions) {
      expect(createHash('sha256').update(JSON.stringify(question)).digest('hex'), question.id).toBe(seal)
      expect(seal.slice(0, 16), `${question.id} was changed after the day it was decided`).toBe(SEALED[question.id])
      expect(question.on <= '2026-12-31', question.id).toBe(true)
    }
    expect(raw.questions.map((q) => q.id)).toEqual(expect.arrayContaining(Object.keys(SEALED)))
  })

  it('say the same in words and in numbers', () => {
    for (const q of REGISTRY.questions) {
      const shown = (v: number): number => (q.kind === 'share' || q.kind === 'certainty' ? Math.round(1000 * v) / 10 : v)
      for (const language of ['en', 'fr'] as const) {
        expect(plainly(q.expect[language]), `${q.id}: ${q.expect[language]}`).toContain(shown(q.expected))
        for (const bar of [q.bar.from, q.bar.to]) if (bar !== undefined) expect(plainly(q.refuted[language]), `${q.id}: ${q.refuted[language]}`).toContain(shown(bar))
      }
      const [from, to] = [q.bar.from ?? Number.NEGATIVE_INFINITY, q.bar.to ?? Number.POSITIVE_INFINITY]
      expect(q.expected > from && q.expected < to, `${q.id}: what we expect lies within the bar`).toBe(true)
      expect((q.surely.from ?? from) <= from && (q.surely.to ?? to) >= to, `${q.id}: the range may reach a little further than the number`).toBe(true)
    }
  })

  it('open every rung, and ask for no fewer people than the check itself', () => {
    expect(REGISTRY.rungs.map((r) => r.id)).toEqual([...RUNGS])
    for (const rung of RUNGS.slice(1)) {
      expect(REGISTRY.questions.some((q) => q.rung === rung), rung).toBe(true)
      expect(REGISTRY.rungs.find((r) => r.id === rung)?.confirm.length, `${rung} takes a named person too`).toBeGreaterThan(0)
    }
    expect(new Set(REGISTRY.questions.map((q) => q.id)).size).toBe(REGISTRY.questions.length)
    const few = asked(some(well, 24))
    for (const q of REGISTRY.questions) {
      const read: (people: typeof few, by: string | undefined) => ReturnType<(typeof READINGS)[keyof typeof READINGS]> = READINGS[q.check]
      if (q.check === 'alike') expect([...Object.keys(BACKGROUND), 'lang', 'device'], q.id).toContain(q.by)
      for (const { check } of read(few, q.by)) if (check.counted.of === q.of) expect(q.takes, q.id).toBeGreaterThanOrEqual(check.counted.needs)
    }
  })

  it('split people into the same two halves on every machine and every day', () => {
    const people = Array.from({ length: 5000 }, (_, i) => `p-${(i * 7919).toString(36)}`)
    const share = people.filter((p) => half(p) === 'learning').length / people.length
    expect(share).toBeGreaterThan(0.48)
    expect(share).toBeLessThan(0.52)
    expect(['p-one', 'p-two', 'p-three', 'p-four', 'p-five', 'p-six'].map((p) => half(p))).toEqual(['answering', 'answering', 'answering', 'learning', 'answering', 'learning'])
    const [learning, answering] = [halfOf(well, 'learning'), halfOf(well, 'answering')]
    expect(learning.people.length + answering.people.length).toBe(well.people.length)
    expect(learning.people.some((p) => answering.people.includes(p))).toBe(false)
  })

  it('are only settled when the whole range says so and the first finding comes again', () => {
    const question = { bar: { from: 0.2 }, surely: { from: 0 }, nothing: 0 }
    const range = (value: number, low: number, high: number): Parameters<typeof judge>[2] => ({ value, low, high })
    expect(judge(question, range(0.35, 0.2, 0.5), range(0.32, 0.18, 0.45))).toBe('supported')
    // Above the bar, but the range still reaches below nothing.
    expect(judge(question, range(0.35, 0.2, 0.5), range(0.25, -0.05, 0.5))).toBe('undecided')
    // Below the bar, though not surely.
    expect(judge(question, range(0.35, 0.2, 0.5), range(0.15, 0.05, 0.25))).toBe('undecided')
    expect(judge(question, range(0.35, 0.2, 0.5), range(0.05, -0.1, 0.19))).toBe('not-supported')
    // Less than half of what one half had shown comes again in the other: that was mostly luck.
    expect(judge(question, range(0.6, 0.5, 0.7), range(0.25, 0.1, 0.4))).toBe('undecided')
    expect(judge(question, null, range(0.25, 0.1, 0.4))).toBe('supported')
    // A question with two sides is lost on either of them.
    const both = { bar: { from: 0.44, to: 0.56 }, surely: { from: 0.39, to: 0.61 } }
    expect([range(0.5, 0.45, 0.55), range(0.5, 0.35, 0.65), range(0.36, 0.3, 0.42), range(0.64, 0.58, 0.7)].map((r) => judge(both, null, r))).toEqual(['supported', 'undecided', 'not-supported', 'not-supported'])
  })

  it('come out as expected when all is well, and stay open where too few have come', () => {
    const { answers, places } = evaluate(well)
    expect(answers.map((a) => a.question.id)).toEqual(REGISTRY.questions.map((q) => q.id))
    const by = new Map(answers.map((a) => [a.question.id, a]))
    for (const id of ['clear', 'one-visit', 'plain-luck', 'ranges', 'other-places', 'a-quarter-later']) expect(by.get(id)?.status, id).toBe('supported')
    expect(answers.map((a) => a.status)).not.toContain('not-supported')
    for (const { question, cases } of answers) {
      for (const c of cases) {
        if (c.answering) expect(c.answering.people, question.id).toBeGreaterThan(0)
        if (c.status !== 'not-enough-data') continue
        expect([c.learning, c.answering].filter((f) => f && f.people < 10), question.id).toEqual([])
        expect(c.answering, question.id).toBeNull()
        expect(c.says.en, question.id).toMatch(/^Not enough data yet: /)
      }
    }
    // Five hundred invented people are not enough for the first rung, which is why nothing opens.
    expect(places).toHaveLength(13)
    for (const p of places) expect(p).toMatchObject({ rung: 'E0', next: 'E1', missing: ['put-in'], open: false })
  }, 90_000)

  it('say it plainly when we were wrong', () => {
    const study = changed(
      invented('wrong', 210, { conditions: (_, rng) => ({ grasp: rng.chance(0.92) ? 'shown' : 'missed' }), person: (p) => ({ ...p, knack: Object.fromEntries(Object.entries(p.knack).map(([s, v]) => [s, 2 * v])) as Person['knack'] }) }),
      (v, who) => (v.station === 'mast' ? { ...v, conditions: { ...v.conditions, grasp: who % 5 < 3 ? 'missed' : 'shown' } } : v),
    )
    const answers = new Map(evaluate(study).answers.map((a) => [a.question.id, a]))
    expect(answers.get('ranges')?.status).toBe('not-supported')
    expect(answers.get('ranges')?.cases[0]?.says.en).toMatch(/^We were wrong\. \d+ people showed \d+%, and only something from \d+% to \d+% would still fit\.$/)
    // Wrong at one place is wrong, and the others keep their own answers.
    const clear = answers.get('clear')
    expect(clear?.status).toBe('not-supported')
    expect(clear?.cases.filter((c) => c.status === 'not-supported').map((c) => c.about.places[0]?.station)).toEqual(['mast'])
    expect(clear?.cases.filter((c) => c.status === 'supported').length).toBeGreaterThanOrEqual(10)
  }, 90_000)

  it('let invented people open the first rung and never the second', () => {
    const cistern = PLACES[0] as (typeof PLACES)[number]
    const study = (edition: number): Study => invented('one place', 2140, { route: () => [{ place: { ...cistern, edition }, day: 0 }], conditions: (_, rng) => ({ grasp: rng.chance(0.95) ? 'shown' : 'missed' }) })
    const [drawn, tried] = [study(1), study(2)]
    expect(evaluate(drawn).places).toMatchObject([{ station: 'cistern', edition: 1, rung: 'E0', next: 'E1', missing: [], open: true }])
    // The same record without a known skill cannot show that the rules find one.
    expect(evaluate({ ...drawn, people: drawn.people.map(({ truth: _, ...p }) => p) }).places).toMatchObject([{ missing: ['put-in'], open: false }])
    // An edition that has shown it goes on to real people. Only they can show whether they understand.
    expect(evaluate(tried).places).toMatchObject([{ rung: 'E1', next: 'E2', missing: [], open: false }])
    expect(evaluate({ ...tried, source: 'playtest' }).places).toMatchObject([{ rung: 'E1', next: 'E2', missing: [], open: true }])
  }, 90_000)
})

describe('the sentences', () => {
  /** Words that promise what a game cannot know, or that turn a number into a verdict on somebody. */
  const NEVER = {
    en: /\b(emotion\w*|stress\w*|anxi\w+|frustrat\w+|mood|calm|composure|honest\w*|integrity|personality|potential|talent\w*|culture fit|fit score|match|rank\w*|top candidate|intelligen\w*|IQ|resilien\w*|agile|weak\w*|poor\w*|bad\w*|fail\w*|cheat\w*|suspicious|scientifically validated|unbiased|predicts?|excellent|brilliant|validity|psychometric\w*|reliab\w+|precis\w+)\b/i,
    fr: /(émotion|stress|anxi[eé]|frustr|humeur|sang-froid|honnêt|intégrité|personnalité|potentiel|talent|classement|meilleur candidat|intelligen|\bQI\b|résilien|agile|faible|mauvais|échec|échou|trich|suspect|scientifiquement|prédi[rtc]|excellent|brillant|validité|psychométri|fiab|précis)/i,
  }
  const written: Array<{ where: string; text: Text }> = []

  beforeAll(() => {
    const folder = resolve(__dirname, '../src/science/checks')
    for (const file of [...readdirSync(folder).map((name) => resolve(folder, name)), resolve(__dirname, '../src/science/registry.ts')]) {
      for (const m of readFileSync(file, 'utf8').matchAll(/en: '((?:[^'\\]|\\.)*)',\s*fr: '((?:[^'\\]|\\.)*)'/g)) written.push({ where: file, text: { en: m[1] as string, fr: m[2] as string } })
    }
    for (const r of REGISTRY.rungs) written.push(...[r.name, r.may, ...r.confirm].map((text) => ({ where: r.id, text })))
    for (const q of REGISTRY.questions) written.push(...[q.asks, q.how, q.expect, q.refuted].map((text) => ({ where: q.id, text })))
  })

  it('exist in both languages, plainly and with the right marks', () => {
    expect(written.length).toBeGreaterThan(200)
    for (const { where, text } of written) {
      for (const s of [text.en, text.fr]) {
        expect(s.trim(), where).not.toBe('')
        expect(s, where).not.toMatch(/['"!—–]/)
      }
      expect(text.fr, `${where}: a space before ; ? : %`).not.toMatch(/[\p{L}\d)}][;?:%]/u)
      expect(text.fr, `${where}: spaces inside « »`).not.toMatch(/«\S|\S»/)
      expect([...text.fr.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().filter((k) => k !== 'group'), where).toEqual([...text.en.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().filter((k) => k !== 'group' && k !== 'Group'))
    }
  })

  it('never use a word that promises too much', () => {
    for (const { where, text } of written) {
      expect(text.en, where).not.toMatch(NEVER.en)
      expect(text.fr, where).not.toMatch(NEVER.fr)
    }
  })

  it('take the name of any group without a slip in French', () => {
    const rows = Object.entries(BACKGROUND).flatMap(([id, q]) => Object.keys(q.answers).map((a) => ({ conditions: { frameTime: 1 / 60, device: 'keyboard' as const, lang: 'en' as const, away: 0 }, background: { [id]: a } })))
    const everybody = [...rows, ...(['gamepad', 'touch'] as const).map((device) => ({ conditions: { frameTime: 1 / 20, device, lang: 'fr' as const, away: 0 }, background: {} }))]
    const names = groupings(everybody).flatMap((g) => [...new Set(everybody.map((r) => g.of(r)).filter((x) => x !== null))].map((x) => g.called(x)))
    expect(names.length).toBeGreaterThanOrEqual(15)
    const taking = written.filter(({ text }) => /\{(group|others|against)\}/.test(text.fr))
    expect(taking.length).toBeGreaterThan(12)
    for (const name of names) for (const { text } of taking) expect(trBoth(text, { group: name, others: name, against: name }).fr).not.toMatch(/\b(à|de) les? /i)
  })

  it('leave no blank open, and come with plain numbers that can be stored anywhere', () => {
    const all: Array<Check<unknown>> = [...within(results), ...retest(results), ...pairs(results), ...twoSkills(results), boxes(results), ranges(forecasts), steps(forecasts), use(forecasts), gates(forecasts).lasting, patterns(forecasts), ...drift(forecasts), ...practice(results), ...recovered(well, results), ...grasped(well), ...equal, ...invitations(well), ...distances(results), ...known(records), ...atWork(records)]
    const mayWrite = gates(forecasts).mayWrite
    expect(mayWrite?.en).toMatch(/^In tests with \d+ people, /)
    for (const s of [...all.map((c) => c.says), ...(mayWrite ? [mayWrite] : [])].flatMap((t) => [t.en, t.fr])) expect(s).not.toMatch(/[{}]|undefined|NaN|Infinity|\[object/)
    for (const c of all) expect(JSON.parse(JSON.stringify(c)), c.says.en).toEqual(c)
  }, 90_000)
})
