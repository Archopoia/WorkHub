import { calibrationOf, difficultyAt, observable } from './calibration'
import { STATION_IDS, type Evidence, type EvidenceKind, type StationId, type Visit } from './evidence'
import { copyBelief, learn, logistic, makeBelief, project, renew, type Belief, type Direction } from './gaussian'
import { PRACTICE } from './practice'
import { DOMAINS, FACETS, facet, priorCorrelation, type DomainId, type FacetId } from './taxonomy'

/**
 * The measurement model.
 *
 * What a person shows at a station is a mixture: the skill itself, ease with games and
 * controls, a knack for that particular kind of place, the form of the day, and practice.
 * All of them are estimated together, so none can pass for skill. A chance succeeds with
 *
 *   guess + (1 - guess) * logistic(slope * (skill + ease + knack + form + practice - difficulty))
 *
 * and the belief about the hidden quantities is updated one observation at a time.
 */
export const ASSUMPTIONS = Object.freeze({
  /** Share of ease with games in every score that comes from play. */
  ease: 0.35,
  /** Standard deviations of the knack for one place and of the form of the day, by kind of evidence. */
  knack: { ability: 0.95, knowledge: 0.95, behaviour: 1.25, control: 0.3 } satisfies Record<EvidenceKind, number>,
  form: { ability: 0.85, knowledge: 0.75, behaviour: 1.15, control: 0.3 } satisfies Record<EvidenceKind, number>,
  /** Variance a skill may gain per year without evidence: people change. */
  drift: 0.12,
})

const F = FACETS.length
const S = STATION_IDS.length
const EASE = F
const KNACK = F + 1
const GAIN = KNACK + S
const FORM = GAIN + S
const SIZE = FORM + 1

export interface Profile {
  belief: Belief
  /** Day of the last visit taken in. */
  day: number | null
  visits: number
  /** Chances seen per facet, for minimum-evidence rules. */
  chances: Record<FacetId, number>
  /** Stations that spoke about each facet. */
  sources: Record<FacetId, StationId[]>
}

/** What the model expected before a visit, next to what happened. */
export interface Forecast {
  station: StationId
  observable: string
  level: number
  of: number
  /** Expected share of successes and its standard deviation, everything unknown included. */
  expected: number
  spread: number
  seen: number
  /** Log-probability of what happened, from this person's profile and from an unknown person's. */
  logScore: number
  logScoreStranger: number
}

function record<T>(make: () => T): Record<FacetId, T> {
  return Object.fromEntries(FACETS.map((f) => [f.id, make()])) as Record<FacetId, T>
}

/** Somebody nobody knows anything about yet. */
export function newProfile(): Profile {
  const belief = makeBelief(SIZE)
  for (const a of FACETS) for (const b of FACETS) belief.cov[a.index * SIZE + b.index] = priorCorrelation(a.id, b.id)
  for (let i = F; i < SIZE; i++) belief.cov[i * SIZE + i] = 1
  return { belief, day: null, visits: 0, chances: record(() => 0), sources: record<StationId[]>(() => []) }
}

function copyProfile(p: Profile): Profile {
  return {
    belief: copyBelief(p.belief),
    day: p.day,
    visits: p.visits,
    chances: { ...p.chances },
    sources: Object.fromEntries(Object.entries(p.sources).map(([k, v]) => [k, v.slice()])) as Record<FacetId, StationId[]>,
  }
}

/** Which hidden quantities a piece of evidence speaks about, and the known shift that comes with practice. */
function reading(e: Evidence, station: StationId, familiar: number): { along: Direction; shift: number } {
  const o = observable(e.observable)
  const s = STATION_IDS.indexOf(station)
  const along: Array<[number, number]> = []
  for (const [id, w] of Object.entries(o.loads)) along.push([facet(id as FacetId).index, w as number])
  along.push([EASE, o.kind === 'control' ? 1 : ASSUMPTIONS.ease])
  along.push([KNACK + s, ASSUMPTIONS.knack[o.kind]])
  along.push([FORM, ASSUMPTIONS.form[o.kind]])
  const known = o.kind === 'control' ? 0 : familiar
  if (known > 0) along.push([GAIN + s, known * PRACTICE.spread])
  return { along, shift: known * PRACTICE.gain }
}

/** Chance of success for a given standing `u` on everything that matters for this evidence. */
function chance(e: Evidence, shift: number): (u: number) => number {
  const c = calibrationOf(e.observable)
  const b = difficultyAt(c, e.level) - shift
  const { guess } = observable(e.observable)
  return (u) => guess + (1 - guess) * logistic(c.slope * (u - b))
}

