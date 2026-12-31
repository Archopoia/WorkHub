import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createRng, type Rng } from '@/core/rng'
import { setLang, trBoth, type Lang, type Text } from '@/i18n/text'
import type { Count, Reading } from '@/science/evidence'
import { averagePerson, present } from '@/science/people'
import type { Band, Deal, Timed } from '@/stations/contract'
import { tales } from '@/stations/tales'
import { Plain } from '@/stations/tales/Plain'
import { evenPeople, evenThings, HASTE, KINDS, LAMPS, other, rules, SHOWN, SIDES, VIEWS, type Action, type Both, type Form, type Kind, type Person, type Side, type State, type Thing, type View } from '@/stations/tales/rules'
import { amiss, castOf, fromBehind, fromRope, PRACTICE, proofOf, reach, roundOf, walkOn, whenAsked, whose, withHand, type Practice, type Somebody } from '@/stations/tales/scene'
import * as story from '@/stations/tales/story'
import { tell, type Found, type Met } from '@/stations/tales/telling'

const BANDS: readonly Band[] = [1, 2, 3]
const SETS = [0, 1] as const

const dealt = new Map<string, Form>()
/** Every form is drawn once, however many tests look at it. */
function deal(d: Deal): Form {
  const key = JSON.stringify(d)
  const form = dealt.get(key) ?? rules.deal(d)
  dealt.set(key, form)
  return form
}
const deals = (n: number, bands = BANDS): Deal[] => bands.flatMap((band) => SETS.flatMap((family) => Array.from({ length: n }, (_, seed) => ({ seed, band, family, free: false }))))

const timed = (actions: readonly Action[], every = 9): Timed<Action>[] => actions.map((a, i) => ({ t: (i + 1) * every, a }))
const read = (form: Form, actions: readonly Action[]): Reading => rules.read(form, timed(actions))
const run = (form: Form, actions: readonly Action[]): State => actions.reduce((s, a) => rules.act(form, s, a, 0), rules.begin(form))

interface Here {
  lamp: number
  side: Side
  rng: Rng
  /** Heads or tails, tossed once for every lamp. */
  heads: boolean
}
/** A way of going round the camp: who gets a hand, and which thing is moved. */
type Hands = (p: Person, here: Here) => boolean
type Tidies = (t: Thing, here: Omit<Here, 'side'>) => boolean

function visit(form: Form, hands: Hands, tidies: Tidies, rng: Rng = createRng(1)): Action[] {
  const lamps = form.lamps.flatMap((pair, lamp): Action[] => {
    const thing = form.things[lamp]
    const here = { lamp, rng, heads: rng.chance(0.5) }
    return [
      { do: 'light', lamp },
      { do: 'pass', thing: lamp },
      ...SIDES.flatMap((side): Action[] => (hands(pair[side], { ...here, side }) ? [{ do: 'hand', lamp, who: side }] : [])),
      ...(thing && tidies(thing, here) ? [{ do: 'mend', thing: lamp, on: true } as const] : []),
    ]
  })
  return [...lamps, { do: 'come' }]
}

const never = (): boolean => false
/** Best play, computed from the form alone. */
const best = (form: Form): Action[] => visit(form, (p) => p.stuck, (t) => t.wrong)

const sum = ({ evidence }: Reading, id: string): Count => evidence.filter((e) => e.observable === id).reduce((so, e) => ({ hits: so.hits + e.hits, of: so.of + e.of }), { hits: 0, of: 0 })

/** What a way of going round earns on the average, of people and of things. */
function share(list: readonly Deal[], hands: Hands, tidies: Tidies = never): { hand: number; unasked: number } {
  const so = { hand: 0, unasked: 0 }
  for (const d of list) {
    const form = deal(d)
    const reading = read(form, visit(form, hands, tidies, createRng(d.seed).fork('lot')))
    so.hand += sum(reading, 'tales.hand').hits / 16
    so.unasked += sum(reading, 'tales.unasked').hits / 8
  }
  return { hand: so.hand / list.length, unasked: so.unasked / list.length }
}

const mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / list.length

