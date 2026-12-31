import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { createRng, type Rng } from '@/core/rng'
import { setLang } from '@/i18n/text'
import { averagePerson, drawPerson, present, type Presence } from '@/science/people'
import { aqueduct } from '@/stations/aqueduct'
import { Plain } from '@/stations/aqueduct/Plain'
import { eyeOf, standsOut } from '@/stations/aqueduct/policy'
import { bestLine, levelOf, programme, rules, type Action, type Form, type State } from '@/stations/aqueduct/rules'
import { foundIn, openJoints, shown, spouts, understood } from '@/stations/aqueduct/scene'
import { footOf, goesInto, printOf, sleeperOf } from '@/stations/aqueduct/shapes'
import { alike, amiss, choices, drawLesson, drawLine, fits, HABITS, KINDS, LOAVES, SHORT, SHORT_LOAVES, SHOWN, SIDES, STONES, type Bed, type Family, type Kind, type Line, type Shift, type Slip, type Stone } from '@/stations/aqueduct/stones'
import * as story from '@/stations/aqueduct/story'
import { replay, type Band, type Timed } from '@/stations/contract'
import { faults, otherNumbers, textsIn } from './fixtures/wording'

const BANDS: readonly Band[] = [1, 2, 3]
const FAMILIES: readonly Family[] = [0, 1]
const SHIFTS: readonly Shift[] = ['day', 'dusk', 'night']
const EACH = FAMILIES.flatMap((family) => BANDS.map((band) => ({ family, band })))

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i)
const mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / list.length
const quantile = (list: readonly number[], share: number): number => list.toSorted((a, b) => a - b)[Math.floor(list.length * share)] as number
const dealt = new Map<string, Form>()
/** Five hundred walls a band and set of rules, each dealt once and used by every test that needs one. */
function deal(seed: number, band: Band, family: Family): Form {
  const key = `${seed % 500} ${band} ${family}`
  const form = dealt.get(key) ?? rules.deal({ seed: seed % 500, band, family, free: false })
  dealt.set(key, form)
  return form
}
/** The highest `count` of a list, ties by lot. */
const highest = (scores: readonly number[], count: number, rng: Rng): number[] => rng.shuffle(range(scores.length)).toSorted((a, b) => (scores[b] as number) - (scores[a] as number)).slice(0, count)
const twins = (a: Kind | null, b: Kind | null): boolean => a !== null && b !== null && a >> 1 === b >> 1 && a !== b
/** Share of the five that lie under stones which would not go down, counted without the rules. */
const found = ({ stones }: Line, family: Family, under: readonly number[]): number => under.filter((i) => !fits(stones[i] as Stone, family)).length / LOAVES

/** Goes along every line without hurry and lays a loaf under each stone that was chosen, then hauls the great rope. */
function walk(form: Form, choose: (line: Line, i: number) => readonly number[], pace = 4): Timed<Action>[] {
  let t = 0
  const along = form.lines.flatMap((line, i): Timed<Action>[] => {
    const under = choose(line, i)
    return line.stones.flatMap((_, stone): Timed<Action>[] => [
      ...(under.includes(stone) ? [{ t: (t += pace), a: { do: 'loaf', line: i, stone, on: true } as const }] : []),
      { t: (t += pace), a: { do: 'pass', line: i, stone } },
    ])
  })
  return [...along, { t: t + pace, a: { do: 'close' } }]
}
const best = (form: Form): Timed<Action>[] => walk(form, (line) => bestLine(line, form.family))

