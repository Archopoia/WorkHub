import { createRng } from '@/core/rng'
import type { StationId } from '../evidence'
import { learn, makeBelief, project, renew, type Belief, type Direction } from '../gaussian'
import { ASSUMPTIONS, LAYOUT, newProfile } from '../measure'
import type { Study, StudyVisit } from '../study'
import { inUse, likelihood, mixture, successAt, type Batch, type Numbers } from './mirror'
import { quantile } from './numbers'
import { batches, countedVisits, scored } from './results'

/**
 * The model commits itself before every result. This goes through each person's record in the order
 * in which it was lived, says what it expects, looks, and learns. A model that is right about what it
 * does not know will be surprised exactly as often as it says.
 */
export interface Foretold {
  person: string
  station: StationId
  edition: number
  observable: string
  /** Place of the visit in the person's record: 0 is the first, about which nothing could be known. */
  visit: number
  day: number
  /** The person had never been to this place. */
  fresh: boolean
  /** The first thing of its visit. Later ones are easier to foretell, because the day is known by then. */
  leading: boolean
  /** Share of successes expected of this person before the visit, its spread, and what came. */
  expected: number
  spread: number
  seen: number
  /** What was to be expected of somebody nobody knows anything about, and its spread. */
  usual: number
  usualSpread: number
  /** How many of the results held possible lie below the one that came, 0 to 1. */
  fell: number
  /** The same given everything before it, this visit included, on the scale of a standard normal. One does not depend on the other. */
  surprise: number
  /** Where the person was believed to stand before the visit, what they then did, and the usual practice in it: all that learning from play needs. */
  before: { mean: number; variance: number }
  batches: readonly Batch[]
  shift: number
  /** The chance the model gave to the result, in logs. */
  score: number
  /** How much better a chance that was than somebody would give who only knows this person's ease with games. */
  beyondEase: number
  /** ...and than somebody who knows nothing about them. */
  beyondAverage: number
}

const { ease: EASE, facets: F, form: FORM } = LAYOUT
const STEP = 0.25
const NODES = Array.from({ length: 41 }, (_, i) => (i - 20) * STEP)
const WEIGHTS = NODES.map((z) => (STEP * Math.exp(-0.5 * z * z)) / Math.sqrt(2 * Math.PI))

/** A place with several things to see, some of them graded: everything the forecast needs to know about one of them. */
interface Thing {
  id: string
  along: Direction
  shift: number
  seen: Batch[]
}

/** Part of a success counts as a whole one that often, and otherwise not at all. */
function rounded(value: number, chance: () => number): number {
  const whole = Math.floor(value + 1e-9)
  const rest = value - whole
  return whole + (rest > 1e-9 && chance() < rest ? 1 : 0)
}

/** Expected share and its spread for somebody who stands around `mean`. */
function expectation(thing: Thing, numbers: Numbers, mean: number, variance: number): { expected: number; spread: number } {
  const sd = Math.sqrt(variance)
  const all = thing.seen.reduce((s, b) => s + b.of, 0)
  const parts = thing.seen.map((b) => ({ of: b.of, p: successAt(thing.id, numbers, b.level, thing.shift) }))
  let first = 0
  let second = 0
  NODES.forEach((z, i) => {
    let m = 0
    let v = 0
    for (const { of, p } of parts) {
      const q = p(mean + sd * z)
      m += of * q
      v += of * q * (1 - q)
    }
    first += (WEIGHTS[i] as number) * m
    second += (WEIGHTS[i] as number) * (m * m + v)
  })
  return { expected: first / all, spread: Math.sqrt(Math.max(second - first * first, 0)) / all }
}

/** Chances of 0 to n successes, begun at the likelier end so that nothing underflows. */
function successes(n: number, p: number): Float64Array {
  const out = new Float64Array(n + 1)
  const q = Math.min(p, 1 - p)
  let c = (1 - q) ** n
  for (let k = 0; k <= n; k++) {
    out[p <= 0.5 ? k : n - k] = c
    c *= ((n - k) / (k + 1)) * (q / (1 - q))
  }
  return out
}

/** Chances of a sum of two independent counts. */
function together(a: Float64Array, b: Float64Array): Float64Array {
  const out = new Float64Array(a.length + b.length - 1)
  a.forEach((x, i) => b.forEach((y, j) => (out[i + j] = (out[i + j] as number) + x * y)))
  return out
}