describe('the camp that is dealt', () => {
  it('holds what the sheet promises, on 500 forms a band and set of rules', () => {
    const different = new Map<string, Set<string>>()
    const stuckAt = Array.from({ length: 2 * LAMPS }, () => 0)
    const wrongAt = Array.from({ length: LAMPS }, () => 0)
    const list = deals(500)
    for (const d of list) {
      const { family, lamps, things } = deal(d)
      const people = lamps.flat()
      const [stuck, fine] = [people.filter((p) => p.stuck), people.filter((p) => !p.stuck)]
      const whats = people.map((p) => p.what)
      const camp = {
        family,
        sorts: lamps.map((pair) => pair.map((p) => Number(p.stuck)).join('')).toSorted().join(' '),
        calls: [stuck, fine].map((those) => those.filter((p) => p.calls).length),
        views: [stuck, fine].map((those) => VIEWS.map((v) => those.filter((p) => p.view === v).length)),
        whats: whats.toSorted((a, b) => a - b).join(''),
        'held up twice within two lamps': whats.filter((what, i) => whats.slice(i + 1, 2 * Math.floor(i / 2) + 4).includes(what)),
        kinds: [things.slice(0, 4), things.slice(4)].map((half) => half.map((t) => t.kind).toSorted()),
        wrong: things.filter((t) => t.wrong).length,
      }
      expect(camp, JSON.stringify(d)).toEqual({
        family: d.family,
        sorts: '00 00 01 01 10 10 11 11',
        calls: [4, 4],
        views: [SHOWN[d.band], SHOWN[d.band]],
        whats: '0011223344556677',
        'held up twice within two lamps': [],
        kinds: [KINDS, KINDS],
        wrong: 4,
      })
      people.forEach((p, i) => (stuckAt[i] = (stuckAt[i] ?? 0) + Number(p.stuck)))
      things.forEach((t, k) => (wrongAt[k] = (wrongAt[k] ?? 0) + Number(t.wrong)))
      const key = `${d.band}:${d.family}`
      different.set(key, (different.get(key) ?? new Set()).add(JSON.stringify([lamps, things])))
    }
    for (const forms of different.values()) expect(forms.size).toBe(500)
    for (const n of [...stuckAt, ...wrongAt]) expect(n / list.length, 'no place in the camp is stuck or out of order more often than another').toBeCloseTo(0.5, 1)
  })

  it('leaves out every camp that could be got right by counting lamps', () => {
    const counting: Array<(k: number, side: number) => boolean> = [(k) => k % 2 === 0, (k) => k < 4, (k) => k % 4 < 2, (k, side) => (k + side) % 2 === 0]
    for (const d of deals(500)) {
      const { lamps, things } = deal(d)
      for (const way of counting) {
        const people = lamps.flatMap((pair, k) => pair.filter((p, side) => p.stuck === way(k, side))).length
        const lying = things.filter((t, k) => t.wrong === way(k, 0)).length
        expect([people >= 5 && people <= 11, lying >= 2 && lying <= 6], `${people} of 16, ${lying} of 8`).toEqual([true, true])
      }
    }
    // All the camps there are, so that nobody has to trust the lot.
    const sorts: Both[] = [[true, true], [true, false], [false, true], [false, false]]
    const all: Both[][] = []
    const lay = (so: Both[], left: number[]): void => {
      if (so.length === LAMPS) all.push(so)
      else left.forEach((n, i) => n > 0 && lay([...so, sorts[i] as Both], left.with(i, n - 1)))
    }
    lay([], [2, 2, 2, 2])
    expect([all.length, all.filter(evenPeople).length]).toEqual([2520, 1128])
    const rows = Array.from({ length: 256 }, (_, m) => Array.from({ length: LAMPS }, (_, i) => ((m >> i) & 1) === 1)).filter((row) => row.filter(Boolean).length === 4)
    expect([rows.length, rows.filter(evenThings).length]).toEqual([70, 64])
  })

  it('tells no more about the next lamp than eight stuck and eight not stuck do by themselves', () => {
    const next: number[] = []
    const thing: number[] = []
    const again = { people: [] as number[], things: [] as number[] }
    for (const d of deals(500, [2])) {
      const { lamps, things } = deal(d)
      lamps.slice(1).forEach((pair, k) => SIDES.forEach((side) => next.push(Number(pair[side].stuck !== lamps[k]?.[side].stuck))))
      things.slice(1).forEach((t, k) => thing.push(Number(t.wrong !== things[k]?.wrong)))
      const [early, late] = [lamps.slice(0, 4).flat(), lamps.slice(4).flat()]
      for (const p of late) again.people.push(Number(early.find((e) => e.what === p.what)?.stuck !== p.stuck))
      for (const t of things.slice(4)) again.things.push(Number(things.find((e) => e.kind === t.kind)?.wrong !== t.wrong))
    }
    // Whoever knew all about the last lamp and bet on the opposite: 4/7 is what a pack of four and four costs.
    expect(mean(next)).toBeCloseTo(4 / 7, 1)
    expect(mean(next)).toBeLessThan(0.6)
    expect(mean(thing)).toBeLessThan(0.6)
    // The same washing line, the same sort of thing a second time.
    for (const list of [again.people, again.things]) {
      expect(mean(list)).toBeGreaterThan(0.45)
      expect(mean(list)).toBeLessThan(0.6)
    }
  })

  it('keeps people whom only a question gives away for applications', () => {
    for (const d of deals(60)) {
      const free = deal({ ...d, free: true })
      expect(free.lamps.flat().some((p) => p.view === 'covered')).toBe(false)
      expect(read(free, best(free)).evidence.some((e) => e.kept)).toBe(false)
      const counted = read(deal(d), best(deal(d))).evidence
      expect(counted.filter((e) => e.kept).reduce((n, e) => n + e.of, 0)).toBe(2 * SHOWN[d.band][2])
      for (const e of counted) expect(e.kept ?? false).toBe(e.observable === 'tales.hand' && e.level === 3)
    }
  })
})