describe('aqueduct: the wall', () => {
  const lines = FAMILIES.flatMap((family) => SHIFTS.flatMap((kind) => range(300).map((seed) => ({ family, line: drawLine(createRng(seed).fork(kind), kind, family) }))))

  it('has five stones on every line that will not go down, with the mistakes that belong to the hour', () => {
    const table: Record<Shift, { feet: number; gone: number; plain: number; near: number }> = {
      day: { feet: 4, gone: 2, plain: 3, near: 0 },
      dusk: { feet: 5, gone: 1, plain: 1, near: 3 },
      night: { feet: 5, gone: 1, plain: 0, near: 4 },
    }
    for (const { family, line: { kind, stones } } of lines) {
      const should = table[kind]
      const wrong = stones.filter((stone) => !fits(stone, family))
      expect([stones.length, wrong.length]).toEqual([STONES, LOAVES])
      for (const stone of stones) {
        expect(stone.slip === null).toBe(fits(stone, family))
        expect(stone.top.length).toBe(family === 0 ? should.feet : 4)
        expect(stone.bed.length).toBe(stone.top.length)
      }
      expect(wrong.filter((s) => s.slip === 'gone').length).toBe(should.gone)
      expect(wrong.filter((s) => s.slip !== 'gone' && !s.near).length).toBe(should.plain)
      expect(wrong.filter((s) => s.near).length).toBe(should.near)
      // Another shoe and a changed pair share the rest, so neither can be left out of sight.
      const changed = wrong.filter((s) => s.slip === 'swap' || s.slip === 'twice').length
      expect(Math.abs(changed - wrong.filter((s) => s.slip === 'other').length)).toBeLessThanOrEqual(1)
    }
  })

  it('has look-alikes over a bare brick as often as over a mix-up and over what goes down', () => {
    const should: Record<Shift, number> = { day: 2 / 3, dusk: 3 / 4, night: 1 }
    for (const family of FAMILIES) {
      for (const kind of SHIFTS) {
        const some = lines.filter((x) => x.family === family && x.line.kind === kind).map(({ line }) => line.stones)
        const shares = [(s: Stone) => s.slip === 'gone', (s: Stone) => s.slip !== null && s.slip !== 'gone', (s: Stone) => s.slip === null].map((of) => some.map((stones) => mean(stones.filter(of).map((s) => Number(alike(s.top, family))))))
        for (const share of shares) expect(Math.abs(mean(share) - should[kind]), `${kind}, set ${family}`).toBeLessThan(0.08)
        // On one line it is never left to luck: the mix-ups have just as many, what goes down one more or less.
        expect(new Set(shares[1])).toEqual(new Set([should[kind]]))
        for (const share of shares[2] ?? []) expect(Math.abs(share - should[kind])).toBeLessThan(0.1)
      }
    }
  })

  it('says rightly what is wrong, and whether it lies between look-alikes', () => {
    for (const { family, line } of lines) {
      for (const stone of line.stones) {
        const at = amiss(stone, family)
        if (!at) {
          expect(stone.slip).toBeNull()
          continue
        }
        expect(at.below === null).toBe(stone.slip === 'gone')
        expect(twins(at.above, at.below)).toBe(stone.near)
        expect(at.tops.length > 1).toBe(stone.slip === 'swap')
        if (family === 0) for (const i of range(stone.top.length)) expect(stone.bed[i] === stone.top[i]).toBe(!at.beds.includes(i))
        else expect(stone.bed[at.beds[0] ?? -1]).toBe(at.below)
        if (stone.slip === 'other' && family === 1) expect(stone.top.includes(at.below as Kind), 'a guest has no door').toBe(false)
        if (stone.slip === 'twice') expect(stone.top.includes(at.below as Kind)).toBe(true)
      }
    }
  })

  it('looks the same all over: rows that go wrong are rows like the others', () => {
    const times = (row: Bed, kind: Kind): number => row.filter((k) => k === kind).length
    for (const { family, line } of lines) {
      for (const { top, bed, slip } of line.stones) {
        if (family === 0) {
          for (const row of [top, bed]) expect(row.every((k, i) => i === 0 || k !== row[i - 1]) && KINDS.every((k) => times(row, k) <= 2)).toBe(true)
        } else {
          expect(new Set(top).size, 'one shape twice').toBe(3)
          expect(bed.filter((k, i) => k === top[i]).length, 'never in the order of the doors').toBeLessThanOrEqual(2)
        }
        if (slip !== null && slip !== 'gone') expect([new Set(bed).size, alike(bed, family)]).toEqual([new Set(top).size, alike(top, family)])
      }
      const odd = line.stones.filter((s) => s.odd !== null)
      expect([odd.length, odd.filter((s) => s.slip !== null).length]).toEqual([6, 2])
    }
  })

  it('spreads the five so that no habit of the feet finds them, and every place is wrong equally often', () => {
    const at = range(STONES).map(() => 0)
    for (const { family, line } of lines) {
      const wrong = bestLine(line, family)
      for (const i of wrong) at[i] = (at[i] as number) + 1 / lines.length
      const row = range(STONES).map((i) => (wrong.includes(i) ? 'x' : '.')).join('')
      expect(row).not.toMatch(/x{3}|\.{6}/)
      for (const habit of HABITS) expect(habit.filter((i) => wrong.includes(i)).length).toBeLessThanOrEqual(3)
      for (const from of range(STONES - LOAVES + 1)) expect(wrong.filter((i) => i >= from && i < from + LOAVES).length, 'four of five neighbours').toBeLessThan(4)
    }
    expect(Math.min(...at)).toBeGreaterThan(0.29)
    expect(Math.max(...at)).toBeLessThan(0.38)
  })

  it('has exactly one way among 3,003 to lay five loaves that finds all five', () => {
    const ways = choices(range(STONES), LOAVES)
    expect(ways.length).toBe(3003)
    for (const { family, band } of EACH) {
      const form = deal(77 + band, band, family)
      const [line] = form.lines
      const finds = ways.map((way) => rules.read(form, walk({ ...form, lines: form.lines.slice(0, 1) }, () => way)).evidence[0]?.hits)
      expect(finds.filter((hits) => hits === LOAVES).length).toBe(1)
      expect(ways[finds.indexOf(LOAVES)]).toEqual(bestLine(line as Line, family))
      // Eleven of the ways are five neighbours and are not counted. The others find a third, as chance would have it.
      const counted = finds.filter((hits) => hits !== undefined)
      expect(counted.length).toBe(3003 - 11)
      expect(mean(counted) / LOAVES).toBeCloseTo(1 / 3, 2)
    }
  })

  it('is never dealt twice in the same way', () => {
    for (const { family, band } of EACH) {
      const forms = range(200).map((seed) => deal(seed, band, family))
      expect(new Set(forms.map((form) => JSON.stringify(form.lines))).size).toBe(200)
      expect(new Set(forms.map((form) => JSON.stringify(form.lines.map((line) => bestLine(line, family))))).size).toBe(200)
      expect(new Set(forms.map((form) => JSON.stringify(form.lesson))).size).toBe(200)
    }
  })

  it('keeps what was done by night for applications', () => {
    expect(BANDS.map((band) => programme({ band, free: false }))).toEqual([['day', 'day', 'dusk'], ['day', 'dusk', 'night'], ['dusk', 'night', 'night']])
    expect(BANDS.map((band) => programme({ band, free: true }))).toEqual([['day', 'day', 'dusk'], ['day', 'dusk', 'dusk'], ['dusk', 'dusk', 'dusk']])
    expect(rules.deal({ seed: 5, band: 3, family: 0, free: true }).lines.map((line) => line.kind)).toEqual(['dusk', 'dusk', 'dusk'])
    for (const { family, band } of EACH) {
      const form = deal(5, band, family)
      const { evidence } = rules.read(form, best(form))
      expect(evidence.map((e) => e.kept ?? false)).toEqual(form.lines.map(({ kind }) => kind === 'night'))
      expect(evidence.map((e) => [e.episode, e.level])).toEqual(form.lines.map(({ kind }, i) => [i, levelOf(kind)]))
    }
  })

  it('has feet that go into their own print and into no other, and are their own mirror image', () => {
    for (const foot of KINDS) for (const print of KINDS) expect(goesInto(foot, print), `${foot} into ${print}`).toBe(foot === print)
    for (const kind of KINDS) for (const outline of [footOf(kind), printOf(kind), sleeperOf(kind)]) for (const [x, y] of outline) expect(Math.min(...outline.map(([u, v]) => Math.hypot(u + x, v - y))), `${kind}`).toBeLessThan(0.002)
  })
})

