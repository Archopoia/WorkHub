import { beforeAll, describe, expect, it } from 'vitest'
import { createRng, type Rng } from '@/core/rng'
import { declareObservables } from '@/science/calibration'
import type { Evidence, Observable, StationId, Visit } from '@/science/evidence'
import { cholesky, learn, logistic, makeBelief, phi } from '@/science/gaussian'
import { chanceAt, domainStanding, facetStanding, newProfile, profileOf, takeIn } from '@/science/measure'
import { drawPerson, present, type Person } from '@/science/people'
import { FACETS, facet, priorCorrelation, type FacetId } from '@/science/taxonomy'

const same = (s: string): { en: string; fr: string } => ({ en: s, fr: s })
const item = (id: string, f: FacetId, guess = 0): Observable => ({
  id, name: same(id), counts: same(id), loads: { [f]: 1 }, kind: 'ability', use: 'scored', guess, start: { slope: 1.5, difficulty: [-1, 0, 1] }, sources: [],
})
const WHERE: Array<[StationId, FacetId]> = [['cistern', 'cause'], ['oasis', 'cause'], ['aqueduct', 'precision'], ['watch', 'precision'], ['caravan', 'sequencing'], ['storm', 'prioritising'], ['heliograph', 'sharing'], ['mast', 'leading']]

beforeAll(() => {
  declareObservables(WHERE.map(([s, f]) => item(`test.${s}`, f)))
  declareObservables([item('test.guess', 'cause', 0.25)])
})

/** Evidence drawn from the very process the model assumes. */
function visit(person: Person, station: StationId, familiar: number, day: number, of: number, rng: Rng): Visit {
  const f = WHERE.find(([s]) => s === station)?.[1] as FacetId
  const u = present(person, station, familiar, rng).on(f)
  const evidence: Evidence[] = [1, 2, 3].map((level) => {
    const p = logistic(1.5 * (u - (level - 2)))
    let hits = 0
    for (let i = 0; i < of; i++) if (rng.next() < p) hits++
    return { observable: `test.${station}`, episode: level, level, hits, of }
  })
  return { station, day, familiar, evidence }
}

describe('quadrature and updating', () => {
  it('gives a proper starting covariance', () => {
    const n = FACETS.length
    const cov = new Float64Array(n * n)
    for (const a of FACETS) for (const b of FACETS) cov[a.index * n + b.index] = priorCorrelation(a.id, b.id)
    expect(() => cholesky(cov, n)).not.toThrow()
  })

  it('matches the exact answer when evidence is normal', () => {
    const b = makeBelief(2)
    b.cov.set([1, 0.6, 0.6, 1])
    const noise = 0.5
    const seen = 1.2
    learn(b, [[0, 1]], (u) => (-0.5 * (seen - u) ** 2) / noise)
    expect(b.mean[0]).toBeCloseTo(seen / (1 + noise), 5)
    expect(b.mean[1]).toBeCloseTo((0.6 * seen) / (1 + noise), 5)
    expect(b.cov[0]).toBeCloseTo(noise / (1 + noise), 5)
    expect(b.cov[3]).toBeCloseTo(1 - 0.36 / (1 + noise), 5)
  })

  it('knows the normal distribution', () => {
    expect(phi(0)).toBeCloseTo(0.5, 7)
    expect(phi(1.2816)).toBeCloseTo(0.9, 4)
    expect(phi(-1.96)).toBeCloseTo(0.025, 4)
  })
})

