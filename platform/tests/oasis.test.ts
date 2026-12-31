import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { spaced } from '@/i18n/text'
import type { Evidence } from '@/science/evidence'
import { averagePerson, drawPerson, present } from '@/science/people'
import type { FacetId } from '@/science/taxonomy'
import { replay, type Band, type Timed } from '@/stations/contract'
import { oasis } from '@/stations/oasis'
import { echo } from '@/stations/oasis/echo'
import { earned, fit, fits, flow, guestsIn, HABITS, held, HOLLOWS, LAST, LONGEST, MIDDLE, MOONS, morning, plantings, RIPENS, right, seated, start, theirs, todayOnly, wanted, WHATS, within, worth, type Choice, type Kind, type Life } from '@/stations/oasis/moons'
import { policy } from '@/stations/oasis/policy'
import { earnedInAll, programme, rules, type Action, type Form, type State } from '@/stations/oasis/rules'
import { FULL, guestsAt, lessonOf, passes, roadOf, sitting } from '@/stations/oasis/scene'
import { PARTIES, RULE } from '@/stations/oasis/story'
import { tell, type Seen } from '@/stations/oasis/telling'

const BANDS: readonly Band[] = [1, 2, 3]
const CELLS = [0, 1].flatMap((family) => BANDS.map((band) => ({ family, band })))
const deal = (seed: number, band: Band, family: number, free = false): Form => rules.deal({ seed, band, family, free })
/** Five hundred visits for every band and set of rules, the same for all tests. */
const DEALT = CELLS.map(({ family, band }) => ({ family, band, where: `set ${family + 1}, band ${band}`, forms: Array.from({ length: 500 }, (_, i) => deal(i + 1, band, family)) }))

const NUMBERS = Array.from({ length: HOLLOWS + 1 }, (_, n) => n)
const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0)
const average = (list: readonly number[]): number => sum(list) / list.length

/** Plays a visit: every number chosen in one way, and hands laid on what lies beside the path if `mends` says so. */
function visit(form: Form, choose: Choice, mends: (wrong: boolean) => boolean = (wrong) => wrong): Timed<Action>[] {
  const record: Timed<Action>[] = []
  let s = rules.begin(form)
  let t = 0
  const act = (a: Action): void => {
    const next = rules.act(form, s, a, (t += 10))
    if (next !== s) record.push({ t, a })
    s = next
  }
  for (const l of form.lives) {
    for (let moon = 0; moon < MOONS; moon++) {
      if (moon === 1) act({ do: 'pass' })
      if (moon === 1 && l.thing && mends(l.thing.wrong)) act({ do: 'mend', on: true })
      act({ do: 'plant', count: held(Math.round(choose(l, s))) })
      act({ do: 'moon' })
    }
  }
  return record
}

/** Plays a visit from written numbers, one list for each life. */
const written = (form: Form, numbers: ReadonlyArray<readonly number[]>, mends?: (wrong: boolean) => boolean): Timed<Action>[] => {
  let k = 0
  return visit(form, () => numbers.flat()[k++] as number, mends)
}

/** Where the record stands before the first night, and after each of them. */
const nightsOf = (record: readonly Timed<Action>[]): number[] => [0, ...record.flatMap(({ a }, i) => (a.do === 'moon' ? [i + 1] : []))]

const flagsOf = (form: Form, record: readonly Timed<Action>[]): string[] => rules.read(form, record).flags.map((f) => f.id)
function share(evidence: readonly Evidence[], id: string): number {
  const own = evidence.filter((e) => e.observable === id)
  return sum(own.map((e) => e.hits)) / sum(own.map((e) => e.of))
}

/*
 * Three lives worked out by hand. `right` is 6 plus the mouths of the moon in which the row is eaten, less what
 * hangs on the plait by then; `*` marks plantings in which the plait alone would have said something clearly else.
 *
 *            moon after       0   1   2   3   4   5   6   7   8   9  10  11
 * hollow     plait            7   8   5   3   6   6   6   6   6   6   6   6     three people, rows 4 0 1
 *            right            6*  3*  3   3*  3   3   3   3
 *            planted          6   3   3   3   3   3   3   3                     all three that tell fit
 * grows      plait            2   5   7   9   8   6   4   0   0   0   4   8     rows 6 5 5, a fourth person after moon 5
 *            right            0*  1*  3   4*  7   9*  9*  6*
 *            planted          2   1   2   0   1   4   8   8                     before the change ½ 1 0, after it 0 1 ½
 * shrinks    plait            6   5   3   3   4   6   5   7  10  11  12  12     rows 2 1 3, one of three leaves after moon 6
 *            right            6*  5   3*  4*  3   1   0*  0
 *            planted          4   5   2   4   5   3   3   2                     before the change ½ 1 1, after it 0
 */
const HOLLOW: Life = { kind: 'hollow', people: 3, plait: 7, way: [4, 0, 1], change: null, parties: [], thing: { what: 'skin', wrong: true } }
const GROWS: Life = { kind: 'grows', people: 3, plait: 2, way: [6, 5, 5], change: { after: 5, by: 1 }, parties: [], thing: null }
const SHRINKS: Life = { kind: 'shrinks', people: 3, plait: 6, way: [2, 1, 3], change: { after: 6, by: -1 }, parties: [], thing: { what: 'sheet', wrong: false } }
const WORKED: Form = { guests: false, lives: [HOLLOW, GROWS, SHRINKS] }
const PLANTED = [[6, 3, 3, 3, 3, 3, 3, 3], [2, 1, 2, 0, 1, 4, 8, 8], [4, 5, 2, 4, 5, 3, 3, 2]] as const
const PAIR: Life = { kind: 'pair', people: 2, plait: 6, way: [1, 0, 3], change: null, parties: [{ first: 6, rows: 2, count: 2 }], thing: null }