describe('aqueduct: the short line by the road', () => {
  const lessons = FAMILIES.flatMap((family) => range(300).map((seed) => ({ family, sides: drawLesson(createRng(seed).fork('lesson'), family) })))

  it('shows every sort of mistake once on each side, and a look-alike only where it is shown', () => {
    for (const { family, sides } of lessons) {
      expect(sides.map((side) => side.length)).toEqual(range(SIDES).map(() => SHORT))
      sides.forEach((side, i) => {
        expect(side.map((s) => s.top), 'the stones stay while the beam turns').toEqual(sides[0]?.map((s) => s.top))
        const wrong = side.filter((s) => !fits(s, family))
        expect(wrong.map((s) => s.slip).toSorted()).toEqual(['gone', 'other', family === 0 ? 'swap' : 'twice'])
        expect(side.filter((s) => s.slip !== null)).toEqual(wrong)
        expect(wrong.filter((s) => s.near).length).toBe(i === 0 ? 1 : 0)
        const odd = side.filter((s) => s.odd !== null)
        expect(odd.map((s) => s.odd).toSorted()).toEqual([0, 1, 2])
        expect(odd.filter((s) => s.slip !== null).length, 'odd things do no harm where it is shown, and say nothing later').toBe(i === 0 ? 0 : 1)
      })
      const near = sides[0]?.find((s) => s.near)
      expect(near && amiss(near, family)).toMatchObject(SHOWN)
    }
  })

  it('has Ruler lay his third loaf where everything fits, before he finds the changed pair', () => {
    for (const { family, sides: [side = []] } of lessons) {
      const { where, first } = shown(side)
      expect(where.map((i) => side[i]?.slip)).toEqual(['other', 'gone', family === 0 ? 'swap' : 'twice'])
      expect(side[first]).toMatchObject({ slip: null, odd: null })
      const under = (list: readonly number[]): boolean[] => side.map((_, i) => list.includes(i))
      expect(spouts(side, under([where[0], where[1], first]))).toEqual([where[2]])
      expect(spouts(side, under(where))).toEqual([])
    }
  })

  it('ends as soon as somebody has shown that they know what is asked, and after three goes in any case', () => {
    const all: Slip[] = ['gone', 'other', 'swap']
    const two: Slip[] = ['gone', 'other']
    const others: Slip[] = ['other', 'swap']
    const one: Slip[] = ['gone']
    expect(understood([all])).toBe(true)
    expect(understood([two])).toBeNull()
    expect(understood([two, two])).toBeNull()
    expect(understood([one, [], all])).toBe(true)
    expect(understood([two, two, others]), 'two on every side, and each sort at least once').toBe(true)
    expect(understood([two, two, two]), 'the changed pair was never seen').toBe(false)
    expect(understood([two, one, others])).toBe(false)
  })

  /** Plays the goes of one practice. */
  function practise(form: Form, choose: (side: readonly Stone[]) => number[]): { ok: boolean; goes: number } {
    const goes: Slip[][] = []
    for (;;) {
      const side = form.lesson[goes.length + 1] as Stone[]
      const under = choose(side)
      goes.push(foundIn(side, side.map((_, i) => under.includes(i))))
      const ok = understood(goes)
      if (ok !== null) return { ok, goes: goes.length }
    }
  }

  /** The three that stand out most for somebody who knows what to look for, seen as clearly as they can. */
  const look = (side: readonly Stone[], eye: number, rng: Rng): number[] => highest(side.map((s) => rng.normal(standsOut(s, eye), 1)), SHORT_LOAVES, rng)

  it('is passed by whoever has understood, and by few who have not', () => {
    for (const family of FAMILIES) {
      const seen = range(700).map((i) => {
        const rng = createRng(i).fork(`practice ${family}`)
        const eye = eyeOf(present(drawPerson(rng), 'aqueduct', 0, rng.fork('day')))
        const form = deal(i, 2, family)
        const blind = rng.pick(['gone', 'other', family === 0 ? 'swap' : 'twice'] as const)
        return {
          eye,
          knows: practise(form, (side) => look(side, eye, rng)),
          lot: practise(form, () => rng.shuffle(range(SHORT)).slice(0, SHORT_LOAVES)).ok,
          half: practise(form, (side) => highest(side.map((s) => (s.slip === null || s.slip === blind ? 0 : 1)), SHORT_LOAVES, rng)).ok,
        }
      })
      const share = (of: (x: (typeof seen)[number]) => boolean): number => seen.filter(of).length / seen.length
      expect(share((x) => x.knows.ok)).toBeGreaterThan(0.95)
      expect(Math.abs(share((x) => x.knows.ok && x.knows.goes === 1) - 0.68)).toBeLessThan(0.06)
      // Somebody who sees less clearly than nineteen in twenty.
      const [careless, rng] = [quantile(seen.map((x) => x.eye), 0.05), createRng(`careless ${family}`)]
      expect(mean(range(700).map((i) => Number(practise(deal(i, 2, family), (side) => look(side, careless, rng)).ok)))).toBeGreaterThan(0.75)
      expect(share((x) => x.lot)).toBeLessThan(0.07)
      expect(Math.abs(share((x) => x.half) - 0.37), 'one sort of mistake is overlooked for ever').toBeLessThan(0.05)
    }
  })
})

