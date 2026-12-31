import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { averagePerson, present } from '@/science/people'
import { cistern } from '@/stations/cistern'
import { blankPlan, comparePlans, drawEngine, flow, gap, reached, rules, settings, STEER_ROUNDS, truePlan, type Action, type EngineKind, type Form } from '@/stations/cistern/rules'
import type { Timed } from '@/stations/contract'

const KINDS: EngineKind[] = ['plain', 'leak', 'dense', 'spring', 'siphon', 'twin']

describe('cistern engines', () => {
  it('can always be steered to the marks, but never by waiting or by a single stroke', () => {
    for (const kind of KINDS) {
      for (let seed = 0; seed < 60; seed++) {
        const e = drawEngine(createRng(seed), kind)
        let level = e.start
        let there = false
        for (const u of e.proof) {
          level = flow(e, level, u)
          there ||= reached(e, level)
        }
        expect(there, `${kind} ${seed}`).toBe(true)
        expect(e.proof.length).toBeLessThanOrEqual(STEER_ROUNDS)
        for (const u of settings(e.levers)) expect(reached(e, flow(e, e.start, u))).toBe(false)
      }
    }
  })

  it('shows its own movement clearly in one quiet round', () => {
    for (const kind of ['leak', 'spring', 'siphon', 'twin'] as const) {
      for (let seed = 0; seed < 60; seed++) {
        const e = drawEngine(createRng(seed), kind)
        const quiet = flow(e, e.start, Array.from({ length: e.levers }, () => 0))
        const moved = quiet.map((v, o) => Math.abs(v - (e.start[o] as number)))
        expect(Math.max(...moved), `${kind} ${seed}`).toBeGreaterThanOrEqual(1.7)
      }
    }
  })

  it('gives full marks to the true plan and none to an empty one', () => {
    for (const kind of KINDS) {
      const e = drawEngine(createRng(7), kind)
      expect(comparePlans(e, truePlan(e)).exact).toBe(true)
      const empty = comparePlans(e, blankPlan(e))
      expect(empty.found).toBe(0)
      expect(empty.invented).toBe(0)
      const everything = comparePlans(e, { pipe: e.effect.map((row) => row.map(() => 1)), own: e.own.map(() => 'leaks'), joins: [] })
      expect(everything.invented).toBeGreaterThan(0)
    }
  })
})

/** Three ways of trying things out, from thoughtful to careless; all then draw exactly what they saw. */
function explorer(form: Form, style: 'isolates and waits' | 'isolates' | 'moves everything'): Timed<Action>[] {
  const record: Timed<Action>[] = []
  let t = 0
  let s = rules.begin(form)
  const act = (a: Action): void => {
    record.push({ t: (t += 5), a })
    s = rules.act(form, s, a, t)
  }
  for (const e of form.engines) {
    const rest = Array.from({ length: e.levers }, () => 0)
    const drift = e.start.map(() => 0)
    if (style === 'isolates and waits') {
      act({ do: 'ring', levers: rest })
      const r = s.logs[s.at]?.tries.at(-1)
      r?.after.forEach((v, o) => (drift[o] = (v - (r.before[o] as number)) / (r.before[o] as number)))
      const from = drift.findIndex((d) => d < -0.05)
      const to = drift.findIndex((d) => d > 0.05)
      const giver = e.siphon ? e.siphon.from : from
      if (to >= 0 && from >= 0) {
        act({ do: 'join', from: giver, to, on: true })
        drift.forEach((d, o) => o !== giver && d < -0.05 && act({ do: 'own', basin: o, own: 'leaks' }))
      } else drift.forEach((d, o) => Math.abs(d) > 0.05 && act({ do: 'own', basin: o, own: d < 0 ? 'leaks' : 'rises' }))
    }
    for (let j = 0; j < e.levers; j++) {
      act({ do: 'settle' })
      act({ do: 'ring', levers: rest.map((_, k) => (style === 'moves everything' ? ((j + k) % 3) - 1 : k === j ? 2 : 0)) })
      const r = s.logs[s.at]?.tries.at(-1)
      r?.after.forEach((v, o) => {
        const d = v - (r.before[o] as number) * (1 + (drift[o] as number))
        if (Math.abs(d) > 0.6) act({ do: 'pipe', basin: o, lever: j, sign: d > 0 ? 1 : -1 })
      })
    }
    act({ do: 'plan', seals: 3 })
    for (let k = 0; k < STEER_ROUNDS && s.logs[s.at]?.ended === null; k++) {
      let best = rest
      for (const u of settings(e.levers)) if (gap(e, flow(e, s.level, u)) < gap(e, flow(e, s.level, best))) best = u
      act({ do: 'ring', levers: best })
    }
    act({ do: 'next' })
  }
  return record
}