describe('the melon garden', () => {
  it('goes from moon to moon as it does by hand', () => {
    const plaits = [[7, 8, 5, 3, 6, 6, 6, 6, 6, 6, 6, 6], [2, 5, 7, 9, 8, 6, 4, 0, 0, 0, 4, 8], [6, 5, 3, 3, 4, 6, 5, 7, 10, 11, 12, 12]]
    const rights = [[6, 3, 3, 3, 3, 3, 3, 3], [0, 1, 3, 4, 7, 9, 9, 6], [6, 5, 3, 4, 3, 1, 0, 0]]
    const telling = [[0, 1, 3], [0, 1, 3, 5, 6, 7], [0, 2, 3, 6]]
    const own = [[4, 5, 6, 7, 8, 9, 10, 11], [4, 5, 6, 9, 10, 11], [4, 5, 6, 7, 10, 11]]
    WORKED.lives.forEach((l, i) => {
      const numbers = PLANTED[i] as readonly number[]
      let s = start(l)
      const plait = [s.plait]
      while (s.t < LAST) plait.push((s = flow(l, s, numbers[s.t] ?? 0)).plait)
      expect(plait, l.kind).toEqual(plaits[i])
      const all = plantings(l, numbers)
      expect(all.map((p) => p.right), l.kind).toEqual(rights[i])
      expect(all.flatMap((p, k) => (p.tells ? [k] : [])), l.kind).toEqual(telling[i])
      expect(theirs(l), l.kind).toEqual(own[i])
    })
  })

  it('has four rows of nine, eight plantings and eleven moons, and a plait of twelve at most', () => {
    expect([RIPENS, HOLLOWS, MOONS, LAST, LONGEST]).toEqual([4, 9, 8, 11, 12])
    // Hands reach its end and goats do not at five, six and seven melons, as the task says in both languages.
    expect(Array.from({ length: LONGEST + 1 }, (_, n) => n).filter(within)).toEqual([5, 6, 7])
    expect(RULE.map((x) => x.en).join(' ')).toMatch(/Four rows .* five, six or seven melons.* none to nine; .* eaten in the fourth moon/s)
    expect(RULE.map((x) => x.fr).join(' ')).toMatch(/Quatre rangs .* cinq, six ou sept melons.* de zéro à neuf ; .* mangé à la quatrième lune/s)
  })

  it('lets nobody eat what is not there, and nothing hang where there is no room', () => {
    const quiet = { ...HOLLOW, plait: 11, way: [5, 0, 0] as const }
    expect(morning(quiet, start(quiet))).toEqual({ ripe: 5, eaten: 3, guests: 0, empty: 0, spilled: 1, moved: 0 })
    expect(flow(quiet, start(quiet), 0).plait).toBe(12)
    const poor = { ...HOLLOW, plait: 1, way: [0, 0, 0] as const }
    expect(morning(poor, start(poor))).toEqual({ ripe: 0, eaten: 1, guests: 0, empty: 2, spilled: 0, moved: 0 })
    expect(flow(poor, start(poor), 0).plait).toBe(0)
    // Whoever comes in the night after the fifth moon has not eaten in it, and eats in the next.
    const fifth = { t: 4, plait: 6, way: [3, 3, 3] as const }
    expect(morning(GROWS, fifth)).toMatchObject({ eaten: 3, moved: 1 })
    expect(morning(GROWS, flow(GROWS, fifth, 3))).toMatchObject({ eaten: 4, moved: 0 })
    // Guests eat once, in two moons running, from the two rows they sat down at.
    expect([4, 5, 6, 7, 8].map((moon) => guestsIn(PAIR, moon))).toEqual([0, 0, 2, 2, 0])
  })

  it('gives a number what the plait will be worth in the moon in which the row is eaten', () => {
    let tried = 0
    for (const { family, band, forms } of DEALT) {
      const rng = createRng(`numbers ${family} ${band}`)
      for (const l of forms.slice(0, 40).flatMap((f) => f.lives)) {
        for (const p of plantings(l, Array.from({ length: MOONS }, () => rng.int(0, HOLLOWS)))) {
          // Nobody can count on somebody who has not come yet.
          if (l.change && p.look.t < l.change.after && l.change.after < p.look.t + RIPENS) continue
          const after = NUMBERS.map((n) => {
            let s = flow(l, p.look, n)
            for (let k = 1; k < RIPENS; k++) s = flow(l, s, 0)
            return s.plait
          })
          const best = Math.min(...after.map((n) => Math.abs(n - MIDDLE)))
          expect(Math.abs((after[p.right] as number) - MIDDLE)).toBe(best)
          if (wanted(l, p.look) === p.right) expect(NUMBERS.map((plants) => fit({ plants, right: p.right }))).toEqual(after.map(worth))
          for (const plants of NUMBERS) expect(fits({ plants, right: p.right })).toBe(Math.abs(plants - p.right) <= 1)
          tried++
        }
      }
    }
    expect(tried).toBeGreaterThan(4000)
  })

  it('leaves everybody all moons but the two that no planting could have saved', () => {
    for (const { forms } of DEALT) {
      for (const l of forms.slice(0, 100).flatMap((f) => f.lives)) {
        const after = l.change?.after ?? -9
        expect(theirs(l)).toEqual([4, 5, 6, 7, 8, 9, 10, 11].filter((moon) => moon !== after + 2 && moon !== after + 3))
      }
    }
  })
})

/** The table of the sheet: plait at the start, plait after three moons, whether somebody comes or goes, and parties as [first from, to, guests from, to]. */
const SHEET: Record<Kind, { level: number; plait: [number, number]; then: [number, number]; by: number; parties: Array<[number, number, number, number]> }> = {
  hollow: { level: 1, plait: [6, 7], then: [1, 3], by: 0, parties: [] },
  grows: { level: 2, plait: [1, 4], then: [8, 10], by: 1, parties: [] },
  shrinks: { level: 3, plait: [5, 7], then: [1, 4], by: -1, parties: [] },
  brimful: { level: 4, plait: [9, 11], then: [2, 4], by: 0, parties: [] },
  tide: { level: 5, plait: [9, 11], then: [1, 4], by: -1, parties: [] },
  guest: { level: 6, plait: [6, 7], then: [1, 3], by: 0, parties: [[6, 8, 1, 1]] },
  pair: { level: 7, plait: [5, 7], then: [2, 4], by: 0, parties: [[5, 8, 2, 2]] },
  relay: { level: 8, plait: [1, 4], then: [8, 10], by: 0, parties: [[5, 6, 1, 2], [8, 9, 2, 2]] },
  caravan: { level: 8, plait: [6, 7], then: [1, 3], by: 0, parties: [[5, 6, 1, 2], [8, 9, 1, 2]] },
  overlap: { level: 9, plait: [6, 7], then: [1, 3], by: 0, parties: [[5, 6, 1, 1], [6, 7, 1, 2], [9, 9, 2, 2]] },
  market: { level: 10, plait: [9, 11], then: [2, 4], by: 0, parties: [[5, 5, 1, 2], [6, 6, 1, 2], [8, 9, 2, 3]] },
}
const PEOPLE: Record<Band, [number, number]> = { 1: [2, 3], 2: [2, 4], 3: [3, 4] }
const KEPT: Kind[] = ['brimful', 'tide', 'overlap', 'market']