function logLikelihood(e: Evidence, shift: number): (u: number) => number {
  const p = chance(e, shift)
  return (u) => {
    const q = Math.min(Math.max(p(u), 1e-9), 1 - 1e-9)
    return e.hits * Math.log(q) + (e.of - e.hits) * Math.log(1 - q)
  }
}

/** Mean and spread of the success share the belief expects. */
function expectation(b: Belief, along: Direction, p: (u: number) => number, of: number): { expected: number; spread: number } {
  const { mean, variance } = project(b, along)
  const sd = Math.sqrt(variance)
  let m = 0
  let m2 = 0
  let w = 0
  for (let i = -40; i <= 40; i++) {
    const z = i / 8
    const k = Math.exp(-0.5 * z * z)
    const q = p(mean + sd * z)
    m += k * q
    m2 += k * (q * q + (q * (1 - q)) / Math.max(of, 1e-6))
    w += k
  }
  m /= w
  return { expected: m, spread: Math.sqrt(Math.max(m2 / w - m * m, 0)) }
}

/**
 * Takes in one visit. Returns the new profile and what was expected of it beforehand:
 * every visit is also a test of the model.
 */
export function takeIn(profile: Profile, visit: Visit): { profile: Profile; forecasts: Forecast[] } {
  const next = copyProfile(profile)
  const { belief } = next
  if (next.day !== null && visit.day > next.day) {
    const grown = (ASSUMPTIONS.drift * (visit.day - next.day)) / 365
    for (let i = 0; i < F; i++) belief.cov[i * SIZE + i] = Math.min(1, (belief.cov[i * SIZE + i] as number) + grown)
  }
  renew(belief, FORM, 0, 1)

  const stranger = newProfile().belief
  const forecasts: Forecast[] = []
  const scored = visit.evidence.filter((e) => observable(e.observable).use === 'scored' && e.of > 0)
  for (const e of scored) {
    const { along, shift } = reading(e, visit.station, visit.familiar)
    const p = chance(e, shift)
    const ll = logLikelihood(e, shift)
    const { expected, spread } = expectation(belief, along, p, e.of)
    forecasts.push({
      station: visit.station,
      observable: e.observable,
      level: e.level,
      of: e.of,
      expected,
      spread,
      seen: e.hits / e.of,
      logScore: learn(copyBelief(belief), along, ll).logEvidence,
      logScoreStranger: learn(copyBelief(stranger), along, ll).logEvidence,
    })
  }
  for (const e of scored) {
    const { along, shift } = reading(e, visit.station, visit.familiar)
    learn(belief, along, logLikelihood(e, shift))
    for (const id of Object.keys(observable(e.observable).loads) as FacetId[]) {
      next.chances[id] += e.of
      if (!next.sources[id].includes(visit.station)) next.sources[id].push(visit.station)
    }
  }
  renew(belief, FORM, 0, 1)
  next.day = Math.max(next.day ?? visit.day, visit.day)
  next.visits += 1
  return { profile: next, forecasts }
}

/** The whole profile, rebuilt from the record. Same record, same profile, always. */
export function profileOf(visits: readonly Visit[]): { profile: Profile; forecasts: Forecast[] } {
  let profile = newProfile()
  const forecasts: Forecast[] = []
  for (const v of visits.slice().sort((a, b) => a.day - b.day)) {
    const r = takeIn(profile, v)
    profile = r.profile
    forecasts.push(...r.forecasts)
  }
  return { profile, forecasts }
}

export interface Standing {
  /** Best estimate, in standard deviations of the reference population. */
  mean: number
  sd: number
  /** 80% band. */
  low: number
  high: number
  /** Share of the initial uncertainty that is gone, 0..1. */
  certainty: number
}

const Z80 = 1.2816

function standing(b: Belief, along: Direction, priorVariance: number): Standing {
  const { mean, variance } = project(b, along)
  const scale = Math.sqrt(priorVariance)
  const m = mean / scale
  const sd = Math.sqrt(variance) / scale
  return { mean: m, sd, low: m - Z80 * sd, high: m + Z80 * sd, certainty: Math.max(0, 1 - sd * sd) }
}

export function facetStanding(p: Profile, id: FacetId): Standing {
  return standing(p.belief, [[facet(id).index, 1]], 1)
}

const DOMAIN_ALONG = new Map<DomainId, { along: Direction; variance: number }>(
  DOMAINS.map((d) => {
    const w = 1 / d.facets.length
    let variance = 0
    for (const a of d.facets) for (const b of d.facets) variance += w * w * priorCorrelation(a, b)
    return [d.id, { along: d.facets.map((f) => [facet(f).index, w] as const), variance }]
  }),
)

