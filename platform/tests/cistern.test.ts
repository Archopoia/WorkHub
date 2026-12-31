import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { averagePerson, present } from '@/science/people'
import { cistern } from '@/stations/cistern'
import { actOn, arrive, blankPlan, comparePlans, drawTerrace, gap, near, pour, reached, rules, settings, shut, steered, STEER_STROKES, STEPS, tried, truePlan, type Action, type Form, type Terrace, type TerraceKind } from '@/stations/cistern/rules'
import type { Timed } from '@/stations/contract'

const KINDS: TerraceKind[] = ['plain', 'leak', 'dense', 'spring', 'siphon', 'knot']

describe('cistern terraces', () => {
  it('can always be brought to the turtles, but never by waiting or by a single stroke', () => {
    for (const kind of KINDS) {
      for (let seed = 0; seed < 40; seed++) {
        const t = drawTerrace(createRng(seed), kind)
        const end = t.proof.reduce<number[]>((level, u) => pour(t, level, u), t.rest)
        expect(reached(t, end), `${kind} ${seed}`).toBe(true)
        expect(t.proof.length).toBeLessThanOrEqual(STEER_STROKES)
        for (const u of settings(t.gates)) expect(reached(t, steered(t, t.rest, u))).toBe(false)
        let idle = t.rest
        for (let r = 0; r < STEER_STROKES; r++) {
          idle = steered(t, idle, shut(t.gates))
          expect(near(t, idle), `${kind} ${seed}: waiting is not almost enough either`).toBe(false)
        }
        for (const v of t.wish) {
          expect(v).toBeGreaterThanOrEqual(1)
          expect(v, 'there is a dry step for the nests above the turtles').toBeLessThan(STEPS)
        }
      }
    }
  })

  it('shows its own movement by a whole step in one stroke with every gate shut', () => {
    for (const kind of ['leak', 'spring', 'siphon', 'knot'] as const) {
      for (let seed = 0; seed < 40; seed++) {
        const t = drawTerrace(createRng(seed), kind)
        const quiet = tried(t, t.rest, shut(t.gates))
        t.own.forEach((v, o) => v !== 0 && expect(quiet[o]).toBe((t.rest[o] as number) + v))
        if (t.siphon) {
          expect(quiet[t.siphon.from]).toBe((t.rest[t.siphon.from] as number) - 1)
          expect(quiet[t.siphon.to]).toBe((t.rest[t.siphon.to] as number) + 1)
        }
      }
    }
  })

  it('is drunk back to the old waterline when it runs over while trying, and just full while steering', () => {
    const t: Terrace = { ...drawTerrace(createRng(1), 'plain'), pipe: [[true, true, true], [true, false, false]], own: [0, 0], siphon: null, rest: [3, 3] }
    expect(tried(t, [7, 3], [2, 0, 0])).toEqual([3, 5])
    expect(steered(t, [7, 3], [2, 0, 0])).toEqual([8, 5])
  })

  it('gives full marks to the true plan, whichever way round a rope lies, and none to an empty one', () => {
    for (const kind of KINDS) {
      const t = drawTerrace(createRng(7), kind)
      const truth = truePlan(t)
      expect(comparePlans(t, truth).exact).toBe(true)
      expect(comparePlans(t, { ...truth, joins: truth.joins.map((j) => ({ from: j.to, to: j.from })) }).exact).toBe(true)
      const empty = comparePlans(t, blankPlan(t))
      expect(empty.found + empty.invented).toBe(0)
      expect(comparePlans(t, { pipe: t.pipe.map((row) => row.map(() => true)), seeps: 0, wells: 1, joins: [] }).invented).toBeGreaterThan(0)
    }
  })

  it('has a lesson in which everything the garden can do is there to see, for both sets of rules', () => {
    for (const family of [0, 1]) {
      for (let seed = 0; seed < 20; seed++) {
        const { lesson, siphons } = rules.deal({ seed, band: 2, family, free: false })
        expect(siphons).toBe(family === 1)
        const quiet = tried(lesson, lesson.rest, shut(2)).map((v, o) => v - (lesson.rest[o] as number))
        expect([...quiet].sort()).toEqual([-1, 0, 1])
        let s = arrive([lesson])
        s = actOn([lesson], s, { do: 'dig' }, 1)
        for (const gates of lesson.proof) s = actOn([lesson], s, { do: 'stroke', gates }, 2)
        expect(s.logs[0]?.ended).toBe(2)
        expect(reached(lesson, s.level)).toBe(true)
        expect(lesson.wish.every((v) => v > 0 && v < STEPS)).toBe(true)
      }
    }
  })
})