describe('the visits that are dealt', () => {
  const between = (n: number, [least, most]: readonly [number, number], what: string): void => {
    expect(n, what).toBeGreaterThanOrEqual(least)
    expect(n, what).toBeLessThanOrEqual(most)
  }

  it('hold three lives: the one that belongs to the band, and two others in either order', () => {
    expect(CELLS.map((cell) => programme({ ...cell, free: false }))).toEqual([
      ['hollow', 'grows', 'shrinks'], ['brimful', 'grows', 'shrinks'], ['tide', 'grows', 'shrinks'],
      ['guest', 'pair', 'relay'], ['overlap', 'pair', 'relay'], ['market', 'pair', 'relay'],
    ])
    for (const { family, band, where, forms } of DEALT) {
      const [first, ...later] = programme({ family, band, free: false })
      for (const form of forms) {
        expect(form.guests).toBe(family === 1)
        expect(form.lives[0]?.kind).toBe(first)
        expect(form.lives.slice(1).map((l) => l.kind).toSorted()).toEqual(later.toSorted())
      }
      between(forms.filter((f) => f.lives[1]?.kind === later[0]).length, [200, 300], where)
    }
  })

  it('stay within the table of the sheet', () => {
    for (const { band, forms } of DEALT) {
      for (const l of forms.flatMap((f) => f.lives)) {
        const { plait, then, by, parties } = SHEET[l.kind]
        between(l.people, by < 0 ? [3, Math.max(3, PEOPLE[band][1])] : PEOPLE[band], l.kind)
        between(l.plait, plait, l.kind)
        const early = [0, 1, 2].map((k) => l.plait + sum(l.way.slice(0, k + 1)) - (k + 1) * l.people)
        between(early[2] as number, then, `${l.kind} after three moons`)
        for (const n of early) between(n, [0, LONGEST - 1], `${l.kind} in the first moons`)
        expect(l.change?.by ?? 0).toBe(by)
        if (l.change) between(l.change.after, [5, 6], l.kind)
        expect(l.parties).toHaveLength(parties.length)
        l.parties.forEach((p, i) => {
          const [from, to, few, many] = parties[i] as [number, number, number, number]
          between(p.first, [from, to], l.kind)
          between(p.count, [few, many], l.kind)
          expect(p.rows).toBe(2)
        })
        // Two to five sit under the tree, and never more than four guests at one row.
        for (let t = 0; t <= MOONS; t++) between(seated(l, t), [2, 5], l.kind)
        for (let moon = 1; moon <= LAST; moon++) between(guestsIn(l, moon), [0, 5], l.kind)
      }
    }
  })

  it('start against the eye, can be put right, and reward no habit and no single number', () => {
    for (const { where, forms } of DEALT) {
      for (const form of forms.slice(0, 120)) {
        for (const l of form.lives) {
          expect(new Set(l.way).size, `${where}: three rows alike`).toBeGreaterThan(1)
          const first = wanted(l, start(l))
          between(first, [0, HOLLOWS], where)
          expect(Math.abs(first - l.people), `${where}: as many as eat would do`).toBeGreaterThanOrEqual(2)
          expect(earned(l, right).tells, where).toBeGreaterThanOrEqual(3)
          for (const [habit, choose] of Object.entries(HABITS)) {
            const { underway, reach } = earned(l, choose)
            expect(Math.max(underway, reach), `${where}, ${l.kind}: ${habit}`).toBeLessThanOrEqual(0.5)
          }
        }
        for (const [habit, choose] of [...Object.entries(HABITS), ...NUMBERS.map((n): [string, Choice] => [`always ${n}`, () => n])]) {
          const { underway, reach } = earnedInAll(form.lives, choose)
          expect(Math.max(underway, reach), `${where}: ${habit}`).toBeLessThanOrEqual(0.4)
        }
      }
    }
  })

  it('differ from one another', () => {
    for (const { where, forms } of DEALT) {
      const lives = forms.map((f) => f.lives.map(({ thing: _, ...l }) => JSON.stringify(l)))
      expect(new Set(lives.map((l) => l.join())).size, where).toBeGreaterThan(495)
      // Even the kind of life of which there are fewest is a different one most of the time.
      for (const at of [0, 1, 2]) expect(new Set(lives.map((l) => l[at])).size, where).toBeGreaterThanOrEqual(30)
    }
  })

  it('put two things beside the path, one out of order and one that somebody wants like that', () => {
    const forms = DEALT.flatMap((d) => d.forms)
    const places = [0, 0, 0]
    const wrong = Object.fromEntries(WHATS.map((what) => [what, 0])) as Record<string, number>
    for (const { lives } of forms) {
      const things = lives.flatMap((l) => (l.thing ? [l.thing] : []))
      expect(things.map((x) => x.wrong).toSorted()).toEqual([false, true])
      expect(new Set(things.map((x) => x.what)).size).toBe(2)
      lives.forEach((l, i) => l.thing?.wrong && (places[i] = (places[i] as number) + 1))
      for (const x of things) if (x.wrong) wrong[x.what] = (wrong[x.what] as number) + 1
    }
    for (const n of places) expect(n / forms.length).toBeCloseTo(1 / 3, 1)
    for (const n of Object.values(wrong)) expect(n / forms.length).toBeCloseTo(1 / 4, 1)
  })

  it('keep the hardest kinds for applications', () => {
    for (const { family, band } of CELLS) {
      const free = Array.from({ length: 20 }, (_, i) => deal(i + 1, band, family, true)).flatMap((f) => f.lives.map((l) => l.kind))
      expect(free.filter((kind) => KEPT.includes(kind))).toEqual([])
      const form = deal(3, band, family)
      const { evidence } = rules.read(form, visit(form, right))
      for (const e of evidence.filter((x) => x.observable !== 'oasis.need')) expect(e.kept ?? false, `${e.observable} ${e.episode}`).toBe(KEPT.includes(form.lives[e.episode]?.kind as Kind))
    }
  })
})