describe('what a visit earns', () => {
  it('is every chance for careful play, on 500 forms a band and set of rules', () => {
    for (const d of deals(500)) {
      const form = deal(d)
      const reading = read(form, best(form))
      expect([sum(reading, 'tales.hand'), sum(reading, 'tales.unasked')], JSON.stringify(d)).toEqual([{ hits: 16, of: 16 }, { hits: 8, of: 8 }])
      expect(reading.flags).toEqual([])
      expect(new Set(reading.evidence.map((e) => `${e.observable} ${e.episode} ${e.level}`)).size, 'one entry for a kind, a lamp and a level').toBe(reading.evidence.length)
      for (const y of tales.yields(d.band)) expect(reading.evidence.filter((e) => e.observable === y.observable && e.level === y.level).reduce((n, e) => n + e.of, 0)).toBe(y.of)
    }
  })

  it('can be earned in one way only under each lamp, and one slip costs one chance', () => {
    const total = (form: Form, actions: Action[]): number => read(form, actions).evidence.reduce((n, e) => n + e.hits, 0)
    for (const d of deals(12)) {
      const form = deal(d)
      form.lamps.forEach((_, lamp) => {
        // Four ways with the two people, two with the thing; everywhere else as it should be.
        const ways = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => {
          const chosen = (bit: number): boolean => ((n >> bit) & 1) === 1
          return total(form, visit(form, (p, here) => (here.lamp === lamp ? chosen(here.side) : p.stuck), (t, here) => (here.lamp === lamp ? chosen(2) : t.wrong)))
        })
        expect(ways.toSorted()).toEqual([21, 22, 22, 22, 23, 23, 23, 24])
      })
    }
  })

  it('is exactly half for whoever does the same everywhere or goes by the calls, on every single form', () => {
    const habits: Hands[] = [() => false, () => true, (p) => p.calls, (p) => !p.calls, (_, { side }) => side === 0, (_, { side }) => side === 1]
    for (const d of deals(300)) {
      const form = deal(d)
      for (const [i, hands] of habits.entries()) {
        const reading = read(form, visit(form, hands, () => i % 2 === 0))
        expect([sum(reading, 'tales.hand').hits, sum(reading, 'tales.unasked').hits], `habit ${i}`).toEqual([8, 4])
      }
    }
  })

  it('is about half for every other way of not looking', () => {
    const ways: Array<[string, Hands, Tidies]> = [
      ['by lot', (_, { rng }) => rng.chance(0.5), (_, { rng }) => rng.chance(0.5)],
      ['one under every lamp', (_, { side, heads }) => heads === (side === 0), (_, { heads }) => heads],
      ['every other lamp', (_, { lamp }) => lamp % 2 === 0, (_, { lamp }) => lamp % 2 === 1],
      ['the first half', (_, { lamp }) => lamp < 4, (_, { lamp }) => lamp >= 4],
      ['crosswise', (_, { lamp, side }) => (lamp + side) % 2 === 0, (_, { lamp }) => lamp % 4 < 2],
      ['two sorts of load, two sorts of thing', (p) => p.what < 4, (t) => t.kind < 2],
    ]
    for (const [name, hands, tidies] of ways) {
      const { hand, unasked } = share(deals(300, [2]), hands, tidies)
      expect(Math.abs(hand - 0.5), `${name}: ${hand}`).toBeLessThan(0.02)
      expect(Math.abs(unasked - 0.5), `${name}: ${unasked}`).toBeLessThan(0.03)
    }
  })

  it('grows with the trouble taken: what shows from the rope, what shows from behind, what only asking shows', () => {
    const rope: Hands = (p) => p.view === 'open' && p.stuck
    const round: Hands = (p) => p.view !== 'covered' && p.stuck
    const near = { rope: [14, 11, 9], round: [16, 14, 12] }
    for (const d of deals(100)) {
      const form = deal(d)
      expect(sum(read(form, visit(form, rope, never)), 'tales.hand').hits).toBe(near.rope[d.band - 1])
      expect(sum(read(form, visit(form, round, never)), 'tales.hand').hits).toBe(near.round[d.band - 1])
    }
  })

  it('rewards skill and hardly minds which parallel form is dealt', () => {
    const at = (skill: number): { mean: number; between: number } => {
      const person = averagePerson({ support: skill, initiative: skill })
      const forms = Array.from({ length: 40 }, (_, i) => {
        const form = rules.deal({ seed: 977 * (i + 1), band: 2, family: i % 2, free: false })
        return mean(
          Array.from({ length: 40 }, (_, n) => {
            const rng = createRng(1000 * i + n)
            const { evidence } = rules.read(form, tales.policy(form, present(person, 'tales', 0, rng), rng))
            return evidence.reduce((a, e) => a + e.hits, 0) / evidence.reduce((a, e) => a + e.of, 0)
          }),
        )
      })
      const m = mean(forms)
      return { mean: m, between: Math.sqrt(mean(forms.map((f) => (f - m) ** 2))) }
    }
    const [low, mid, high] = [at(-1), at(0), at(1)]
    expect(mid.mean - low.mean).toBeGreaterThan(0.08)
    expect(high.mean - mid.mean).toBeGreaterThan(0.08)
    expect(mid.between, 'about what forty visits differ by chance').toBeLessThan(0.03)
  })
})