export function domainStanding(p: Profile, id: DomainId): Standing {
  const { along, variance } = DOMAIN_ALONG.get(id) as { along: Direction; variance: number }
  return standing(p.belief, along, variance)
}

/** Ease with games and controls, the nuisance every score is cleaned of. */
export function easeStanding(p: Profile): Standing {
  return standing(p.belief, [[EASE, 1]], 1)
}

/** Chance that this person would succeed at a given observable and level on a normal first day. */
export function chanceAt(p: Profile, station: StationId, id: string, level: number): number {
  const e: Evidence = { observable: id, episode: 0, level, hits: 0, of: 1 }
  const { along, shift } = reading(e, station, 0)
  return expectation(p.belief, along, chance(e, shift), 1).expected
}

/** How much one more visit would sharpen a facet: variance left after seeing typical evidence. */
export function expectedVarianceAfter(p: Profile, station: StationId, chances: ReadonlyArray<{ observable: string; level: number; of: number }>, about: readonly FacetId[], familiar = 0): Record<string, number> {
  const belief = copyBelief(p.belief)
  renew(belief, FORM, 0, 1)
  for (const c of chances) {
    const o = observable(c.observable)
    if (o.use !== 'scored') continue
    const e: Evidence = { observable: c.observable, episode: 0, level: c.level, hits: 0, of: c.of }
    const { along, shift } = reading(e, station, familiar)
    const { mean } = project(belief, along)
    const hits = chance(e, shift)(mean) * c.of
    learn(belief, along, logLikelihood({ ...e, hits }, shift))
  }
  return Object.fromEntries(about.map((id) => [id, belief.cov[facet(id).index * SIZE + facet(id).index] as number]))
}

/** How far a visit lies above what the record so far lets one expect, usual practice included. */
export interface Surplus {
  /** In reference standard deviations. */
  above: number
  /** The same in units of what chance and ordinary differences between people give. */
  z: number
  /** Another place for the same skill should be offered. Never a verdict on the person. */
  ask: boolean
}

/**
 * Compares a visit with the forecast made from everything before it. A weak signal by nature:
 * one person's surplus is mostly chance, a good day or a real strength. It only ever leads to
 * an offer to show the skill at a different place.
 */
export function surplus(profile: Profile, visit: Visit): Surplus | null {
  const belief = copyBelief(profile.belief)
  renew(belief, FORM, 0, 1)
  const parts: Array<{ along: Direction; off: number; variance: number; weight: number }> = []
  const byObservable = new Map<string, Evidence[]>()
  for (const e of visit.evidence) if (observable(e.observable).use === 'scored' && e.of > 0) byObservable.set(e.observable, [...(byObservable.get(e.observable) ?? []), e])
  for (const list of byObservable.values()) {
    const { along, shift } = reading(list[0] as Evidence, visit.station, visit.familiar)
    const terms = list.map((e) => logLikelihood(e, shift))
    const { mean, variance } = project(belief, along)
    // Best fitting standing for this visit alone, held gently so that perfect scores stay finite.
    let sum = 0
    let first = 0
    let second = 0
    for (let u = mean - 6; u <= mean + 6; u += 0.05) {
      const w = Math.exp(terms.reduce((s, f) => s + f(u), 0) - 0.5 * ((u - mean) / 2.5) ** 2)
      sum += w
      first += w * u
      second += w * u * u
    }
    const at = first / sum
    const own = Math.max(second / sum - at * at, 1e-4)
    parts.push({ along, off: at - mean, variance: own, weight: 1 / (own + variance) })
  }
  if (parts.length === 0) return null
  const total = parts.reduce((s, p) => s + p.weight, 0)
  const mix = new Map<number, number>()
  let noise = 0
  for (const p of parts) {
    const w = p.weight / total
    noise += w * w * p.variance
    for (const [i, a] of p.along) mix.set(i, (mix.get(i) ?? 0) + w * a)
  }
  const above = parts.reduce((s, p) => s + (p.weight / total) * p.off, 0)
  const z = above / Math.sqrt(project(belief, [...mix.entries()]).variance + noise)
  return { above, z, ask: visit.familiar > 0.05 && above >= 0.5 && z > 2.33 }
}

/** Layout of the hidden quantities, for the laboratory that simulates and recalibrates the model. */
export const LAYOUT = Object.freeze({ size: SIZE, facets: F, ease: EASE, knack: KNACK, gain: GAIN, form: FORM })