describe('ways to plant', () => {
  it('earn every chance when somebody counts all that is on its way', () => {
    for (const { family, band, where, forms } of DEALT) {
      // Two moons are lost to each surprise, and nobody is asked about them.
      const moons = 24 - 2 * programme({ family, band, free: false }).filter((kind) => SHEET[kind].by !== 0).length
      for (const form of forms) {
        const { evidence, facts, flags } = rules.read(form, visit(form, right))
        expect(flags).toEqual([])
        for (const e of evidence) expect(e.hits, `${where} ${e.observable}`).toBe(e.of)
        for (const [episode, l] of form.lives.entries()) {
          const of = (id: string): number => sum(evidence.filter((e) => e.episode === episode && e.observable === id).map((e) => e.of))
          expect(of('oasis.underway')).toBe(Math.min(4, earned(l, right).tells))
          expect(of('oasis.reach')).toBe(4)
          expect(of('oasis.need')).toBe(l.thing ? 1 : 0)
        }
        expect(facts.map((f) => [f.id, f.tone])).toEqual([['oasis.underway', 'strong'], ['oasis.reach', 'strong'], ['oasis.need', 'strong']])
        for (const { count } of facts) expect(count?.hits).toBe(count?.of)
        expect(facts[1]?.count?.of).toBe(moons)
      }
    }
  })

  it('earn about a quarter when the numbers are thrown like dice, and such a visit is mostly set aside', () => {
    for (const { family, band, where, forms } of DEALT) {
      const rng = createRng(`dice ${family} ${band}`)
      const dice: Choice = () => rng.int(0, HOLLOWS)
      const each = forms.map((f) => earnedInAll(f.lives, dice))
      for (const id of ['underway', 'reach'] as const) {
        const guess = oasis.observables.find((o) => o.id === `oasis.${id}`)?.guess as number
        expect(Math.abs(average(each.map((e) => e[id])) - guess), `${where} ${id}`).toBeLessThan(0.05)
      }
      const aside = forms.slice(0, 100).filter((f) => flagsOf(f, visit(f, dice)).includes('unusual-pattern')).length
      expect(aside, where).toBeGreaterThan(family === 0 ? 75 : 35)
    }
  })

  it('earn little without the skill, whatever the habit', () => {
    for (const { where, forms } of DEALT) {
      const all = forms.slice(0, 150)
      const mean = (choose: Choice): { underway: number; reach: number } => {
        const each = all.map((f) => earnedInAll(f.lives, choose))
        return { underway: average(each.map((e) => e.underway)), reach: average(each.map((e) => e.reach)) }
      }
      for (const [habit, choose] of Object.entries(HABITS)) {
        const { underway, reach } = mean(choose)
        expect(underway, `${where}: ${habit}`).toBeLessThan(0.3)
        expect(reach, `${where}: ${habit}`).toBeLessThan(0.36)
      }
      for (const n of NUMBERS) {
        const { underway, reach } = mean(() => n)
        expect(Math.max(underway, reach), `${where}: always ${n}`).toBeLessThan(0.3)
      }
      // Always two melons too many is not close enough.
      expect(mean((l, s) => right(l, s) + 2).underway, where).toBeLessThan(0.1)
    }
  })

  it('ask for no exact sum: a melon more or fewer costs nothing, and half a step at a time costs a quarter', () => {
    for (const { where, forms } of DEALT) {
      const all = forms.slice(0, 150)
      for (const by of [-1, 1]) {
        const each = all.map((f) => earnedInAll(f.lives, (l, s) => right(l, s) + by))
        expect(average(each.map((e) => e.underway)), where).toBeCloseTo(1, 6)
        expect(average(each.map((e) => e.reach)), where).toBeGreaterThan(0.85)
      }
      const careful = all.map((f) => earnedInAll(f.lives, (l, s) => l.people + (wanted(l, s) - l.people) / 2))
      expect(average(careful.map((e) => e.underway)), where).toBeGreaterThan(0.68)
      expect(average(careful.map((e) => e.reach)), where).toBeGreaterThan(0.65)
    }
  })

  it('ask for more in the second set of rules than in the first: guests have to be counted as well', () => {
    const forgets = DEALT.filter((d) => d.family === 1).map(({ forms }) => average(forms.slice(0, 150).map((f) => earnedInAll(f.lives, todayOnly).underway)))
    for (const each of forgets) expect(each).toBeLessThan(0.45)
    const first = DEALT.filter((d) => d.family === 0).map(({ forms }) => average(forms.slice(0, 150).map((f) => earnedInAll(f.lives, todayOnly).underway)))
    for (const each of first) expect(each).toBe(1)
  })

  it('are weighed in a reading exactly as in these sums', () => {
    for (const { forms } of DEALT) {
      for (const form of forms.slice(0, 25)) {
        for (const choose of [HABITS['as many as eat, and what the plait lacks'], HABITS['what the plait lacks'], todayOnly] as Choice[]) {
          const { evidence, flags } = rules.read(form, visit(form, choose))
          expect(flags).toEqual([])
          const { underway, reach } = earnedInAll(form.lives, choose)
          // A life with a change speaks in two parts, before it and after it, which are weighed evenly.
          if (!form.lives.some((l) => l.change)) expect(share(evidence, 'oasis.underway')).toBeCloseTo(underway, 2)
          expect(share(evidence, 'oasis.reach')).toBeCloseTo(reach, 2)
        }
      }
    }
  })
})