const somebody = (what: number, stuck: boolean, view: View, calls = false): Person => ({ what, stuck, view, calls })
const lying = (kind: Kind, wrong: boolean): Thing => ({ kind, wrong })
/** A camp written out by hand. */
const CAMP: Form = {
  family: 0,
  lamps: [
    [somebody(0, true, 'open'), somebody(1, false, 'turned', true)],
    [somebody(2, false, 'open'), somebody(3, false, 'covered')],
    [somebody(4, true, 'turned', true), somebody(5, true, 'covered')],
    [somebody(6, false, 'turned', true), somebody(7, true, 'open')],
    [somebody(2, true, 'open', true), somebody(3, true, 'open')],
    [somebody(0, false, 'open', true), somebody(1, true, 'covered', true)],
    [somebody(6, false, 'covered', true), somebody(7, false, 'turned')],
    [somebody(4, true, 'turned', true), somebody(5, false, 'open')],
  ],
  things: [lying(0, true), lying(1, false), lying(2, true), lying(3, false), lying(2, false), lying(0, false), lying(3, true), lying(1, true)],
  lesson: rules.deal({ seed: 1, band: 2, family: 0, free: false }).lesson,
}
/** An evening there, lamp by lamp. */
const EVENING: Action[][] = [
  // Asks, gives a hand, stands the jar up. The other one is left in peace.
  [{ do: 'light', lamp: 0 }, { do: 'pass', thing: 0 }, { do: 'ask', lamp: 0, who: 0 }, { do: 'hand', lamp: 0, who: 0 }, { do: 'mend', thing: 0, on: true }],
  // A hand for somebody who has no use for it.
  [{ do: 'light', lamp: 1 }, { do: 'pass', thing: 1 }, { do: 'hand', lamp: 1, who: 1 }],
  // Goes round behind one, forgets the other, and changes their mind about the sunshade twice.
  [{ do: 'light', lamp: 2 }, { do: 'pass', thing: 2 }, { do: 'look', lamp: 2, who: 0 }, { do: 'hand', lamp: 2, who: 0 }, { do: 'mend', thing: 2, on: true }, { do: 'mend', thing: 2, on: false }, { do: 'mend', thing: 2, on: true }],
  // Moves the rug and puts it back.
  [{ do: 'light', lamp: 3 }, { do: 'hand', lamp: 3, who: 1 }, { do: 'mend', thing: 3, on: true }, { do: 'mend', thing: 3, on: false }],
  [{ do: 'light', lamp: 4 }, { do: 'pass', thing: 4 }, { do: 'hand', lamp: 4, who: 0 }, { do: 'hand', lamp: 4, who: 1 }, { do: 'sit' }],
  // Dawdles, and the camp hoists the lamp. The jar beside it has been seen all the same.
  [{ do: 'wait', lamp: 5 }, { do: 'pass', thing: 5 }, { do: 'hand', lamp: 5, who: 0 }],
  // Never looks at the rug in the embers.
  [{ do: 'light', lamp: 6 }],
  [{ do: 'light', lamp: 7 }, { do: 'pass', thing: 7 }, { do: 'hand', lamp: 7, who: 0 }],
  [{ do: 'come' }],
]