describe('aqueduct: what hands can do', () => {
  const form = deal(3, 2, 0)
  const act = (s: State, ...actions: Action[]): State => actions.reduce((now, a, i) => rules.act(form, now, a, i), s)
  const loaf = (line: number, stone: number, on = true): Action => ({ do: 'loaf', line, stone, on })
  const start = rules.begin(form)

  it('lays five loaves a line and no more, and opens the next line with the fifth', () => {
    const four = act(start, loaf(0, 1), loaf(0, 3), loaf(0, 5), loaf(0, 7))
    expect(rules.act(form, four, loaf(1, 0), 9), 'the stairs are still barred').toBe(four)
    expect(rules.act(form, four, loaf(0, 1), 9), 'one lies there already').toBe(four)
    expect(rules.act(form, four, loaf(0, 2, false), 9), 'none lies there').toBe(four)
    expect(rules.act(form, four, loaf(0, STONES), 9), 'no such stone').toBe(four)
    const five = act(four, loaf(0, 9))
    expect([four.upTo, five.upTo]).toEqual([0, 1])
    expect(rules.act(form, five, loaf(0, 11), 9), 'the tray is empty').toBe(five)
    expect(act(five, loaf(0, 9, false), loaf(1, 0)).upTo, 'what is open stays open').toBe(1)
  })

  it('lets every loaf be moved until the great rope is hauled, and nothing afterwards', () => {
    const full = replay(rules, form, best(form).slice(0, -1))
    const wrong = bestLine(form.lines[0] as Line, 0)
    const right = range(STONES).find((i) => !wrong.includes(i)) as number
    const moved = act(full, loaf(0, wrong[0] as number, false), loaf(0, right))
    expect(moved.loaf[0]?.[right]).toBe(true)
    const short = act(full, loaf(0, wrong[0] as number, false))
    expect(rules.act(form, short, { do: 'close' }, 9), 'not with a loaf left on the tray').toBe(short)
    const closed = act(moved, { do: 'soup', gets: 1 }, { do: 'close' })
    expect(rules.over(form, closed)).toBe(true)
    for (const a of [loaf(0, right, false), { do: 'pass', line: 2, stone: 0 }, { do: 'words', line: 0 }, { do: 'soup', gets: 0 }, { do: 'close' }] as Action[]) expect(rules.act(form, closed, a, 9)).toBe(closed)
    expect(openJoints(form, closed)).toEqual([[wrong[0]], [], []])
  })

  it('notes a stone once, the soup once, and words once a line', () => {
    for (const a of [{ do: 'pass', line: 1, stone: 4 }, { do: 'soup', gets: 2 }, { do: 'words', line: 1 }] as Action[]) {
      const once = act(start, a)
      expect(once).not.toBe(start)
      expect(rules.act(form, once, a, 9)).toBe(once)
    }
    for (const a of [{ do: 'pass', line: 3, stone: 0 }, { do: 'soup', gets: 3 }, { do: 'soup', gets: 0.5 }, { do: 'words', line: 3 }] as Action[]) expect(rules.act(form, start, a, 9)).toBe(start)
    expect(rules.progress(form, replay(rules, form, best(form).slice(0, -1)))).toBeCloseTo(0.95, 6)
  })
})