describe('cistern scoring', () => {
  const total = (form: Form, record: Timed<Action>[], id: string): number =>
    rules.read(form, record).evidence.filter((e) => e.observable === id).reduce((sum, e) => sum + e.hits, 0)

  it('ranks careful exploration above careless exploration', () => {
    let wait = 0
    let isolate = 0
    let muddle = 0
    for (let seed = 1; seed <= 40; seed++) {
      const form = rules.deal({ seed, band: 2, family: 0, free: false })
      wait += total(form, explorer(form, 'isolates and waits'), 'cistern.pipes') + total(form, explorer(form, 'isolates and waits'), 'cistern.drift')
      isolate += total(form, explorer(form, 'isolates'), 'cistern.pipes') + total(form, explorer(form, 'isolates'), 'cistern.drift')
      muddle += total(form, explorer(form, 'moves everything'), 'cistern.pipes') + total(form, explorer(form, 'moves everything'), 'cistern.drift')
    }
    expect(wait).toBeGreaterThan(isolate * 1.15)
    expect(isolate).toBeGreaterThan(muddle * 1.3)
  })

  it('does not punish skipping the quiet round when nothing moves by itself', () => {
    const form: Form = { ...rules.deal({ seed: 3, band: 3, family: 0, free: false }), engines: [drawEngine(createRng(5), 'plain'), drawEngine(createRng(6), 'dense')] }
    expect(total(form, explorer(form, 'isolates'), 'cistern.pipes')).toBeCloseTo(6, 5)
  })

  it('writes facts that match the record', () => {
    const form = rules.deal({ seed: 11, band: 2, family: 0, free: false })
    const reading = rules.read(form, explorer(form, 'isolates and waits'))
    expect(reading.flags).toEqual([])
    expect(reading.facts.find((f) => f.id === 'cistern.isolate')?.text.en).toContain('4 of 4')
    expect(reading.sealed).toHaveLength(4)
  })

  it('rewards skill and hardly minds which parallel form is dealt', () => {
    const mean = (skill: number): { mean: number; between: number } => {
      const person = averagePerson({ cause: skill, systems: skill })
      const perForm: number[] = []
      for (let seed = 1; seed <= 24; seed++) {
        const form = rules.deal({ seed: seed * 977, band: 2, family: 0, free: false })
        let sum = 0
        for (let i = 0; i < 24; i++) {
          const rng = createRng(seed * 100 + i)
          const who = { ...present(person, 'cistern', 0, rng), on: () => skill }
          const { evidence } = rules.read(form, cistern.policy(form, who, rng))
          sum += evidence.filter((e) => e.observable !== 'cistern.isolate' && e.observable !== 'cistern.wait').reduce((a, e) => a + e.hits, 0) / 23
        }
        perForm.push(sum / 24)
      }
      const m = perForm.reduce((a, b) => a + b, 0) / perForm.length
      return { mean: m, between: Math.sqrt(perForm.reduce((a, b) => a + (b - m) ** 2, 0) / perForm.length) }
    }
    const low = mean(-1)
    const mid = mean(0)
    const high = mean(1)
    expect(mid.mean - low.mean).toBeGreaterThan(0.08)
    expect(high.mean - mid.mean).toBeGreaterThan(0.08)
    expect(mid.between).toBeLessThan(0.06)
  })
})