describe('skill and luck', () => {
  const SKILLS: readonly FacetId[] = ['systems', 'resources']
  /** What somebody of a given skill leaves in one visit; everything else about them is average. */
  function lived(form: Form, skill: number, seed: number): Evidence[] {
    const rng = createRng(seed)
    const who = { ...present(averagePerson(), 'oasis', 0, rng), on: (facet: FacetId) => (SKILLS.includes(facet) ? skill : 0) }
    return rules.read(form, policy(form, who, rng)).evidence.filter((e) => e.observable !== 'oasis.need')
  }

  it('people one deviation below, at and above the average differ clearly', () => {
    for (const family of [0, 1]) {
      const all = [-1, 0, 1].map((skill) => DEALT.filter((d) => d.family === family).flatMap(({ forms }) => forms.slice(0, 80).flatMap((form, i) => lived(form, skill, i))))
      const [low, middle, high] = all.map((evidence) => ({ underway: share(evidence, 'oasis.underway'), reach: share(evidence, 'oasis.reach') }))
      if (!low || !middle || !high) throw new Error('three were asked')
      expect(middle.underway - low.underway, `set ${family + 1}`).toBeGreaterThan(0.05)
      expect(high.underway - middle.underway, `set ${family + 1}`).toBeGreaterThan(0.18)
      expect(middle.reach - low.reach, `set ${family + 1}`).toBeGreaterThan(0.07)
      expect(high.reach - middle.reach, `set ${family + 1}`).toBeGreaterThan(0.15)
    }
  })

  it('it hardly matters which visit of a band is dealt', () => {
    for (const { where, forms } of DEALT) {
      const each = forms.slice(0, 20).map((form, k) => {
        const evidence = Array.from({ length: 20 }, (_, i) => lived(form, 0, 1000 * k + i)).flat()
        return sum(evidence.map((e) => e.hits)) / sum(evidence.map((e) => e.of))
      })
      expect(Math.sqrt(average(each.map((x) => (x - average(each)) ** 2))), where).toBeLessThan(0.07)
    }
  })

  it('hardly anybody who tries is set aside', () => {
    let aside = 0
    for (const { family, band, forms } of DEALT) {
      forms.slice(0, 100).forEach((form, i) => {
        const rng = createRng(`${family} ${band} ${i}`)
        const who = present(drawPerson(rng.fork('person')), 'oasis', 0, rng.fork('day'))
        if (flagsOf(form, policy(form, who, rng.fork('hands'))).length > 0) aside++
      })
    }
    expect(aside).toBeLessThan(0.03 * 600)
  })
})

describe('slips', () => {
  it('cost at most one chance of counting, and never more than half a life of the plait', () => {
    for (const { where, forms } of DEALT) {
      for (const form of forms.slice(0, 12)) {
        for (let at = 0; at < MOONS * form.lives.length; at++) {
          for (const slip of [0, HOLLOWS]) {
            let k = 0
            const { evidence } = rules.read(form, visit(form, (l, s) => (k++ === at ? slip : right(l, s))))
            const lost = (id: string): number => sum(evidence.filter((e) => e.observable === id).map((e) => e.of - e.hits))
            expect(lost('oasis.underway'), `${where}: ${slip} at ${at}`).toBeLessThanOrEqual(1.01)
            expect(lost('oasis.reach'), `${where}: ${slip} at ${at}`).toBeLessThanOrEqual(2)
          }
        }
      }
    }
  })

  it('of the barrow leave nothing behind once it stands where it should', () => {
    const plain = written(WORKED, PLANTED)
    const wavering = plain.flatMap((x): Timed<Action>[] => (x.a.do === 'plant' ? [{ t: x.t - 2, a: { do: 'plant', count: 9 } }, { t: x.t - 1, a: { do: 'plant', count: 0 } }, x] : [x]))
    expect(rules.read(WORKED, wavering)).toEqual(rules.read(WORKED, plain))
  })

  it('of the hands can be taken back as long as the life lasts', () => {
    const needOf = (...hands: Action[]): number => {
      const record = written(WORKED, PLANTED, () => false).flatMap((x): Timed<Action>[] => (x.a.do === 'pass' ? [x, ...hands.map((a, i) => ({ t: x.t + 1 + i, a }))] : [x]))
      return share(rules.read(WORKED, record).evidence, 'oasis.need')
    }
    expect(needOf()).toBe(0.5)
    expect(needOf({ do: 'mend', on: true }, { do: 'mend', on: false })).toBe(0.5)
    expect(needOf({ do: 'mend', on: true }, { do: 'mend', on: false }, { do: 'mend', on: true })).toBe(0.5)
  })

  it('that nothing can come of are not even noted', () => {
    const begin = rules.begin(WORKED)
    const same = (from: State, ...list: Action[]): void => {
      for (const a of list) expect(rules.act(WORKED, from, a, 1), JSON.stringify(a)).toBe(from)
    }
    same(begin, { do: 'plant', count: 0 }, { do: 'plant', count: -1 }, { do: 'plant', count: 10 }, { do: 'plant', count: 2.5 }, { do: 'mend', on: false }, { do: 'roll', row: 4 }, { do: 'roll', row: -1 })
    const passed = rules.act(WORKED, begin, { do: 'pass' }, 1)
    expect(passed).not.toBe(begin)
    same(passed, { do: 'pass' })
    same(rules.act(WORKED, begin, { do: 'roll', row: 2 }, 1), { do: 'roll', row: 2 })
    // Nothing lies beside the path in the second life, and nothing can be done after the third.
    const record = written(WORKED, PLANTED)
    const second = replay(rules, WORKED, record.slice(0, nightsOf(record)[MOONS]))
    expect(second).toMatchObject({ life: 1, t: 0, plait: GROWS.plait, plants: 0 })
    same(second, { do: 'pass' }, { do: 'mend', on: true })
    const end = replay(rules, WORKED, record)
    expect(rules.over(WORKED, end)).toBe(true)
    same(end, { do: 'plant', count: 3 }, { do: 'moon' }, { do: 'pass' }, { do: 'mend', on: true }, { do: 'roll', row: 1 })
  })
})