describe('aqueduct: what is counted', () => {
  const [joints] = aqueduct.observables
  const guess = joints?.guess ?? 0
  const hits = (form: Form, record: readonly Timed<Action>[]): number[] => rules.read(form, record).evidence.map((e) => e.hits)

  it('gives best play every chance, on 500 walls a band and set of rules', () => {
    for (const { family, band } of EACH) {
      for (const seed of range(500)) {
        const form = deal(seed, band, family)
        const { evidence, flags } = rules.read(form, best(form))
        expect(flags).toEqual([])
        expect(evidence.map((e) => [e.hits, e.of])).toEqual([[5, 5], [5, 5], [5, 5]])
      }
    }
  })

  it('does not pay for thoughtless ways: chance earns the guess, and a third is what they get', () => {
    const rng = createRng('routines')
    const all = EACH.flatMap(({ family, band }) => range(150).flatMap((seed) => deal(seed, band, family).lines.map((line) => ({ family, band, line }))))
    const [known, fresh] = [all.filter((_, i) => i % 2 === 0), all.filter((_, i) => i % 2 === 1)]
    const earns = (choose: (x: (typeof all)[number]) => number[], list = all): number => mean(list.map((x) => found(x.line, x.family, choose(x))))
    const near = (share: number, should: number, by = 0.05): void => expect(Math.abs(share - should), `${share.toFixed(3)} instead of ${should}`).toBeLessThan(by)

    near(earns(() => rng.shuffle(range(STONES)).slice(0, LOAVES)), guess)
    near(earns(() => range(LOAVES)), guess)
    near(earns(() => [0, 3, 6, 9, 12]), guess)
    near(earns(({ line }) => highest(line.stones.map((s) => (s.odd === null ? 0 : 1)), LOAVES, rng)), guess)
    near(earns(({ line }) => highest(line.stones.map((s) => (s.odd === null ? 1 : 0)), LOAVES, rng)), guess)
    const often = range(STONES).map((i) => known.filter(({ family, line }) => !fits(line.stones[i] as Stone, family)).length)
    near(earns(() => highest(often, LOAVES, rng), fresh), 0.35, 0.03)

    // One row without the other, whatever somebody looks for in it. A bare brick is seen in the lower one, so that row is asked without the gaps.
    const looks: Array<(row: Bed, family: Family) => number> = [(r, f) => Number(alike(r, f)), (r) => new Set(r).size, ...KINDS.map((k) => (r: Bed) => r.filter((x) => x === k).length)]
    for (const row of ['top', 'bed'] as const) {
      const open = all.map(({ family, line }) => ({ family, stones: line.stones.filter((s) => row === 'top' || s.slip !== 'gone') }))
      const wrong = (family: Family, stones: readonly Stone[]): number => stones.filter((s) => !fits(s, family)).length
      const lot = mean(open.map(({ family, stones }) => (LOAVES * wrong(family, stones)) / stones.length))
      for (const look of looks) {
        for (const sign of [1, -1]) {
          const finds = mean(open.map(({ family, stones }) => wrong(family, highest(stones.map((s) => sign * look(s[row], family)), LOAVES, rng).map((i) => stones[i] as Stone))))
          near(finds / LOAVES, lot / LOAVES, 0.03)
        }
      }
    }

    // The rule of the other set finds nothing among sleepers. Among feet it overlooks every changed pair, which is what the practice is there for.
    const other = (family: Family, band: Band): number => earns(({ line }) => highest(line.stones.map((s) => (fits(s, family === 0 ? 1 : 0) ? 0 : 1)), LOAVES, rng), all.filter((x) => x.family === family && x.band === band))
    const bare = (family: Family, band: Band): number => earns(({ line }) => highest(line.stones.map((s) => (s.slip === 'gone' ? 1 : 0)), LOAVES, rng), all.filter((x) => x.family === family && x.band === band))
    BANDS.forEach((band, i) => {
      near(other(1, band), guess)
      near(other(0, band), [0.72, 0.69, 0.67][i] as number)
      for (const family of FAMILIES) near(bare(family, band), [0.5, 0.46, 0.43][i] as number)
    })
  })

  /** Hits, seconds and flags of one visit. */
  function visit(who: Presence, seed: number, band: Band, family: Family, rng: Rng): { hits: number; of: number; lines: number; flags: string[] } {
    const form = deal(seed, band, family)
    const record = aqueduct.policy(form, who, rng)
    const { evidence, flags } = rules.read(form, record)
    return { hits: evidence.reduce((sum, e) => sum + e.hits, 0), of: evidence.reduce((sum, e) => sum + e.of, 0), lines: record.findLast(({ a }) => a.do === 'pass' || a.do === 'loaf')?.t ?? 0, flags: flags.map((f) => f.id) }
  }

  it('lets people find what the research on inspection lets expect, and says the same again on another day by a third', () => {
    const should = { 1: 0.82, 2: 0.77, 3: 0.73 }
    for (const { family, band } of EACH) {
      const pairs = range(350).map((i) => {
        const rng = createRng(i).fork(`people ${band} ${family}`)
        const person = drawPerson(rng)
        return ['one', 'two'].map((day, k) => visit(present(person, 'aqueduct', 0, rng.fork(day)), 2 * i + k, band, family, rng.fork(`hands ${day}`)))
      })
      const [one, two] = [0, 1].map((k) => pairs.map((p) => (p[k]?.hits ?? 0) / (p[k]?.of || 1))) as [number[], number[]]
      expect(Math.abs(mean(one) - should[band]), `set ${family}, band ${band}: ${mean(one).toFixed(3)}`).toBeLessThan(0.025)
      const visits = pairs.flat()
      expect(visits.filter((v) => v.hits === 15).length / visits.length, 'the ceiling is out of reach for nearly everybody').toBeLessThan(0.12)
      expect(visits.filter((v) => v.flags.length > 0).length / visits.length, 'honest people are hardly ever left out').toBeLessThan(0.02)
      const [a, b] = [mean(one), mean(two)]
      const agree = mean(one.map((x, i) => (x - a) * ((two[i] as number) - b))) / Math.sqrt(mean(one.map((x) => (x - a) ** 2)) * mean(two.map((x) => (x - b) ** 2)))
      expect(agree).toBeGreaterThan(0.25)
      expect(agree).toBeLessThan(0.52)
    }
  })

  it('takes as long as it says, with the practice, the climbs, the soup and the water', () => {
    // Seconds without a decision: arriving, what Ruler shows, the first stairs, the last ones, the quiet part on the platform, and the wall coming down.
    const still = 7 + 60 + 12 + 11 + 30 + 45
    BANDS.forEach((band, b) => {
      const minutes = FAMILIES.map((family) => {
        // A go at the short line: nine stones of two metres looked at, three loaves, the rope, and most often no second go.
        const go = SHORT * ((family === 0 ? 4.2 : 5.2) + 0.7) + SHORT_LOAVES * 2.6 + 9
        const lines = range(200).map((i) => {
          const rng = createRng(i).fork(`minutes ${band} ${family}`)
          return visit(present(drawPerson(rng), 'aqueduct', 0, rng.fork('day')), i, band, family, rng.fork('hands')).lines
        })
        return (still + 1.4 * go + quantile(lines, 0.5)) / 60
      })
      expect(minutes[0], 'doors take about a minute longer').toBeLessThan((minutes[1] as number) - 0.5)
      expect(Math.abs(mean(minutes) - (aqueduct.minutes[b] as number)), `band ${band}: ${minutes.map((m) => m.toFixed(1)).join(', ')}`).toBeLessThan(1)
    })
  })

  it('shows the skill clearly and hardly minds which wall was dealt', () => {
    /** What thirty people of one skill earn on average on each of thirty walls, the same people and walls for every skill. */
    const on = (skill: number): number[] =>
      range(30).map((wall) =>
        mean(
          range(30).map((i) => {
            const rng = createRng(1000 * wall + i)
            const { hits: found, of } = visit({ ...present(averagePerson(), 'aqueduct', 0, rng), on: () => skill }, 977 * (wall + 1), 2, (wall % 2) as Family, rng)
            return found / of
          }),
        ),
      )
    const [low, middle, high] = [on(-1), on(0), on(1)]
    expect(mean(middle) - mean(low)).toBeGreaterThan(0.04)
    expect(mean(high) - mean(middle)).toBeGreaterThan(0.04)
    // Thirty people differ from thirty others by about .015 by luck alone, and the walls add nothing to it that could be seen.
    expect(Math.sqrt(mean(middle.map((x) => (x - mean(middle)) ** 2)))).toBeLessThan(0.025)
  })

  it('takes one chance for one slip, and none if it is put right', () => {
    for (const { family, band } of EACH) {
      const form = deal(61, band, family)
      const [line] = form.lines
      const wrong = bestLine(line as Line, family)
      const right = range(STONES).filter((i) => !wrong.includes(i))
      expect(hits(form, walk(form, (l, i) => (i === 0 ? [...wrong.slice(1), right[0] as number] : bestLine(l, family))))).toEqual([4, 5, 5])
      // A loaf put down by mistake and taken up again, then the right one.
      const record = best(form)
      const at = record.findIndex(({ a }) => a.do === 'loaf')
      const t = record[at]?.t ?? 0
      const slip = [true, false].map((on, k): Timed<Action> => ({ t: t - 2 + k, a: { do: 'loaf', line: 0, stone: right[3] as number, on } }))
      expect(hits(form, record.toSpliced(at, 0, ...slip))).toEqual([5, 5, 5])
    }
  })

  it('leaves out what cannot be read, and never counts it as a miss', () => {
    const form = deal(8, 2, 0)
    const id = (record: readonly Timed<Action>[]): string[] => rules.read(form, record).flags.map((f) => f.id)
    const record = best(form)
    const first = record.filter(({ a }) => 'line' in a && a.line === 0)

    expect(rules.read(form, [])).toMatchObject({ evidence: [], facts: [], measures: {} })
    expect(id([])).toEqual(['idle'])
    expect(id(first.filter(({ a }) => a.do === 'pass'))).toEqual(['idle'])
    // Left after the first line, and in the middle of the second.
    expect(hits(form, first)).toEqual([5])
    expect(id(first)).toEqual(['left-early'])
    expect(hits(form, record.slice(0, first.length + 8))).toEqual([5])
    // A line in less time than anybody needs to look at it: walking and laying are taken off first.
    const quick = walk(form, (line) => bestLine(line, 0), 1.6)
    expect(rules.read(form, quick).evidence).toEqual([])
    expect(id(quick)).toEqual(['too-fast'])
    expect(id(walk(form, (line) => bestLine(line, 0), 2.4))).toEqual([])
    // Five neighbours are never the five.
    const side = walk(form, (line, i) => (i === 1 ? [4, 5, 6, 7, 8] : bestLine(line, 0)))
    expect(rules.read(form, side).evidence.map((e) => e.episode)).toEqual([0, 2])
    expect(id(side)).toEqual(['unusual-pattern'])
  })

  it('counts a line that was read in words apart from one that was seen', () => {
    const form = deal(8, 2, 1)
    const [first, ...rest] = best(form)
    const { evidence } = rules.read(form, [{ t: 0, a: { do: 'words', line: 1 } }, first as Timed<Action>, ...rest])
    expect(evidence.map((e) => e.level)).toEqual([1, 5, 3])
    expect(SHIFTS.map((kind) => levelOf(kind, true))).toEqual([4, 5, 6])
    expect(joints?.start.difficulty.slice(3), 'the same start, until people have been measured').toEqual(joints?.start.difficulty.slice(0, 3))
  })
})