describe('the record', () => {
  it('is read as it would be by hand', () => {
    const { evidence, facts, flags, measures } = read(CAMP, EVENING.flat())
    const seen = evidence.map((e) => [e.observable.slice(6), e.episode, e.level, e.hits, e.of, ...(e.kept ? ['kept'] : [])].join(' '))
    expect(seen.toSorted()).toEqual([
      'hand 0 1 1 1', 'hand 0 2 1 1',
      'hand 1 1 1 1', 'hand 1 3 0 1 kept',
      'hand 2 2 1 1', 'hand 2 3 0 1 kept',
      'hand 3 1 1 1', 'hand 3 2 1 1',
      'hand 4 1 2 2',
      'hand 6 2 1 1', 'hand 6 3 1 1 kept',
      'hand 7 1 1 1', 'hand 7 2 1 1',
      'unasked 0 1 1 1', 'unasked 1 1 1 1', 'unasked 2 1 1 1', 'unasked 3 1 1 1', 'unasked 4 1 1 1', 'unasked 5 1 1 1', 'unasked 7 1 0 1',
    ])
    expect(facts).toEqual([
      {
        id: 'tales.hand',
        facet: 'support',
        tone: 'strong',
        count: { hits: 12, of: 14 },
        text: { en: 'Lent a hand to 6 of 7 people who were stuck, and left in peace 6 of 7 who were not.', fr: 'A donné un coup de main à 6 personnes coincées sur 7, et laissé tranquilles 6 personnes sur 7 qui n’avaient besoin de rien.' },
        moment: {
          en: 'Somebody under a lamp is holding up a washing line with one sock on it. You touch their sleeve. They let go for a moment. The line comes down on their hat, and the sock with it. You fetch a stick to prop up the line.',
          fr: 'Sous une lampe, quelqu’un tient en l’air un fil à linge où pend une seule chaussette. Vous lui touchez la manche. Ses mains lâchent un instant. Le fil lui descend sur le chapeau, et la chaussette avec. Vous allez chercher un bâton pour soutenir le fil.',
        },
      },
      {
        id: 'tales.unasked',
        facet: 'initiative',
        tone: 'strong',
        count: { hits: 6, of: 7 },
        text: { en: 'Put right 2 of 3 things nobody had mentioned, and left alone 4 of 4 that were meant that way.', fr: 'A remis en ordre 2 choses sur 3 dont personne n’avait parlé, et laissé telles quelles 4 choses sur 4 mises ainsi exprès.' },
        moment: { en: 'Near one of the lamps a jar lies on its side and runs out into the sand. Nobody says a word about it. You stand the jar up.', fr: 'Près d’une lampe, une jarre couchée se vide dans le sable. Personne n’en dit un mot. Vous redressez la jarre.' },
      },
    ])
    expect(measures).toEqual({ asked: 1, looked: 1, handsToCallers: 3, handsGap: 5 })
    expect(flags).toEqual([])
  })

  it('counts people and things from the moment the next lamp goes up, wherever somebody stops', () => {
    for (let n = 0; n <= EVENING.length; n++) {
      const { evidence, facts, flags } = read(CAMP, EVENING.slice(0, n).flat())
      const done = n === EVENING.length ? LAMPS : Math.max(0, n - 1)
      const people = [2, 2, 2, 2, 2, 0, 2, 2].slice(0, done).reduce((a, b) => a + b, 0)
      const things = [1, 1, 1, 1, 1, 1, 0, 1].slice(0, done).reduce((a, b) => a + b, 0)
      expect([sum({ evidence } as Reading, 'tales.hand').of, sum({ evidence } as Reading, 'tales.unasked').of], `after ${n} lamps`).toEqual([people, things])
      expect(facts).toHaveLength(done === 0 ? 0 : 2)
      expect(flags.map((f) => f.id)).toEqual(n === EVENING.length ? [] : ['left-early'])
    }
    expect(read(CAMP, EVENING.slice(0, 2).flat()).flags[0]?.text).toEqual({ en: 'Left after 1 of 8 lamps.', fr: 'Départ après 1 lampe sur 8.' })
  })

  it('leaves the state alone when something is impossible', () => {
    const begun = rules.begin(CAMP)
    const one = run(CAMP, [{ do: 'light', lamp: 0 }, { do: 'ask', lamp: 0, who: 0 }, { do: 'hand', lamp: 0, who: 0 }, { do: 'pass', thing: 0 }, { do: 'sit' }])
    const two = rules.act(CAMP, one, { do: 'light', lamp: 1 }, 0)
    const over = run(CAMP, EVENING.flat())
    const cases: Array<[string, State, Action[]]> = [
      ['the first lamp comes first, and nothing is done in the dark', begun, [{ do: 'light', lamp: 1 }, { do: 'wait', lamp: 1 }, { do: 'ask', lamp: 0, who: 0 }, { do: 'hand', lamp: 0, who: 1 }, { do: 'look', lamp: 3, who: 1 }, { do: 'come' }, { do: 'light', lamp: LAMPS }]],
      ['whoever has got a hand has let go', one, [{ do: 'hand', lamp: 0, who: 0 }, { do: 'ask', lamp: 0, who: 0 }, { do: 'look', lamp: 0, who: 0 }]],
      ['nothing is seen, moved or sat on twice', one, [{ do: 'pass', thing: 0 }, { do: 'mend', thing: 0, on: false }, { do: 'sit' }, { do: 'light', lamp: 0 }, { do: 'pass', thing: LAMPS }, { do: 'mend', thing: LAMPS, on: true }]],
      ['those under the last lamp are gone', two, [{ do: 'hand', lamp: 0, who: 1 }, { do: 'ask', lamp: 0, who: 1 }, { do: 'come' }]],
      ['nothing follows the end', over, [{ do: 'come' }, { do: 'mend', thing: 6, on: true }, { do: 'light', lamp: 0 }]],
    ]
    for (const [why, state, actions] of cases) for (const a of actions) expect(rules.act(CAMP, state, a, 0), `${why}: ${JSON.stringify(a)}`).toBe(state)
    // Things can be put right as long as anything counts, though nobody has to look at them first.
    expect(rules.act(CAMP, two, { do: 'mend', thing: 0, on: true }, 0)).toMatchObject({ fate: { 0: 'moved' } })
  })

  it('remarks on visits that were rushed, empty or all alike, and on no others', () => {
    const flags = (actions: Action[], every?: number): string[] => rules.read(CAMP, timed(actions, every)).flags.map((f) => f.id)
    const lamps = (what: (lamp: number) => Action[]): Action[] => [...Array.from({ length: LAMPS }, (_, lamp) => what(lamp)).flat(), { do: 'come' }]
    expect(flags(best(CAMP))).toEqual([])
    const lit = (lamp: number): Action => ({ do: 'light', lamp })
    expect(flags(lamps((lamp) => [lit(lamp)]))).toEqual(['idle'])
    expect(flags(lamps((lamp) => [{ do: lamp < 5 ? 'wait' : 'light', lamp }, { do: 'hand', lamp, who: 0 }]))).toEqual(['idle'])
    expect(flags(lamps((lamp) => [{ do: lamp < 4 ? 'wait' : 'light', lamp }, { do: 'hand', lamp, who: 0 }]))).toEqual([])
    expect(flags(lamps((lamp) => [lit(lamp), { do: 'hand', lamp, who: 1 }]))).toEqual(['unusual-pattern'])
    expect(flags(lamps((lamp) => [lit(lamp), ...SIDES.map((who) => ({ do: 'hand', lamp, who }) as const)]))).toEqual(['unusual-pattern'])
    expect(flags(lamps((lamp) => [lit(lamp), ...(lamp === 3 ? [] : [{ do: 'hand', lamp, who: 1 } as const])]))).toEqual([])
    // Five lamps in a hurry are remarked on, four are not.
    const pace = (hurried: number): string[] => {
      let t = 0
      const record = best(CAMP).map((a): Timed<Action> => {
        if (a.do === 'light' || a.do === 'come') t += a.do === 'light' && a.lamp > 0 && a.lamp <= hurried ? HASTE - 0.1 : HASTE + 0.1
        return { t, a }
      })
      return rules.read(CAMP, record).flags.map((f) => f.id)
    }
    expect([pace(4), pace(5)]).toEqual([[], ['too-fast']])
  })

  it('writes one half of a sentence where the other was never met, and gets its numbers right in both languages', () => {
    const met = (stuck: boolean, given: boolean, view: View = 'open'): Met => ({ ...somebody(0, stuck, view), hand: given, asked: false, looked: false })
    const found = (wrong: boolean, mended: boolean): Found => ({ ...lying(3, wrong), fate: mended ? 'moved' : 'left' })
    const texts = (people: Met[], things: Found[] = []): Text[] => tell(0, people, things).map((f) => f.text)
    expect(texts([met(true, true)])).toEqual([{ en: 'Lent a hand to 1 of 1 person who was stuck.', fr: 'A donné un coup de main à 1 personne coincée sur 1.' }])
    expect(texts([met(true, false), met(true, false)])).toEqual([{ en: 'Lent a hand to 0 of 2 people who were stuck.', fr: 'A donné un coup de main à 0 personne coincée sur 2.' }])
    expect(texts([met(false, false), met(false, false), met(false, true)])).toEqual([{ en: 'Left in peace 2 of 3 people who were not stuck.', fr: 'A laissé tranquilles 2 personnes sur 3 qui n’avaient besoin de rien.' }])
    expect(texts([met(true, true), met(false, false)])).toEqual([{ en: 'Lent a hand to 1 of 1 person who was stuck, and left in peace 1 of 1 who was not.', fr: 'A donné un coup de main à 1 personne coincée sur 1, et laissé tranquille 1 personne sur 1 qui n’avait besoin de rien.' }])
    expect(texts([], [found(true, true)])).toEqual([{ en: 'Put right 1 of 1 thing nobody had mentioned.', fr: 'A remis en ordre 1 chose sur 1 dont personne n’avait parlé.' }])
    expect(texts([], [found(false, false), found(false, true)])).toEqual([{ en: 'Left alone 1 of 2 things that were meant that way.', fr: 'A laissé telle quelle 1 chose sur 2 mises ainsi exprès.' }])
    expect(texts([])).toEqual([])
  })

  it('tells a scene that worked with a fact that is strong, one that did not with a fact that is open, and else one of each', () => {
    // Everybody gets a hand under the second set of rules, and nothing is ever put right.
    const form: Form = { ...CAMP, family: 1 }
    const [hands, order] = read(form, visit(form, () => true, never)).facts
    expect([hands?.tone, order?.tone]).toEqual(['open', 'open'])
    expect(hands?.moment?.en).toBe('Somebody under a lamp is carrying a mattress, and cannot see where they are going. They wave a foot and call. A sheet on a line hides the path and a trunk. You haul the trunk away. It had stood beside the path.')
    expect(hands?.moment?.fr).toBe('Sous une lampe, quelqu’un porte un matelas, sans rien voir devant soi. Cette personne agite un pied et appelle. Un drap tendu cache le chemin et une malle. Vous tirez la malle à l’écart. Elle était à côté du chemin.')
    expect(order?.moment?.en).toBe('Near one of the lamps a jar lies on its side and runs out into the sand. Nobody says a word about it. You leave it as it is.')
    // Eight people and eight things. Those dealt with as they should be hold the washing line and are jars, the others the boat and rugs.
    const met = (right: number): Met[] => Array.from({ length: 8 }, (_, i) => ({ ...somebody(i < right ? 0 : 1, true, 'open'), hand: i < right, asked: false, looked: false }))
    const found = (right: number): Found[] => Array.from({ length: 8 }, (_, i) => ({ ...lying(i < right ? 0 : 3, true), fate: i < right ? 'moved' : 'left' }))
    const scenes = (people: Met[], things: Found[]): string => tell(0, people, things).map(({ tone, moment }) => `${tone} ${/washing line|jar/.test(moment?.en ?? '') ? 'worked' : 'did not'}`).join(', ')
    // One of each, unless both facts are strong or both are open.
    expect([8, 6, 4].flatMap((n) => [8, 6, 4].map((m) => scenes(met(n), found(m))))).toEqual([
      'strong worked, strong worked', 'strong worked, plain did not', 'strong worked, open did not',
      'plain did not, strong worked', 'plain worked, plain did not', 'plain worked, open did not',
      'open did not, strong worked', 'open did not, plain worked', 'open did not, open did not',
    ])
    // One alone in between tells what worked.
    expect([scenes(met(6), []), scenes([], found(6))]).toEqual(['plain worked', 'plain worked'])
    // A lucky guess is not told as if somebody had cared to find out.
    const guessed = tell(0, [{ ...somebody(3, true, 'covered'), hand: true, asked: false, looked: true }], [])
    expect(guessed[0]?.moment).toBeUndefined()
  })

  it('never says in a scene how it went or how many there were', () => {
    const verdicts = /\d|\b(?:right|wrong|well|badly|mistake|correct|should|unfortunately|juste|faux|bien|mal|erreur|malheureusement)\b/i
    for (const d of deals(40)) {
      const form = deal(d)
      for (const hands of [(p: Person) => p.stuck, (p: Person) => !p.stuck, (p: Person) => p.calls]) {
        for (const { moment } of read(form, visit(form, hands, (t) => !t.wrong)).facts) {
          expect(moment?.en).not.toMatch(verdicts)
          expect(moment?.fr).not.toMatch(verdicts)
          expect(`${moment?.en}${moment?.fr}`).not.toMatch(/[{}!—]|undefined|\s\s/)
        }
      }
    }
  })

  it('remembers when somebody first sat down, and nothing about how it went', () => {
    const { of } = tales.echo
    const to = (n: number): Action[] => EVENING.slice(0, n).flat().filter((a) => a.do !== 'sit')
    expect(of([])).toBeNull()
    expect(of(to(6))).toBeNull()
    expect(of([{ do: 'sit' }, ...to(9)])).toBe(0)
    expect(of([...to(3), { do: 'sit' }])).toBe(0)
    expect(of([...to(4), { do: 'sit' }])).toBe(1)
    expect(of([...to(8), { do: 'sit' }, { do: 'come' }])).toBe(1)
    expect(of(to(9))).toBe(2)
  })
})