describe('what is left of a visit', () => {
  const record = written(WORKED, PLANTED)
  /** The record as it stands once so many nights have passed. */
  const after = (nights: number): Timed<Action>[] => record.slice(0, nightsOf(record)[nights])

  it('is what one finds by hand', () => {
    const { evidence, flags, measures } = rules.read(WORKED, record)
    expect(flags).toEqual([])
    expect(evidence).toEqual([
      { observable: 'oasis.underway', episode: 0, level: 1, hits: 3, of: 3, moments: ['first'] },
      { observable: 'oasis.reach', episode: 0, level: 1, hits: 4, of: 4, moments: ['first'] },
      { observable: 'oasis.need', episode: 0, level: 1, hits: 1, of: 1 },
      { observable: 'oasis.underway', episode: 1, level: 2, hits: 1, of: 3 },
      { observable: 'oasis.underway', episode: 1, level: 2, hits: 1, of: 1, moments: ['after'] },
      // Five moons within reach and one a melon beyond: 4 × 5.5 / 6.
      { observable: 'oasis.reach', episode: 1, level: 2, hits: 3.67, of: 4 },
      { observable: 'oasis.underway', episode: 2, level: 3, hits: 1, of: 2 },
      { observable: 'oasis.underway', episode: 2, level: 3, hits: 0, of: 2, moments: ['after'] },
      // One far beyond, and five a melon beyond: 4 × 2.5 / 6.
      { observable: 'oasis.reach', episode: 2, level: 3, hits: 1.67, of: 4 },
      { observable: 'oasis.need', episode: 2, level: 1, hits: 1, of: 1 },
    ])
    // Around 5.5 melons, by the root of 6/8 and of 38/8. Best play would have cost 0, 12 and 7.
    expect(measures).toMatchObject({ 'life1.swing': 0, 'life1.cost': 0, 'life2.swing': 0.87, 'life2.cost': -1, 'life3.swing': 2.18, 'life3.cost': 19 })
  })

  it('says how much of a gap somebody closes at a time, and how they weigh what is growing against what hangs there', () => {
    const near = (n: number | undefined, middle: number, by: number, what: string): void => expect(Math.abs((n as number) - middle), what).toBeLessThan(by)
    for (const { where, forms } of DEALT) {
      for (const form of forms.slice(0, 25)) {
        const of = (choose: Choice): Record<string, number> => rules.read(form, visit(form, choose)).measures
        // All of it at once, and a melon in a row for as much as one on the plait. A row cannot be emptier than empty, which costs a little.
        near(of(right).closes, 0.95, 0.07, `${where}: counts`)
        near(of(right).weighs, 1, 0.05, `${where}: counts`)
        // Nothing for what is growing.
        near(of(HABITS['as many as eat, and what the plait lacks'] as Choice).weighs, 0, 0.2, `${where}: forgets the rows`)
        near(of(HABITS['as many as eat, and a third of what it lacks'] as Choice).closes, 0.38, 0.2, `${where}: goes slowly`)
      }
    }
  })

  it('takes an eye for what is out of order, and neither busy nor idle hands', () => {
    const need = (mends: (wrong: boolean) => boolean): number => share(rules.read(WORKED, written(WORKED, PLANTED, mends)).evidence, 'oasis.need')
    expect(need((wrong) => wrong)).toBe(1)
    expect(need(() => true)).toBe(0.5)
    expect(need(() => false)).toBe(0.5)
    expect(need((wrong) => !wrong)).toBe(0)
    // What nobody came past says nothing.
    const { evidence, facts } = rules.read(WORKED, record.filter(({ a }) => a.do !== 'pass' && a.do !== 'mend'))
    expect(evidence.filter((e) => e.observable === 'oasis.need')).toEqual([])
    expect(facts.map((f) => f.id)).toEqual(['oasis.underway', 'oasis.reach'])
  })

  it('leaves out what was not reached, and never counts it as a miss', () => {
    const left = (nights: number): Array<[string, number, number]> => rules.read(WORKED, after(nights)).evidence.map((e) => [e.observable, e.episode, e.of])
    expect(left(3)).toEqual([])
    expect(left(5)).toEqual([['oasis.underway', 0, 3]])
    const first: Array<[string, number, number]> = [['oasis.underway', 0, 3], ['oasis.reach', 0, 4], ['oasis.need', 0, 1]]
    expect(left(8)).toEqual(first)
    expect(left(11)).toEqual(first)
    expect(left(12)).toEqual([...first, ['oasis.underway', 1, 3]])
    const { flags, facts } = rules.read(WORKED, after(12))
    expect(flags).toEqual([{ id: 'left-early', text: { en: 'Left after 1 of 3 lives.', fr: 'Départ après 1 vie sur 3.' } }])
    expect(facts.map((f) => f.count)).toEqual([{ hits: 4, of: 6 }, { hits: 8, of: 8 }, { hits: 1, of: 1 }])
    expect(rules.read(WORKED, [])).toMatchObject({ evidence: [], facts: [], measures: {} })
    expect(rules.progress(WORKED, replay(rules, WORKED, after(12)))).toBeCloseTo(12 / 24, 9)
  })

  it('counts nothing where nothing was planted', () => {
    const idle = written(WORKED, [PLANTED[0], [0, 0, 0, 0, 0, 0, 0, 0], PLANTED[2]])
    const { evidence, flags } = rules.read(WORKED, idle)
    expect(new Set(evidence.map((e) => e.episode))).toEqual(new Set([0, 2]))
    expect(flags.map((f) => [f.id, f.text.en])).toEqual([['idle', 'Nothing was planted in 1 of 3 lives, so nothing is counted there.']])
    expect(rules.read(WORKED, visit(WORKED, () => 0))).toMatchObject({ evidence: [], facts: [] })
  })

  it('counts nothing of a visit in which a fifth of the numbers lies beyond anything called for', () => {
    // Nine and none in turn: too many where little is missing, and none where much is.
    const wild = visit(WORKED, (_, s) => (s.t % 2 === 0 ? 9 : 0))
    const { evidence, facts, flags, measures } = rules.read(WORKED, wild)
    expect(evidence).toEqual([])
    expect(facts).toEqual([])
    expect(flags.map((f) => f.id)).toEqual(['unusual-pattern'])
    expect(flags[0]?.text.en).toMatch(/^\d+ of 24 plantings were above or below anything/)
    expect(measures['life1.swing']).toBeGreaterThan(0)
    // Planting only what the plait lacks is no good idea, but it is one.
    expect(flagsOf(WORKED, visit(WORKED, HABITS['what the plait lacks'] as Choice))).toEqual([])
  })

  it('remarks on nights that follow each other at once, and scores no haste', () => {
    const calm = visit(WORKED, (_, s) => (s.t === 0 ? 5 : s.t === 2 ? 3 : 0))
    let t = 0
    const hasty = calm.map(({ a }) => ({ t: (t += 1.5), a }))
    expect(flagsOf(WORKED, calm)).not.toContain('too-fast')
    expect(flagsOf(WORKED, hasty)).toContain('too-fast')
    expect(rules.read(WORKED, hasty).evidence).toEqual(rules.read(WORKED, calm).evidence)
    // Whoever pushes the barrow every time may be as quick as they like.
    t = 0
    expect(flagsOf(WORKED, record.map(({ a }) => ({ t: (t += 1.5), a })))).toEqual([])
  })

  it('marks the first life, what follows a change, and nothing else', () => {
    for (const { forms } of DEALT) {
      for (const form of forms.slice(0, 40)) {
        for (const e of rules.read(form, visit(form, todayOnly)).evidence) {
          const l = form.lives[e.episode] as Life
          if (e.observable === 'oasis.need') expect(e.moments).toBeUndefined()
          else expect(e.moments?.includes('first') ?? false).toBe(e.episode === 0)
          if (e.moments?.includes('after')) expect([e.observable, l.change === null]).toEqual(['oasis.underway', false])
          if (e.observable !== 'oasis.need') expect(e.level).toBe(SHEET[l.kind].level)
        }
      }
    }
  })
})

