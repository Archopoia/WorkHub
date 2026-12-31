import { beforeAll, describe, expect, it } from 'vitest'
import { createRng, type Rng } from '@/core/rng'
import { declareObservables } from '@/science/calibration'
import type { Evidence, StationId, Visit } from '@/science/evidence'
import { logistic } from '@/science/gaussian'
import { facetStanding, newProfile, surplus, takeIn, type Profile } from '@/science/measure'
import { drawPerson, present, type Person } from '@/science/people'
import { familiarity, mayCount, PRACTICE, stillGood, type Play } from '@/science/practice'

const play = (station: StationId, day: number, extra: Partial<Play> = {}): Play => ({ station, family: 0, day, dose: 1, counted: true, ...extra })
const here = { station: 'cistern', family: 0 } as const

describe('familiarity with a place', () => {
  it('starts at nothing, grows with every visit and never passes one', () => {
    let last = familiarity([], here, 0)
    expect(last).toBe(0)
    const ledger: Play[] = []
    for (let i = 0; i < 12; i++) {
      ledger.push(play('cistern', i))
      const now = familiarity(ledger, here, i + 1)
      expect(now).toBeGreaterThan(last)
      expect(now).toBeLessThanOrEqual(1)
      last = now
    }
    expect(familiarity([play('cistern', 0)], here, 1)).toBeCloseTo(1 - Math.exp(-PRACTICE.pace), 3)
  })

  it('hardly fades for rules, quickly for the hand, and counts half a visit as less than a whole one', () => {
    const once = [play('cistern', 0)]
    expect(familiarity(once, here, 365)).toBeGreaterThan(0.85 * familiarity(once, here, 1))
    expect(familiarity(once, { ...here, memory: 'hand' }, 60)).toBeLessThan(0.7 * familiarity(once, { ...here, memory: 'hand' }, 0.01))
    expect(familiarity([play('cistern', 0, { dose: 0.5 })], here, 1)).toBeLessThan(familiarity(once, here, 1))
  })

  it('carries over a little: more within one place than between places', () => {
    const elsewhere = familiarity([play('oasis', 0)], { ...here, sisters: ['oasis'] }, 1)
    const otherRules = familiarity([play('cistern', 0, { family: 1 })], here, 1)
    expect(elsewhere).toBeGreaterThan(0)
    expect(otherRules).toBeGreaterThan(elsewhere)
    expect(otherRules).toBeLessThan(familiarity([play('cistern', 0)], here, 1))
    expect(familiarity([play('oasis', 0)], here, 1)).toBe(0)
  })
})

describe('which visits count', () => {
  it('asks for a month between two, and for no more than four a year; playing stays free', () => {
    expect(mayCount([], 'cistern', 0)).toEqual({ counts: true, why: null })
    expect(mayCount([play('cistern', 0)], 'cistern', 9).counts).toBe(false)
    expect(mayCount([play('cistern', 0)], 'cistern', 9).why?.en).toContain('19 days')
    expect(mayCount([play('cistern', 0)], 'cistern', 28).counts).toBe(true)
    expect(mayCount([play('cistern', 0, { counted: false })], 'cistern', 1).counts).toBe(true)
    expect(mayCount([0, 30, 60, 90].map((d) => play('cistern', d)), 'cistern', 130).counts).toBe(false)
    expect(mayCount([0, 30, 60, 90].map((d) => play('cistern', d)), 'cistern', 366).counts).toBe(true)
    expect(mayCount([], 'cistern', 0, true).counts).toBe(false)
  })

  it('reuses a whole visit for a year, never a broken one', () => {
    expect(stillGood([play('cistern', 0)], 'cistern', 300)).toBe(true)
    expect(stillGood([play('cistern', 0)], 'cistern', 400)).toBe(false)
    expect(stillGood([play('cistern', 0, { dose: 0.6 })], 'cistern', 3)).toBe(false)
    expect(stillGood([play('cistern', 0, { counted: false })], 'cistern', 3)).toBe(false)
  })
})

beforeAll(() => {
  const same = { en: 'x', fr: 'x' }
  declareObservables([{ id: 'test.practice', name: same, counts: same, loads: { cause: 1 }, kind: 'ability', use: 'scored', guess: 0, start: { slope: 1.5, difficulty: [-1, 0, 1] }, sources: [] }])
})

function visit(person: Person, familiar: number, day: number, extra: number, rng: Rng): Visit {
  const u = present(person, 'cistern', familiar, rng).on('cause') + extra
  const evidence: Evidence[] = [1, 2, 3].map((level) => {
    let hits = 0
    for (let i = 0; i < 6; i++) if (rng.next() < logistic(1.5 * (u - (level - 2)))) hits++
    return { observable: 'test.practice', episode: level, level, hits, of: 6 }
  })
  return { station: 'cistern', day, familiar, evidence }
}

/** Four visits a month apart; the last three with an extra gain nobody told the model about. */
function career(rng: Rng, extra: number): { profile: Profile; asked: boolean; truth: number } {
  const person = drawPerson(rng)
  let profile = newProfile()
  let asked = false
  const ledger: Play[] = []
  for (let i = 0; i < 4; i++) {
    const familiar = familiarity(ledger, here, i * 30)
    const v = visit(person, familiar, i * 30, i === 0 ? 0 : extra, rng)
    asked ||= surplus(profile, v)?.ask ?? false
    profile = takeIn(profile, v).profile
    ledger.push(play('cistern', i * 30))
  }
  return { profile, asked, truth: person.skill.cause }
}

describe('practice and the profile', () => {
  it('does not raise the estimate of somebody who only got used to the place', () => {
    const rng = createRng(2024)
    let first = 0
    let after = 0
    const n = 160
    for (let i = 0; i < n; i++) {
      const c = career(rng.fork(i), 0)
      after += facetStanding(c.profile, 'cause').mean - c.truth
      first += c.truth
    }
    expect(Math.abs(after / n)).toBeLessThan(0.14)
    expect(Math.abs(first / n)).toBeLessThan(0.25)
  })

  it('asks for another place rarely when nothing is unusual, more often after heavy training, and never for a first visit', () => {
    const rng = createRng(77)
    const asked = (extra: number, n: number): number => {
      let k = 0
      for (let i = 0; i < n; i++) if (career(rng.fork(`${extra}:${i}`), extra).asked) k++
      return k / n
    }
    const quiet = asked(0, 250)
    const trained = asked(2.5, 250)
    // Three chances of a false question per career, one in a hundred each.
    expect(quiet).toBeLessThan(0.05)
    expect(trained).toBeGreaterThan(quiet + 0.05)
    const stranger = surplus(newProfile(), visit(drawPerson(rng), 0, 0, 3, rng))
    expect(stranger?.ask).toBe(false)
  })
})