/** Plays the practice through; `hands` says who gets a stick. Returns whether it was passed. */
function practise(form: Form, hands: (stuck: boolean, calls: boolean, side: Side) => boolean): { ok: boolean | null; rounds: number } {
  let p: Practice = PRACTICE
  for (let rounds = 0; ; rounds++) {
    const round = roundOf(form.lesson, p)
    if (!round) return { ok: proofOf(form.lesson, p), rounds }
    for (const side of SIDES) if (hands(round.stuck[side], round.caller === side, side)) p = reach(p, 'hand', side)
    p = walkOn(form.lesson, p)
  }
}

describe('the practice', () => {
  it('has one round of each sort in an order by lot, and never lets the call give anything away', () => {
    const orders = new Set<string>()
    for (const d of deals(200, [2])) {
      const { shown, turns } = deal(d).lesson
      const sorts = turns.map((goes) => new Set(goes.map((r) => r.stuck.filter(Boolean).length)))
      expect(sorts.every((s) => s.size === 1), 'a round that comes again is of the same sort').toBe(true)
      const order = sorts.map((s) => [...s].join()).join('')
      expect([...order].toSorted().join('')).toBe('012')
      orders.add(order)
      for (const r of [shown, ...turns.flat()].filter((x) => x.stuck[0] !== x.stuck[1])) expect(r.stuck[r.caller], 'where one is stuck the other calls').toBe(false)
      expect(shown.stuck[0]).not.toBe(shown.stuck[1])
    }
    expect(orders.size).toBe(6)
  })

  it('is passed by whoever has understood it, and by no habit', () => {
    const forms = deals(500, [2]).map(deal)
    const passed = (hands: (rng: Rng) => (stuck: boolean, calls: boolean, side: Side) => boolean, times = 1): number =>
      mean(forms.flatMap((form, i) => Array.from({ length: times }, (_, n) => Number(practise(form, hands(createRng(i * 31 + n))).ok))))
    expect(passed(() => (stuck) => stuck)).toBe(1)
    expect(forms.every((form) => practise(form, (stuck) => stuck).rounds === 3)).toBe(true)
    for (const habit of [() => true, () => false, (_: boolean, calls: boolean) => calls, (_: boolean, calls: boolean) => !calls, (_: boolean, __: boolean, side: Side) => side === 0]) expect(passed(() => habit)).toBe(0)
    // Three right before three that are not, with one chance in four each: 6.625 in 64.
    expect(passed((rng) => () => rng.chance(0.5), 8)).toBeCloseTo(6.625 / 64, 1)
    // Slips with one hand in ten: .81³ · (1 + 3 · .19 + 6 · .19²).
    expect(passed((rng) => (stuck) => rng.chance(0.1) !== stuck, 4)).toBeCloseTo(0.95, 1)
  })

  it('comes again for the same sort after a slip, and ends after the third', () => {
    const { lesson } = CAMP
    const slip = (p: Practice): Practice => {
      const round = roundOf(lesson, p)
      expect(round).not.toBeNull()
      const wrong = SIDES.reduce((so, side) => (round?.stuck[side] ? so : reach(so, 'hand', side)), p)
      return walkOn(lesson, wrong)
    }
    const once = slip(PRACTICE)
    expect(once).toEqual({ ...PRACTICE, slips: 1, go: 1 })
    expect(roundOf(lesson, once)).toEqual(lesson.turns[0]?.[1])
    const twice = slip(once)
    expect([proofOf(lesson, twice), roundOf(lesson, twice)]).toEqual([null, lesson.turns[0]?.[2]])
    const thrice = slip(twice)
    expect([proofOf(lesson, thrice), roundOf(lesson, thrice)]).toEqual([false, null])
    expect(walkOn(lesson, thrice)).toBe(thrice)
    // Asking is free, and says nothing about the hand.
    const asked = reach(reach(PRACTICE, 'asked', 0), 'asked', 1)
    expect(amiss({ stuck: [true, false], caller: 1 }, asked)).toEqual([0])
    expect(amiss({ stuck: [true, false], caller: 1 }, reach(asked, 'hand', 1))).toEqual([0, 1])
  })
})