describe('what is told', () => {
  it('is what the record says, with a scene of what worked and one of what did not', () => {
    const { facts } = rules.read(WORKED, written(WORKED, PLANTED))
    expect(facts.map(({ id, facet, tone, count }) => [id, facet, tone, count])).toEqual([
      ['oasis.underway', 'systems', 'plain', { hits: 6, of: 13 }],
      ['oasis.reach', 'resources', 'plain', { hits: 13, of: 20 }],
      ['oasis.need', 'initiative', 'strong', { hits: 2, of: 2 }],
    ])
    expect(facts.map((f) => f.text.en)).toEqual([
      'Planted what would be needed four moons later, give or take one melon, in 6 of 13 plantings that depended on what was already on its way.',
      'Kept a village’s spare melons within reach of its people and out of reach of its goats in 13 of 20 moons.',
      'Put right the one thing beside the path that was out of order, without being asked, and left alone the one that only looked odd.',
    ])
    expect(facts.map((f) => f.text.fr)).toEqual([
      'A planté ce qu’il faudrait quatre lunes plus tard, à un melon près, dans 6 plantations sur 13 où comptait ce qui était déjà en route.',
      'A gardé les melons en réserve d’un village à portée des gens et hors de portée des chèvres pendant 13 lunes sur 20.',
      'A remis en ordre, sans qu’on le lui demande, la seule chose qui n’allait pas au bord du chemin, et n’a pas touché à celle qui paraissait seulement étrange.',
    ])
    // The fourth planting of the second life: three melons on the plait, fifteen on their way, nine to be eaten, and three more planted.
    expect(facts[0]?.moment?.en).toBe('A village hangs its spare melons from a tree on a plait. There are so few of them that people climb on stools to reach it. In the rows that will be ripe next, more is growing than will be eaten. You put a few plants into the bare row and let a moon pass.')
    expect(facts[1]?.moment?.en).toContain('hangs too high')
    expect(facts[2]?.moment?.en).toBe('A waterskin hangs on a post beside the path. Its stopper dangles beside it, and it drips into the sand. You put the stopper in.')
  })

  it('names what was done with both things beside the path', () => {
    const said = (mends: (wrong: boolean) => boolean): string | undefined => rules.read(WORKED, written(WORKED, PLANTED, mends)).facts.find((f) => f.id === 'oasis.need')?.text.en
    expect(said(() => true)).toBe('Put right the one thing beside the path that was out of order, without being asked, and changed the one that only looked odd.')
    expect(said(() => false)).toBe('Did not touch the one thing beside the path that was out of order, and left alone the one that only looked odd.')
    expect(said((wrong) => !wrong)).toBe('Did not touch the one thing beside the path that was out of order, and changed the one that only looked odd.')
  })

  it('goes with the tone of its count, holds no number, and gives every whole visit two scenes', () => {
    const worked = ['with both feet on the ground', 'only hands can reach it', 'the goats underneath do not']
    let told = 0
    for (const { family, band, forms } of DEALT) {
      forms.slice(0, 80).forEach((form, i) => {
        const rng = createRng(`told ${family} ${band} ${i}`)
        const { facts, flags } = rules.read(form, policy(form, present(drawPerson(rng.fork('person')), 'oasis', 0, rng.fork('day')), rng.fork('hands')))
        if (flags.length > 0) return
        const scenes = facts.flatMap((f) => f.moment ?? [])
        expect(scenes.length).toBeGreaterThanOrEqual(2)
        for (const { en, fr } of scenes) {
          expect(en).not.toMatch(/\d|\b(two|three|four|five|six|seven|eight|nine)\b/)
          // Both feet on the ground are « les deux pieds par terre ».
          expect(fr.replaceAll('deux pieds', '')).not.toMatch(/\d|\b(deux|trois|quatre|cinq|six|sept|huit|neuf)\b/)
        }
        const reach = facts.find((f) => f.id === 'oasis.reach')
        const good = worked.some((x) => reach?.moment?.en.includes(x))
        if (reach?.tone !== 'plain') expect(good, `${reach?.count?.hits} of ${reach?.count?.of}`).toBe(reach?.tone === 'strong')
        told++
      })
    }
    expect(told).toBeGreaterThan(440)
  })

  it('tells of a guest, a newcomer and somebody who leaves only where the news explains the number', () => {
    /** One planting that tells, after another one of `before` plants. */
    const scene = (life: Life, t: number, before: number, plants: number): string => {
      const planted = [...Array.from({ length: t }, () => before), plants]
      const p = plantings(life, planted)[t]
      if (!p) throw new Error('there is no such planting')
      return tell([{ life, told: [{ ...p, tells: true }], planted, plait: [], moons: [], thing: null }])[0]?.moment?.en ?? ''
    }
    const many = { ...PAIR, plait: 4 }
    expect(scene(many, 2, 2, right(many, flow(many, flow(many, start(many), 2), 2)))).toMatch(/^Guests come up the road\..*You plant more melons than in the moon before\.$/)
    expect(scene(many, 2, 2, 2)).toMatch(/^Guests come up the road\..*You plant as many melons as in the moon before\.$/)
    // Three rows for three people are three melons short for four, and three too many for two.
    const steady: Life = { ...GROWS, plait: 6, way: [3, 3, 3] }
    expect(scene(steady, 4, 3, 7)).toMatch(/^In the night somebody has come to stay.*You plant more melons than in the moon before\.$/)
    expect(scene({ ...steady, change: { after: 4, by: -1 } }, 4, 3, 0)).toMatch(/^In the night somebody has moved away.*You plant fewer melons than in the moon before\.$/)
    // Fewer plants after somebody has come may have a reason that lies in the rows, so the rows are told.
    expect(scene(steady, 4, 5, 0)).toMatch(/^A village hangs its spare melons/)
  })

  it('has a scene for every way a plait can hang', () => {
    const hung = (plait: readonly number[], planted: readonly number[], moon: number): string | undefined =>
      tell([{ life: HOLLOW, told: [], planted, plait, moons: [moon], thing: null } satisfies Seen])[0]?.moment?.en
    const six = [3, 3, 3, 3, 3, 3, 3, 3]
    expect(hung([6, 5, 4, 3, 6], six, 4)).toContain('Then a row that you planted rolls down to them')
    expect(hung([6, 7, 8, 9, 7], six, 4)).toContain('its end is back where only hands can reach it')
    expect(hung([6, 6, 6, 6, 6], six, 4)).toContain('the goats underneath do not')
    expect(hung([6, 5, 4, 3, 3], six, 4)).toContain('hangs too high')
    expect(hung([6, 5, 4, 1, 0], [0, 0, 0, 0], 4)).toContain('goes home with an empty bowl')
    expect(hung([6, 7, 8, 9, 9], six, 4)).toContain('hangs down to the goats')
  })
})