describe('aqueduct: what is told', () => {
  const [camel, lion, donkey, goat, duck, heron]: readonly Kind[] = KINDS
  const FEET = [camel, donkey, duck, heron] as Kind[]
  const sound: Stone = { top: FEET, bed: FEET, slip: null, near: false, odd: null }
  const wrong = (slip: Slip, near: boolean, top: readonly (Kind | undefined)[], bed: ReadonlyArray<Kind | null | undefined>): Stone => ({ ...sound, slip, near, top: top as Kind[], bed: bed as Bed })
  const gone = wrong('gone', false, FEET, [camel, null, duck, heron])
  const plain = wrong('other', false, FEET, [camel, donkey, duck, lion])
  const pair = wrong('swap', false, FEET, [donkey, camel, duck, heron])
  const alikeOther = wrong('other', true, [lion, goat, duck, heron], [camel, goat, duck, heron])
  const alikePair = wrong('swap', true, [camel, lion, duck, goat], [lion, camel, duck, goat])
  const line = (kind: Shift, from: number, ...list: Stone[]): Line => ({ kind, stones: range(STONES).map((i) => ((i - from) % 3 === 0 ? (list[(i - from) / 3] ?? sound) : sound)) })
  /** Wrong are 1, 4, 7, 10, 13 by day, 0, 3, 6, 9, 12 at dusk and 2, 5, 8, 11, 14 by night. */
  const wall: Form = { family: 0, lesson: [], lines: [line('day', 1, gone, gone, plain, pair, plain), line('dusk', 0, gone, plain, alikeOther, alikeOther, alikePair), line('night', 2, gone, alikeOther, alikeOther, alikePair, alikePair)] }
  const under = [[1, 4, 5, 7, 10], [0, 1, 2, 3, 6], [0, 2, 5, 8, 11]]

  it('says what the record says, on a wall worked out by hand', () => {
    const record = walk(wall, (_, i) => under[i] ?? [])
    const { evidence, facts, flags, measures, commitments } = rules.read(wall, record)
    expect(evidence).toEqual([
      { observable: 'aqueduct.joints', episode: 0, level: 1, hits: 4, of: 5 },
      { observable: 'aqueduct.joints', episode: 1, level: 2, hits: 3, of: 5 },
      { observable: 'aqueduct.joints', episode: 2, level: 3, hits: 4, of: 5, kept: true },
    ])
    expect([flags, commitments]).toEqual([[], []])
    // By day 4 of 5, at dusk the gap and the shoe of another animal, by night the gap: 7 of 8. Look-alikes: 1 of 3 and 3 of 4.
    expect(facts.map(({ id, facet, tone, count }) => ({ id, facet, tone, count }))).toEqual([
      { id: 'aqueduct.joints', facet: 'precision', tone: 'strong', count: { hits: 7, of: 8 } },
      { id: 'aqueduct.joints', facet: 'precision', tone: 'plain', count: { hits: 4, of: 7 } },
    ])
    expect(facts.map((f) => f.text)).toEqual([
      { en: 'In a long wall on animal feet, found 7 of 8 places where a shoe was missing or was plainly that of another animal.', fr: 'Dans un long mur posé sur des pieds d’animaux, a trouvé 7 endroits sur 8 où un soulier manquait ou était visiblement celui d’un autre animal.' },
      { en: 'In a long wall on animal feet, found 4 of 7 places where the shoe was that of an animal with almost the same foot.', fr: 'Dans un long mur posé sur des pieds d’animaux, a trouvé 4 endroits sur 7 où le soulier était celui d’un animal au pied presque pareil.' },
    ])
    // The first tells of something found, the second of something passed.
    expect(facts.map((f) => f.moment)).toEqual([
      {
        en: 'A wall that has to keep water in stands on animal feet, and under every foot lies its shoe. Under a heron’s foot lies the shoe of a lion. You lay a loaf of clay there before you walk on.',
        fr: 'Un mur qui doit retenir l’eau se tient sur des pieds d’animaux, et sous chaque pied il y a son soulier. Sous un pied de héron, il y a le soulier d’un lion. Vous y posez un pain d’argile avant de continuer.',
      },
      {
        en: 'A wall that has to keep water in stands on animal feet, and under every foot lies its shoe. Under a lion’s foot lies the shoe of a camel. You walk on. When the wall steps into its shoes, the water jumps out there.',
        fr: 'Un mur qui doit retenir l’eau se tient sur des pieds d’animaux, et sous chaque pied il y a son soulier. Sous un pied de lion, il y a le soulier d’un chameau. Vous continuez votre chemin. Quand le mur enfile ses souliers, c’est là que l’eau jaillit.',
      },
    ])
    // Twenty actions of four seconds a line; the first one starts the clock.
    expect(measures).toEqual({ 'line1.seconds': 76, 'line1.moved': 0, 'line1.back': 0, 'line2.seconds': 80, 'line2.moved': 0, 'line2.back': 0, 'line3.seconds': 80, 'line3.moved': 0, 'line3.back': 0, 'gone.plain': 1, 'other.plain': 0.67, 'other.near': 0.75, 'changed.plain': 1, 'changed.near': 0.33 })
  })

  it('tells how a loaf came to lie where it lies', () => {
    const loaf = (stone: number, on = true): Action => ({ do: 'loaf', line: 2, stone, on })
    /** Lines one and two done as they should be; on the third these loaves are laid on the way, and the rest happens after its last stone. */
    const scene = (onTheWay: readonly number[], ...after: Action[]): string => {
      const going = walk(wall, (l, i) => (i === 2 ? onTheWay : bestLine(l, 0))).slice(0, -1)
      const t = going.at(-1)?.t ?? 0
      return rules.read(wall, [...going, ...after.map((a, i) => ({ t: t + 5 * (i + 1), a })), { t: t + 60, a: { do: 'close' } }]).facts[1]?.moment?.en ?? ''
    }
    expect(scene([2, 5, 8, 11, 14])).toMatch(/lies the shoe of a \w+\. You lay a loaf of clay there before you walk on\.$/)
    expect(scene([2, 5, 8], loaf(11), loaf(0))).toMatch(/You have already walked past\. You turn round and lay a loaf of clay there\.$/)
    expect(scene([2, 5, 8, 14], loaf(11))).toBe('A wall that has to keep water in stands on animal feet, and under every foot lies its shoe. You have come to its end, and there is still clay on the tray. You go back and compare once more. The shoes of a camel and a lion have changed places. That is where you lay it.')
    expect(scene([2, 5, 8, 14], loaf(0), loaf(0, false), loaf(11))).toMatch(/You take a loaf of clay out from somewhere else and lay it here\.$/)
    // Given away again: that is what the scene tells, and what came of it.
    expect(scene([0, 1, 2, 3], loaf(11), loaf(11, false), loaf(12))).toMatch(/You have laid a loaf of clay there\. Now you take it out again\. When the wall steps into its shoes, the water jumps out there\.$/)
  })

  it('tells of something found and of something passed whenever a visit has both', () => {
    const met = new Set<string>()
    for (const { family, band } of EACH) {
      for (const i of range(120)) {
        const rng = createRng(i).fork(`tales ${band} ${family}`)
        const form = deal(i, band, family)
        const { facts, evidence } = rules.read(form, aqueduct.policy(form, present(drawPerson(rng), 'aqueduct', 0, rng.fork('day')), rng.fork('hands')))
        const whole = evidence.length === 3
        if (whole) expect(facts.map((f) => f.count?.of).reduce((a, b) => (a ?? 0) + (b ?? 0), 0), 'every stone in one count and in no other').toBe(15)
        for (const f of facts) {
          const text = f.moment
          if (!text) continue
          met.add(text.en)
          expect([...faults(text), ...otherNumbers(f.text), ...faults(f.text)]).toEqual([])
          expect(text.en).not.toMatch(/\d|\b(two|three|four|five|first|second|wrong|right|mistake)\b/i)
          expect(text.fr).not.toMatch(/\d|\b(deux|trois|quatre|cinq|faux|juste|erreur)\b/i)
          expect(text.en).toMatch(/\bYou\b/)
        }
        if (whole && band > 1) {
          expect(facts.length).toBe(2)
          expect(facts.every((f) => f.moment)).toBe(true)
        }
      }
    }
    expect(met.size, 'not everybody is told the same').toBeGreaterThan(100)
  })

  it('names the same thing by its animal for a reader and by its shape for whoever stands in front of it', () => {
    for (const family of FAMILIES) {
      for (const seed of range(60)) {
        for (const stone of drawLine(createRng(seed), SHIFTS[seed % 3] as Shift, family).stones) {
          for (const text of [story.named(stone, family), story.pointed(stone, family)]) {
            expect(text === null).toBe(stone.slip === null)
            if (text) expect(faults(text)).toEqual([])
          }
        }
      }
    }
    // Look-alikes stay close in words as well, and nobody has the same word as somebody else.
    const words = (family: Family, lang: 'en' | 'fr'): string[] => KINDS.map((k) => story.shapeOf(k, family)[lang])
    for (const family of FAMILIES) {
      for (const lang of ['en', 'fr'] as const) {
        const list = words(family, lang)
        expect(new Set(list).size).toBe(KINDS.length)
        for (const i of [0, 2, 4]) expect(list[i]?.split(' ').some((w) => list[i + 1]?.split(' ').includes(w)), `${list[i]} and ${list[i + 1]}`).toBe(true)
      }
    }
  })
})