describe('profile', () => {
  it('starts unknown, and says so', () => {
    const p = newProfile()
    const s = facetStanding(p, 'cause')
    expect(s.mean).toBe(0)
    expect(s.sd).toBeCloseTo(1, 6)
    expect(s.certainty).toBeCloseTo(0, 6)
    expect(domainStanding(p, 'reasoning').sd).toBeCloseTo(1, 6)
  })

  it('is rebuilt identically from the same record', () => {
    const rng = createRng(5)
    const person = drawPerson(rng)
    const visits = WHERE.map(([s], i) => visit(person, s, 0, i, 5, rng))
    const a = profileOf(visits).profile
    const b = profileOf(visits.slice().reverse()).profile
    expect(Array.from(a.belief.mean)).toEqual(Array.from(b.belief.mean))
  })

  it('covers the truth as often as it claims, and never pretends one station is enough', () => {
    const rng = createRng(11)
    let inside = 0
    let total = 0
    const truth: number[] = []
    const found: number[] = []
    const N = 600
    let certainty = 0
    for (let i = 0; i < N; i++) {
      const person = drawPerson(rng)
      const visits = WHERE.map(([s], k) => visit(person, s, 0, k, 6, rng))
      const { profile } = profileOf(visits)
      for (const f of ['cause', 'precision', 'sequencing', 'sharing'] as FacetId[]) {
        const s = facetStanding(profile, f)
        const t = person.skill[f]
        if (t >= s.low && t <= s.high) inside++
        total++
        if (f === 'cause') {
          truth.push(t)
          found.push(s.mean)
          certainty += s.certainty / N
        }
      }
    }
    expect(inside / total).toBeGreaterThan(0.77)
    expect(inside / total).toBeLessThan(0.83)
    const r = correlation(truth, found)
    // Two stations: useful, far from perfect; the reported certainty matches the real one.
    expect(r * r).toBeGreaterThan(0.3)
    expect(r * r).toBeLessThan(0.6)
    expect(Math.abs(r * r - certainty)).toBeLessThan(0.08)
  })

  it('does not let practice pass for skill', () => {
    const rng = createRng(23)
    let gainModel = 0
    let gainRaw = 0
    const N = 400
    for (let i = 0; i < N; i++) {
      const person = drawPerson(rng)
      const visits = Array.from({ length: 6 }, (_, k) => visit(person, 'cistern', k, k * 3, 6, rng))
      const first = facetStanding(profileOf(visits.slice(0, 1)).profile, 'cause').mean
      const last = facetStanding(profileOf(visits).profile, 'cause').mean
      gainModel += (last - first) / N
      const share = (v: Visit): number => v.evidence.reduce((s, e) => s + e.hits, 0) / v.evidence.reduce((s, e) => s + e.of, 0)
      gainRaw += (share(visits[5] as Visit) - share(visits[0] as Visit)) / N
    }
    expect(gainRaw).toBeGreaterThan(0.05)
    expect(Math.abs(gainModel)).toBeLessThan(0.06)
  })

  it('learns less and less from repeating the same place', () => {
    const rng = createRng(31)
    const person = drawPerson(rng, { cause: 0 })
    const repeated = profileOf(Array.from({ length: 8 }, (_, k) => visit(person, 'cistern', k, k, 6, rng))).profile
    const varied = profileOf([visit(person, 'cistern', 0, 0, 6, rng), visit(person, 'oasis', 0, 1, 6, rng)]).profile
    expect(facetStanding(varied, 'cause').sd).toBeLessThan(facetStanding(repeated, 'cause').sd + 0.05)
  })

  it('forecasts better than knowing nobody, once it knows somebody', () => {
    const rng = createRng(47)
    let own = 0
    let stranger = 0
    for (let i = 0; i < 300; i++) {
      const person = drawPerson(rng)
      let { profile } = profileOf([])
      for (let k = 0; k < 4; k++) profile = takeIn(profile, visit(person, (WHERE[k % 2] as [StationId, FacetId])[0], Math.floor(k / 2), k, 6, rng)).profile
      for (const f of takeIn(profile, visit(person, 'cistern', 2, 5, 6, rng)).forecasts) {
        own += f.logScore
        stranger += f.logScoreStranger
      }
    }
    expect(own).toBeGreaterThan(stranger + 50)
  })

  it('expects guessing to lift the floor', () => {
    const p = newProfile()
    expect(chanceAt(p, 'cistern', 'test.guess', 3)).toBeGreaterThan(chanceAt(p, 'cistern', 'test.cistern', 3) + 0.1)
    expect(facet('cause').domain).toBe('reasoning')
  })
})

function correlation(a: number[], b: number[]): number {
  const n = a.length
  const ma = a.reduce((x, y) => x + y, 0) / n
  const mb = b.reduce((x, y) => x + y, 0) / n
  let sab = 0
  let saa = 0
  let sbb = 0
  for (let i = 0; i < n; i++) {
    const x = (a[i] as number) - ma
    const y = (b[i] as number) - mb
    sab += x * y
    saa += x * x
    sbb += y * y
  }
  return sab / Math.sqrt(saa * sbb)
}