describe('the practice', () => {
  const lessons = [false, true].map(lessonOf)
  const proofs = lessons.map(({ tries }) => tries.map((l) => NUMBERS.filter((n) => passes(l, n))))

  it('is proven by next to nothing first, and by a good handful then, so that no single number does for both', () => {
    expect(proofs).toEqual([[[0, 1], [4, 5, 6]], [[0, 1], [5, 6, 7]]])
    for (const { tries } of lessons) for (const l of tries) expect(passes(l, right(l, start(l)))).toBe(true)
    // Each way of forgetting something fails one of the two: as many as eat, the missing ones alone, a full row, nothing, no guests.
    const [, [first, second]] = lessons.map((x) => x.tries) as [unknown, readonly [Life, Life]]
    const ways: Choice[] = [(l, s) => seated(l, s.t) + guestsIn(l, s.t + RIPENS), (_, s) => held(MIDDLE - s.plait), () => HOLLOWS, () => 0]
    for (const way of ways) expect([first, second].every((l) => passes(l, way(l, start(l))))).toBe(false)
  })

  it('lets luck through one time in four, with three misses in all', () => {
    for (const [first, second] of proofs) {
      const [a, b] = [(first as number[]).length / 10, (second as number[]).length / 10]
      const ways = [0, 1, 2].flatMap((misses) => Array.from({ length: misses + 1 }, (_, i) => (1 - a) ** i * (1 - b) ** (misses - i)))
      expect(a * b * sum(ways)).toBeCloseTo(0.25, 2)
    }
  })

  it('begins with a full row, which brings the goats, and holds nothing else that anybody could learn from', () => {
    for (const { shown, tries } of lessons) {
      const last = sitting(shown, FULL).at(-1)
      expect([shown.plait, last?.t, last?.plait]).toEqual([3, 4, 9])
      expect(tries.map((l) => l.plait)).toEqual([9, 4])
      for (const l of [shown, ...tries]) expect(l.way).toEqual([l.people, l.people, l.people])
    }
  })
})

describe('the road and the scribe', () => {
  it('give every party a name of its own, and keep it', () => {
    for (let seed = 1; seed < 40; seed++) {
      for (const life of [-1, 0, 1, 2]) {
        expect(roadOf(seed, life)).toEqual(roadOf(seed, life))
        expect(roadOf(seed, life).toSorted()).toEqual(PARTIES.map((_, i) => i))
      }
    }
    for (const kind of Object.values(SHEET)) expect(kind.parties.length).toBeLessThanOrEqual(PARTIES.length)
    const both: Life = { ...PAIR, parties: [{ first: 5, rows: 2, count: 1 }, { first: 6, rows: 2, count: 2 }] }
    expect(guestsAt(both, 4, [0, 1, 2])).toBeNull()
    expect(guestsAt(both, 5, [0, 1, 2])).toEqual({ en: 'a singer', fr: 'quelqu’un de la chorale' })
    expect(guestsAt(both, 6, [0, 1, 2])).toEqual({ en: 'a singer and 2 wedding guests', fr: 'quelqu’un de la chorale et 2 convives de la noce' })
    expect(guestsAt(both, 7, [2, 0, 1])).toEqual({ en: '2 singers', fr: '2 choristes' })
  })

  it('remember where the small hard melon came to lie, in lines of the same length', () => {
    expect(echo.of([{ do: 'moon' }, { do: 'plant', count: 3 }])).toBeNull()
    expect(echo.of([{ do: 'roll', row: 1 }, { do: 'moon' }, { do: 'roll', row: 3 }, { do: 'moon' }])).toBe(3)
    expect(echo.values).toHaveLength(RIPENS)
    for (const language of ['en', 'fr'] as const) {
      const long = (x: string): number => spaced(language, x).length
      for (const x of echo.values) expect(Math.abs(long(echo.line[language].replace('{x}', x[language])) / long(echo.plain[language]) - 1), x[language]).toBeLessThan(0.1)
    }
  })

  it('promise what the visits hold', () => {
    for (const band of BANDS) {
      const promised = oasis.yields(band)
      const of = (id: string): number => sum(promised.filter((y) => y.observable === id).map((y) => y.of))
      expect(['oasis.underway', 'oasis.reach', 'oasis.need'].map(of)).toEqual([12, 12, 2])
      expect(promised.filter((y) => y.observable === 'oasis.reach').map((y) => y.level)).toEqual(programme({ band, family: 0, free: false }).map((kind) => SHEET[kind].level))
    }
  })
})