/** Three ways of trying things out, from thoughtful to careless; all then mark exactly what they saw. */
function explorer(form: Form, style: 'isolates and waits' | 'isolates' | 'opens everything'): Timed<Action>[] {
  const record: Timed<Action>[] = []
  let t = 0
  let s = rules.begin(form)
  const act = (a: Action): void => {
    record.push({ t: (t += 5), a })
    s = rules.act(form, s, a, t)
  }
  form.terraces.forEach((e, i) => {
    if (i > 0) act({ do: 'climb' })
    const alone = shut(e.pools)
    const stroke = (gates: number[]): number[] => {
      act({ do: 'stroke', gates })
      const r = s.logs[s.at]?.tries.at(-1)
      return (r?.after ?? []).map((v, o) => v - (r?.before[o] as number))
    }
    if (style === 'isolates and waits') {
      stroke(shut(e.gates)).forEach((d, o) => (alone[o] = d))
      const from = alone.indexOf(-1)
      const to = alone.indexOf(1)
      if (form.siphons && from >= 0 && to >= 0) act({ do: 'join', from: e.siphon?.from ?? from, to, on: true })
      if (!form.siphons && to >= 0) act({ do: 'mark', what: 'wells', pool: to })
      if (!form.siphons && from >= 0) act({ do: 'mark', what: 'seeps', pool: from })
    }
    for (let j = 0; j < e.gates; j++) {
      const rose = stroke(shut(e.gates).map((_, k) => (style === 'opens everything' ? (j + k) % 3 : k === j ? 2 : 0)))
      rose.forEach((d, o) => d - (alone[o] as number) > 0 && act({ do: 'pipe', pool: o, gate: j, on: true }))
    }
    act({ do: 'dig' })
    for (let k = 0; k < STEER_STROKES && s.logs[s.at]?.ended === null; k++) {
      let best = shut(e.gates)
      for (const u of settings(e.gates)) if (gap(e, steered(e, s.level, u)) < gap(e, steered(e, s.level, best))) best = u
      act({ do: 'stroke', gates: best })
    }
  })
  return record
}

describe('cistern scoring', () => {
  const total = (form: Form, record: Timed<Action>[], id: string): number =>
    rules.read(form, record).evidence.filter((e) => e.observable === id).reduce((sum, e) => sum + e.hits, 0)

  it('ranks careful exploration above careless exploration', () => {
    const sum = { 'isolates and waits': 0, isolates: 0, 'opens everything': 0 }
    for (let seed = 1; seed <= 40; seed++) {
      const form = rules.deal({ seed, band: 2, family: seed % 2, free: false })
      for (const style of ['isolates and waits', 'isolates', 'opens everything'] as const) {
        const record = explorer(form, style)
        sum[style] += total(form, record, 'cistern.pipes') + total(form, record, 'cistern.drift')
      }
    }
    expect(sum['isolates and waits']).toBeGreaterThan(sum.isolates * 1.15)
    expect(sum.isolates).toBeGreaterThan(sum['opens everything'] * 1.3)
  })

  it('does not punish skipping the quiet stroke when nothing moves by itself', () => {
    const form: Form = { ...rules.deal({ seed: 3, band: 3, family: 0, free: false }), terraces: [drawTerrace(createRng(5), 'plain'), drawTerrace(createRng(6), 'dense')] }
    expect(total(form, explorer(form, 'isolates'), 'cistern.pipes')).toBeCloseTo(6, 5)
  })

  it('writes facts that match the record', () => {
    const form = rules.deal({ seed: 11, band: 2, family: 0, free: false })
    const reading = rules.read(form, explorer(form, 'isolates and waits'))
    expect(reading.flags).toEqual([])
    const pipes = form.terraces.flatMap((t) => t.pipe.flat()).filter(Boolean).length
    const mapped = reading.facts.find((f) => f.id === 'cistern.pipes')
    expect(mapped?.text.en).toContain(`${pipes} of the ${pipes}`)
    expect(mapped?.count).toEqual({ hits: pipes, of: pipes })
    expect(mapped?.moment?.en).toContain('You open a single gate')
    // How somebody tests is kept for research and told to nobody.
    expect(reading.facts.map((f) => f.id).filter((id) => id === 'cistern.isolate' || id === 'cistern.wait')).toEqual([])
    expect(reading.evidence.filter((e) => e.moments?.includes('first')).map((e) => e.episode)).toEqual([0, 0, 0])
  })

  it('counts the gates that are barred when the diggers climb down, and lets no barred gate open', () => {
    const form = rules.deal({ seed: 11, band: 2, family: 0, free: false })
    const start = rules.begin(form)
    const barred = rules.act(form, start, { do: 'latch', gate: 1, on: true }, 1)
    expect(rules.act(form, barred, { do: 'stroke', gates: [0, 2, 0] }, 2)).toBe(barred)
    expect(rules.act(form, barred, { do: 'stroke', gates: [2, 0, 0] }, 2)).not.toBe(barred)
    expect(rules.act(form, barred, { do: 'latch', gate: 1, on: true }, 2)).toBe(barred)
    const plain = explorer(form, 'isolates')
    const none = rules.read(form, plain)
    expect(total(form, plain, 'cistern.agreed')).toBe(0)
    expect(none.facts.find((f) => f.id === 'cistern.agreed')?.count).toEqual({ hits: 0, of: 9 })
    // The first beam comes down, goes up for one more stroke, and comes down again; the other two stay up.
    const dig = plain.findIndex(({ a }) => a.do === 'dig')
    const at = plain[dig]?.t ?? 0
    const more: Timed<Action>[] = [{ do: 'latch', gate: 0, on: true }, { do: 'latch', gate: 0, on: false }, { do: 'stroke', gates: [1, 0, 0] }, { do: 'latch', gate: 0, on: true }].map((a, i) => ({ t: at - 0.4 + i / 10, a: a as Action }))
    const reading = rules.read(form, plain.toSpliced(dig, 0, ...more))
    expect(reading.evidence.filter((e) => e.observable === 'cistern.agreed').map((e) => [e.hits, e.of])).toEqual([[1, 3], [0, 3], [0, 3]])
    expect(reading.facts.find((f) => f.id === 'cistern.agreed')?.moment?.en).toContain('lay it back across')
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
          const scored = evidence.filter((e) => !['cistern.isolate', 'cistern.wait', 'cistern.agreed'].includes(e.observable))
          sum += scored.reduce((a, e) => a + e.hits, 0) / scored.reduce((a, e) => a + e.of, 0)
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
    expect(mid.between).toBeLessThan(0.07)
  })
})