describe('aqueduct: words', () => {
  afterAll(() => setLang('en'))

  it('are typed as they should be in both languages', () => {
    const { rules: _, policy: __, ...said } = aqueduct
    for (const { at, text } of [...textsIn(story), ...textsIn(said)]) expect([...faults(text), ...otherNumbers(text)], at).toEqual([])
  })

  it('leave nothing blank on the page, before, on the way and after the water has come', () => {
    const page = (form: Form, state: State, known: boolean): string =>
      renderToStaticMarkup(createElement(Plain, { form, state, act: () => state, clock: () => 0, tale: { house: { en: 'House', fr: 'Maison' }, role: { en: 'role', fr: 'rôle' }, act: 'middle', seed: 1 }, known, proven: () => {} }))
    for (const lang of ['en', 'fr'] as const) {
      setLang(lang)
      for (const { family, band } of EACH) {
        const form = deal(17, band, family)
        const begun = rules.begin(form)
        const done = replay(rules, form, best(form))
        const leaky = replay(rules, form, walk(form, (line, i) => bestLine(line, family).map((stone, k) => (k < i ? range(STONES).filter((x) => !bestLine(line, family).includes(x))[k] as number : stone))))
        for (const html of [page(form, begun, false), page(form, begun, true), page(form, done, true), page(form, leaky, true)]) {
          expect(html.replace(/<[^>]+>/g, ' ')).not.toMatch(/[{}!—]|undefined|NaN|\[object|&#x27;/)
        }
        const [tight, open] = [page(form, done, true), page(form, leaky, true)]
        expect(tight).not.toContain('class="spout"')
        expect(open.match(/class="spout"/g)?.length, 'one on the second line and two on the third').toBe(3)
      }
    }
  })
})