/** Share of the results held possible that lie below the one seen, ties broken by chance. */
function below(thing: Thing, numbers: Numbers, mean: number, variance: number, chance: () => number): number {
  const sd = Math.sqrt(variance)
  const whole = thing.seen.map((b) => {
    const of = Math.max(1, rounded(b.of, chance))
    return { p: successAt(thing.id, numbers, b.level, thing.shift), of, hits: Math.min(of, rounded(b.hits, chance)) }
  })
  const seen = whole.reduce((s, b) => s + b.hits, 0)
  let under = 0
  let equal = 0
  NODES.forEach((z, i) => {
    const w = WEIGHTS[i] as number
    const dist = whole.map((b) => successes(b.of, b.p(mean + sd * z))).reduce(together)
    for (let k = 0; k < seen; k++) under += w * (dist[k] as number)
    equal += w * (dist[seen] as number)
  })
  return under + chance() * equal
}

/** What is believed about a few sums of the hidden quantities, on its own. */
function view(b: Belief, sums: readonly Direction[]): Belief {
  const n = sums.length
  const out = makeBelief(n)
  sums.forEach((along, i) => {
    out.mean[i] = project(b, along).mean
    sums.forEach((other, j) => {
      let c = 0
      for (const [a, wa] of along) for (const [o, wo] of other) c += wa * wo * (b.cov[a * b.size + o] as number)
      out.cov[i * n + j] = c
    })
  })
  return out
}

/** Goes through one record. The belief at the end is the profile the platform would have made of it. */
export function walk(person: string, visits: readonly StudyVisit[], numbers: Numbers = inUse): { belief: Belief; foretold: Foretold[] } {
  const { belief } = newProfile()
  const stranger = newProfile().belief
  // Knows this person's ease with games, and nothing else about them.
  const gamer = newProfile().belief
  const been = new Set<StationId>()
  const foretold: Foretold[] = []
  let day: number | null = null
  countedVisits(visits).forEach((v, visit) => {
    const things = [...scored(v.evidence)].map(([id, pieces]): Thing => ({ id, ...mixture(id, v.station, v.familiar), seen: batches(pieces) }))
    if (day !== null && v.day > day) {
      const grown = (ASSUMPTIONS.drift * (v.day - day)) / 365
      for (let i = 0; i < F; i++) belief.cov[i * belief.size + i] = Math.min(1, (belief.cov[i * belief.size + i] as number) + grown)
    }
    day = Math.max(day ?? v.day, v.day)
    renew(belief, FORM, 0, 1)
    const sums = things.map((t) => t.along)
    const nobody = view(stranger, sums)
    const player = view(gamer, [...sums, [[EASE, 1]]])
    const before = things.map((t) => project(belief, t.along))
    things.forEach((t, k) => {
      const { mean, variance } = before[k] as { mean: number; variance: number }
      const rng = createRng(`${person}:${visit}:${t.id}`)
      const fell = below(t, numbers, mean, variance, rng.next)
      const now = project(belief, t.along)
      const told = k === 0 ? fell : below(t, numbers, now.mean, now.variance, rng.next)
      const l = likelihood(t.id, numbers, t.seen, t.shift)
      const mine = learn(belief, t.along, l).logEvidence
      const anybody = expectation(t, numbers, 0, project(stranger, t.along).variance)
      foretold.push({
        person, station: v.station, edition: v.edition, observable: t.id, visit, day: v.day,
        fresh: !been.has(v.station), leading: k === 0,
        ...expectation(t, numbers, mean, variance),
        seen: t.seen.reduce((s, b) => s + b.hits, 0) / t.seen.reduce((s, b) => s + b.of, 0),
        usual: anybody.expected,
        usualSpread: anybody.spread,
        fell,
        surprise: quantile(Math.min(Math.max(told, 1e-12), 1 - 1e-12)),
        before: { mean, variance },
        batches: t.seen,
        shift: t.shift,
        score: mine,
        beyondEase: mine - learn(player, [[k, 1]], l).logEvidence,
        beyondAverage: mine - learn(nobody, [[k, 1]], l).logEvidence,
      })
    })
    renew(gamer, EASE, player.mean[things.length] as number, player.cov[(things.length + 1) ** 2 - 1] as number)
    renew(belief, FORM, 0, 1)
    been.add(v.station)
  })
  return { belief, foretold }
}

/** Everybody's record, foretold. */
export function foretell(study: Study, numbers: Numbers = inUse): Foretold[] {
  return study.people.flatMap((p) => walk(p.person, p.visits, numbers).foretold)
}