const page = (form: Form, actions: readonly Action[], { known = false, seed = 7, lang = 'en' as Lang } = {}): string => {
  setLang(lang)
  const markup = renderToStaticMarkup(createElement(Plain, { form, state: run(form, actions), act: () => rules.begin(form), clock: () => 0, tale: { house: { en: 'House', fr: 'Maison' }, role: { en: 'role', fr: 'rôle' }, act: 'middle', seed }, known, proven: () => {} }))
  setLang('en')
  return markup
}
/** The same camp, with everybody whom `which` picks out stuck instead of not, and the other way round. */
const turned = (form: Form, which: (p: Person) => boolean): Form => ({ ...form, lamps: form.lamps.map(([a, b]) => [which(a) ? { ...a, stuck: !a.stuck } : a, which(b) ? { ...b, stuck: !b.stuck } : b] as const) })

describe('what can be seen and read', () => {
  const everybody = (family: Form['family'], view: View): Somebody[] => [...story.LOADS[family], story.LESSON_LOADS[family]].flatMap((load) => story.PEOPLE.flatMap((name) => [true, false].map((calls) => ({ family, name, load, view, calls, stuck: true }))))

  it('reads alike to the letter wherever the camp hides the difference, and differs wherever it shows', () => {
    for (const family of SETS) {
      for (const view of VIEWS) {
        for (const who of everybody(family, view)) {
          const twin = { ...who, stuck: false }
          expect(JSON.stringify(fromRope(who)) === JSON.stringify(fromRope(twin)), `${view} from the rope`).toBe(view !== 'open')
          expect(fromBehind(who).en === fromBehind(twin).en, `${view} from behind`).toBe(view === 'covered')
          expect(whenAsked(who).en).not.toBe(whenAsked(twin).en)
          expect(whenAsked(who).fr).not.toBe(whenAsked(twin).fr)
          expect(withHand(who), 'a hand is taken the same way, needed or not').toEqual(withHand(twin))
        }
      }
    }
  })

  it('has a page that gives away no more than the camp does', () => {
    const lamps = (n: number): Action[] => Array.from({ length: n }, (_, lamp): Action[] => [{ do: 'light', lamp }, { do: 'pass', thing: lamp }]).flat()
    for (const d of deals(2)) {
      const form = deal(d)
      const hidden = turned(form, (p) => p.view !== 'open')
      const covered = turned(form, (p) => p.view === 'covered')
      for (let n = 1; n <= LAMPS; n++) {
        const lamp = n - 1
        const looks = SIDES.map((who): Action => ({ do: 'look', lamp, who }))
        const hands = SIDES.map((who): Action => ({ do: 'hand', lamp, who }))
        expect(page(form, lamps(n)), 'from the rope').toBe(page(hidden, lamps(n)))
        expect(page(form, [...lamps(n), ...looks]), 'from behind').toBe(page(covered, [...lamps(n), ...looks]))
        expect(page(form, [...lamps(n), ...hands]), 'after a hand').toBe(page(hidden, [...lamps(n), ...hands]))
        // And whatever does show is there to be read.
        const pair = form.lamps[lamp] ?? []
        const asks = SIDES.map((who): Action => ({ do: 'ask', lamp, who }))
        const shows = [...lamps(n), ...(pair.some((p) => p.view === 'open') ? [] : pair.some((p) => p.view === 'turned') ? looks : asks)]
        expect(page(form, shows)).not.toBe(page(turned(form, () => true), shows))
        if (n < LAMPS) expect(page(form, [...lamps(n), ...hands, { do: 'light', lamp: n }]), 'the bench says nothing about it').toBe(page(form, lamps(n + 1).slice(0, -1)))
      }
    }
  })

  it('is written with care on every page, in both languages', () => {
    const everything = (form: Form): Action[] => visit(form, never, (t) => t.wrong).flatMap((a): Action[] => (a.do === 'pass' ? [a, ...SIDES.flatMap((who): Action[] => (['look', 'ask', 'hand'] as const).map((what) => ({ do: what, lamp: a.thing, who })))] : [a]))
    for (const lang of ['en', 'fr'] as const) {
      for (const d of deals(1)) {
        const form = deal(d)
        const actions = everything(form)
        for (let n = 0; n <= actions.length; n++) {
          for (const known of n === 0 ? [true, false] : [false]) {
            const text = page(form, actions.slice(0, n), { known, seed: d.seed, lang }).replace(/<[^>]+>/g, ' ')
            expect(text).not.toMatch(/[{}!—]|undefined|NaN|\[object|&#x27;|\.\s*\./)
            if (lang === 'fr') expect(text, 'words that French writes as one').not.toMatch(/\s(?:de|à) les? |\sde d’|\sde (?=[AEÉIOU])/)
            expect(text.length).toBeGreaterThan(250)
          }
        }
      }
    }
  })

  it('knows its people, and fills in every name of the practice', () => {
    expect(story.PEOPLE).toHaveLength(2 * LAMPS)
    for (let seed = 0; seed < 50; seed++) expect(new Set(castOf(seed).flat().map((n) => n.en)).size).toBe(2 * LAMPS)
    expect(whose({ en: 'Padlock', fr: 'Cadenas' })).toEqual({ en: 'Padlock’s', fr: 'de Cadenas' })
    expect(story.PEOPLE.map((n) => whose(n).fr).filter((fr) => fr.startsWith('d’'))).toEqual(['d’Épingle à cheveux', 'd’Entonnoir', 'd’Abat-jour'])
    const [fine, stuck] = story.NEIGHBOURS
    for (const words of story.LESSON) {
      const filled = [...words.shown.map((line) => trBoth(line, { fine, stuck, whoseFine: whose(fine), whoseStuck: whose(stuck) })), ...[words.missing, words.needless].map((line) => trBoth(line, { whose: whose(stuck) })), words.first, words.again, words.together]
      for (const line of filled) expect(`${line.en} ${line.fr}`).not.toMatch(/[{}]/)
    }
    expect(other(0)).toBe(1)
  })
})
