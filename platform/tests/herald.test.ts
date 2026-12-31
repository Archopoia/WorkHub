import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createRng } from '@/core/rng'
import { setLang, type Text } from '@/i18n/text'
import { averagePerson, present } from '@/science/people'
import type { Band, Deal, Timed } from '@/stations/contract'
import { herald } from '@/stations/herald'
import { Plain } from '@/stations/herald/Plain'
import { exact, matters, source } from '@/stations/herald/observables'
import { PROGRAMME } from '@/stations/herald/dealing'
import { KINDS, needs, passing, shown, souffle, WHICH, type Action, type Doubt, type Form, type Kind, type Ledge, type LedgeLog, type Place, type State, type Which } from '@/stations/herald/road'
import { rules } from '@/stations/herald/rules'
import { actInLane, castOf, enterLane, goAgain, journey, markOf, pull, putRight, sitting, standing, toldAt, type LaneAction } from '@/stations/herald/scene'
import * as story from '@/stations/herald/story'

const BANDS: readonly Band[] = [1, 2, 3]
const SETS = [0, 1]
const SEATS = [0, 1, 2, 3, 4]

const dealt = new Map<string, Form>()
/** Every form is drawn once, however many tests look at it. */
function deal(d: Deal): Form {
  const key = `${d.seed}:${d.band}:${d.family}:${d.free}`
  const form = dealt.get(key) ?? rules.deal(d)
  dealt.set(key, form)
  return form
}
const deals = (n: number, from = 0): Deal[] => BANDS.flatMap((band) => SETS.flatMap((family) => Array.from({ length: n }, (_, i) => ({ seed: from + i, band, family, free: false }))))
const timed = (actions: readonly Action[], every = 9): Timed<Action>[] => actions.map((a, i) => ({ t: (i + 1) * every, a }))
const read = (form: Form, actions: readonly Action[], every?: number): ReturnType<typeof rules.read> => rules.read(form, timed(actions, every))
const run = (form: Form, actions: readonly Action[]): State => actions.reduce((s, a) => rules.act(form, s, a, 0), rules.begin(form))

/** Climbs all three ledges, hears everybody, gets the family up, does what `work` says, and hauls the rope. */
function visit(form: Form, work: (ledge: Ledge, k: number) => Action[]): Action[] {
  const ledges = form.ledges.flatMap((ledge, k): Action[] => [{ do: 'climb', ledge: k }, ...SEATS.map((place): Action => ({ do: 'hear', place })), { do: 'greet' }, ...work(ledge, k)])
  return [...ledges, { do: 'climb', ledge: -1 }, { do: 'call' }]
}

/** Best play, computed from the form alone. */
const settled = (p: Place, place: number): Action[] => [...(p.doubt ? [{ do: 'bring', who: p.source, place } as const] : []), { do: 'leave', place, at: p.bad }]
const best = (form: Form): Action[] => visit(form, (ledge) => ledge.places.flatMap((p, i) => (needs(ledge, i) ? settled(p, i) : [])))

interface Sum {
  hits: number
  of: number
}

function add(sum: Map<string, Sum>, form: Form, record: readonly Timed<Action>[], key: (e: ReturnType<typeof rules.read>['evidence'][number]) => string = (e) => e.observable): void {
  for (const e of rules.read(form, record).evidence) {
    const so = sum.get(key(e)) ?? { hits: 0, of: 0 }
    sum.set(key(e), { hits: so.hits + e.hits, of: so.of + e.of })
  }
}

/** What a way of playing earns of one count, over many forms. */
function share(list: readonly Deal[], id: string, way: (form: Form, seed: number) => Action[]): number {
  const sum = new Map<string, Sum>()
  for (const d of list) {
    const form = deal(d)
    add(sum, form, timed(way(form, d.seed)))
  }
  const { hits, of } = sum.get(id) ?? { hits: 0, of: 0 }
  return hits / of
}

describe('the road that is dealt', () => {
  it('holds what the sheet promises, on 500 forms a band and set of rules', () => {
    const different = new Map<string, Set<string>>()
    const right = { teller: 0, rival: 0, neither: 0 }
    for (const d of deals(500)) {
      const { lack, ledges } = deal(d)
      const where = JSON.stringify(d)
      expect(lack).toBe(d.family === 1)
      expect(ledges.map((l) => l.family)).toEqual(PROGRAMME[d.band].map((s) => s.family))
      const places = ledges.flatMap((l) => l.places)
      expect(WHICH.map((w) => places.filter((p) => p.bad === w).length), where).toEqual([5, 5, 5])

      ledges.forEach((l, k) => {
        expect(l.places.map((p) => p.kind).toSorted(), where).toEqual(KINDS.toSorted())
        expect(l.places.map((p) => p.source).toSorted(), 'everybody was there once').toEqual(SEATS)
        const own = SEATS.filter((i) => l.places[i]?.source === i)
        expect(own, 'only one sits where it happened to them').toHaveLength(1)
        expect(SEATS.filter((i) => l.places[i]?.doubt === null)).toEqual(own)
        const doubtful = SEATS.filter((i) => !own.includes(i))
        for (const wanted of [true, false]) expect(doubtful.filter((i) => needs(l, i) === wanted).map((i) => l.places[i]?.doubt).toSorted(), where).toEqual([...(PROGRAMME[d.band][k]?.doubts ?? [])].toSorted())
        expect([2, 3]).toContain(l.need.length)
        const hidden = l.need.filter((kind) => !l.looks.includes(kind))
        const seeming = l.looks.filter((kind) => !l.need.includes(kind))
        expect([hidden.length, seeming.length], where).toEqual(l.family === 'open' ? [0, 0] : [1, 1])
        expect(new Set(l.places.map((p) => p.lost)).size, 'everybody has lost something else, or nobody anything').toBe(lack ? 5 : 1)
        l.places.forEach((p, i) => {
          expect(p.lost === null).toBe(!lack)
          expect(p.rival === null).toBe(p.doubt !== 'quarrel')
          if (!p.rival) return
          expect([i, p.source], 'the neighbour was not there either').not.toContain(p.rival.who)
          expect(p.rival.says).not.toBe(p.says)
          right[p.says === p.bad ? 'teller' : p.rival.says === p.bad ? 'rival' : 'neither']++
        })
      })

      const doubtful = ledges.flatMap((l) => l.places.map((p, i) => ({ ...p, needed: needs(l, i) }))).filter((p) => p.doubt)
      expect(doubtful.filter((p) => p.says === p.bad).map((p) => p.needed).toSorted(), 'tellers are right at four of twelve places, two of them needed').toEqual([false, false, true, true])
      const key = `${d.band}:${d.family}`
      different.set(key, (different.get(key) ?? new Set()).add(JSON.stringify(ledges)))
    }
    for (const forms of different.values()) expect(forms.size).toBeGreaterThan(490)
    const quarrels = right.teller + right.rival + right.neither
    for (const n of Object.values(right)) expect(n / quarrels, 'in a quarrel each of the three is as likely').toBeCloseTo(1 / 3, 1)
  })

  it('cannot be got right by a habit', () => {
    const habits: Array<(kind: Kind, i: number) => boolean> = [(_, i) => i < 2, (_, i) => i < 3, (_, i) => i > 2, (_, i) => i > 1, (kind) => kind === 'donkey' || kind === 'slab']
    for (const d of deals(500)) {
      const { ledges } = deal(d)
      for (const kind of KINDS) expect([1, 2], `${kind} is needed on one ledge or on two`).toContain(ledges.filter((l) => l.need.includes(kind)).length)
      for (const habit of habits) expect(ledges.reduce((sum, l) => sum + l.places.filter((p, i) => habit(p.kind, i) === needs(l, i)).length, 0)).toBeLessThanOrEqual(9)
      const bad = ledges.flatMap((l) => l.places.filter((_, i) => needs(l, i))).map((p) => p.bad)
      for (const w of WHICH) expect([2, 3]).toContain(bad.filter((b) => b === w).length)
    }
  })

  it('keeps quarrels for applications', () => {
    for (const d of deals(60)) {
      const form = deal({ ...d, free: true })
      expect(form.ledges.flatMap((l) => l.places).some((p) => p.doubt === 'quarrel' || p.rival)).toBe(false)
      expect(read(form, best(form)).evidence.some((e) => e.kept)).toBe(false)
      const counted = deal(d)
      expect(read(counted, best(counted)).evidence.filter((e) => e.kept).map((e) => [e.observable, e.level])).toEqual(d.band === 1 ? [] : Array.from({ length: d.band - 1 }, () => ['herald.source', 2]))
    }
  })
})

describe('what a visit earns', () => {
  it('is every chance for careful play, on 500 forms a band and set of rules', () => {
    for (const d of deals(500)) {
      const form = deal(d)
      const { evidence, flags, facts } = read(form, best(form))
      expect(flags).toEqual([])
      for (const e of evidence) expect(e.hits, `${JSON.stringify(d)} ${e.observable}`).toBe(e.of)
      const chances = (id: string): number => evidence.filter((e) => e.observable === id).reduce((sum, e) => sum + e.of, 0)
      expect([chances('herald.matters'), chances('herald.source')]).toEqual([15, 6])
      expect([7, 8]).toContain(chances('herald.exact'))
      expect(facts).toHaveLength(3)
      expect(facts.every((f) => f.count?.hits === f.count?.of && f.moment)).toBe(true)
      expect(evidence.filter((e) => e.moments?.includes('first')).map((e) => [e.observable, e.episode])).toEqual([['herald.matters', 0], ['herald.exact', 0]])
    }
  })

  it('is every chance for one single way to leave a ledge, and for no second', () => {
    const lays = [null, ...WHICH]
    const everyLay = SEATS.reduce<Array<Array<Which | null>>>((all) => all.flatMap((so) => lays.map((w) => [...so, w])), [[]])
    expect(everyLay).toHaveLength(1024)
    for (const d of deals(1, 40)) {
      for (const ledge of deal(d).ledges) {
        const one: Form = { ...deal(d), ledges: [ledge] }
        const full = (lies: ReadonlyArray<Which | null>, brought: ReadonlyArray<number | null>): boolean => {
          const work = lies.flatMap((at, place): Action[] => (at === null ? [] : [...(brought[place] === null ? [] : [{ do: 'bring', who: brought[place] as number, place } as const]), { do: 'leave', place, at }]))
          const { evidence } = read(one, visit(one, () => work))
          return evidence.length > 0 && evidence.every((e) => e.hits === e.of)
        }
        // Whoever is brought changes nothing about what is needed, so most ways fall away before anybody is asked.
        const enough = everyLay.filter((lies) => read(one, visit(one, () => lies.flatMap((at, place): Action[] => (at === null ? [] : [{ do: 'leave', place, at }])))).evidence.every((e) => e.observable !== 'herald.matters' || e.hits === e.of) && lies.some((at) => at !== null))
        const asked = (lies: ReadonlyArray<Which | null>): Array<Array<number | null>> => SEATS.reduce<Array<Array<number | null>>>((all, i) => all.flatMap((so) => (lies[i] === null || ledge.places[i]?.doubt === null ? [null] : [null, ...SEATS.filter((x) => x !== i)]).map((who) => [...so, who])), [[]])
        const ways = enough.flatMap((lies) => asked(lies).filter((brought) => full(lies, brought)).map((brought) => ({ lies, brought })))
        expect(ways).toEqual([{ lies: ledge.places.map((p, i) => (needs(ledge, i) ? p.bad : null)), brought: ledge.places.map((p, i) => (needs(ledge, i) && p.doubt ? p.source : null)) }])
      }
    }
  })

  it('is half of what matters for every thoughtless way to leave things about', () => {
    const list = deals(100)
    const lay = (which: (p: Place, i: number, l: Ledge, seed: number, k: number) => boolean) => (form: Form, seed: number) => visit(form, (l, k) => l.places.flatMap((p, i): Action[] => (which(p, i, l, seed, k) ? [{ do: 'leave', place: i, at: 1 }] : [])))
    const coin = (seed: number, k: number, i: number): boolean => createRng(seed).fork(`${k}:${i}`).chance(0.5)
    const ways: Record<string, ReturnType<typeof lay>> = {
      // Both rules read the wrong way round come to this as well: every family then seems to need everything.
      'everything everywhere': lay(() => true),
      'the first two': lay((_, i) => i < 2),
      'the first three': lay((_, i) => i < 3),
      'the last two': lay((_, i) => i > 2),
      'the last three': lay((_, i) => i > 1),
      'whatever is in doubt': lay((p) => p.doubt !== null),
      'the most exciting': lay((p) => p.kind === 'donkey' || p.kind === 'slab'),
      'the same on every ledge': lay((p) => p.kind === 'thorns' || p.kind === 'moths'),
      'by the toss of a coin': lay((_, i, __, seed, k) => coin(seed, k, i)),
    }
    for (const [name, way] of Object.entries(ways)) {
      const got = share(list, 'herald.matters', way)
      expect(got, name).toBeGreaterThan(matters.guess - 0.05)
      expect(got, name).toBeLessThan(matters.guess + 0.05)
    }
    // Whoever hears and sees everything and lays nothing down has not been measured, which is something else than low.
    for (const d of list) expect(read(deal(d), visit(deal(d), () => []))).toMatchObject({ evidence: [], facts: [], flags: [], measures: {} })
  })

  it('is more for whoever looks at the family, and all of it only for whoever sees them stand', () => {
    const seated = (band: Band): number => share(deals(100).filter((d) => d.band === band), 'herald.matters', (form) => visit(form, (l) => l.places.flatMap((p, i): Action[] => (l.looks.includes(p.kind) ? [{ do: 'leave', place: i, at: p.bad }] : []))))
    expect(seated(1)).toBeCloseTo(13 / 15, 6)
    expect(seated(2)).toBeCloseTo(11 / 15, 6)
    expect(seated(3)).toBeCloseTo(9 / 15, 6)
    const oneEach = share(deals(100), 'herald.matters', (form) => visit(form, (l) => [{ do: 'leave', place: l.places.findIndex((_, i) => needs(l, i)), at: 0 }]))
    expect(oneEach).toBeCloseTo(0.7, 1)
  })

  it('is a quarter of the asking for whoever brings anybody, and nothing for whoever trusts the teller', () => {
    const list = deals(100)
    const ask = (whom: (p: Place, i: number, seed: number) => number[]) => (form: Form, seed: number) =>
      visit(form, (l) => l.places.flatMap((p, i): Action[] => {
        const brought = p.doubt && needs(l, i) ? whom(p, i, seed) : []
        return needs(l, i) ? [...brought.map((who): Action => ({ do: 'bring', who, place: i })), { do: 'leave', place: i, at: brought.includes(p.source) ? p.bad : p.says }] : []
      }))
    const rest = (i: number): number[] => SEATS.filter((x) => x !== i)
    const ways = {
      anybody: ask((_, i, seed) => [createRng(seed).fork(`${i}`).pick(rest(i))]),
      'whoever sits next': ask((_, i) => [(i + 1) % 5]),
      // Sooner or later it moves, and then the thing lies right; but nobody has thought about whom to ask.
      'everybody in turn': ask((_, i) => rest(i)),
    }
    for (const [name, way] of Object.entries(ways)) expect(Math.abs(share(list, 'herald.source', way) - source.guess), name).toBeLessThan(0.05)
    expect(share(list, 'herald.source', ask(() => []))).toBe(0)
    // Going only where a finger points finds the easy ones, and those become fewer.
    const finger = (band: Band): number => share(list.filter((d) => d.band === band), 'herald.source', ask((p) => (p.doubt === 'heard' ? [p.source] : [])))
    expect([finger(1), finger(2), finger(3)].map((x) => Math.round(x * 6))).toEqual([4, 2, 1])
  })

  it('is a third of the spots for whoever always takes the same one', () => {
    for (const at of WHICH) expect(Math.abs(share(deals(100), 'herald.exact', (form) => visit(form, (l) => l.places.flatMap((p, i) => (needs(l, i) ? settled(p, i).map((a) => (a.do === 'leave' ? { ...a, at } : a)) : [])))) - exact.guess)).toBeLessThan(0.05)
  })

  it('hardly suffers from one slip', () => {
    for (const d of deals(20, 900)) {
      const form = deal(d)
      const base = best(form)
      const total = (actions: readonly Action[]): Sum => read(form, actions).evidence.reduce((sum, e) => ({ hits: sum.hits + e.hits, of: sum.of + e.of }), { hits: 0, of: 0 })
      const whole = total(base)
      base.forEach((a, at) => {
        const slips: Action[][] = [base.toSpliced(at, 1)]
        if (a.do === 'leave') slips.push(base.with(at, { ...a, at: ((a.at + 1) % 3) as Which }), base.with(at, { ...a, place: (a.place + 1) % 5 }))
        if (a.do === 'bring') slips.push(base.toSpliced(at, 0, { ...a, who: SEATS.find((x) => x !== a.place && x !== a.who) as number }))
        for (const slip of slips) {
          // Without the rope or without a family that stands there is no end; everything else goes on.
          if (a.do === 'call' || a.do === 'greet' || (a.do === 'climb' && a.ledge >= 0)) continue
          const { hits, of } = total(slip)
          expect(whole.of - hits, `${JSON.stringify(d)} ${JSON.stringify(a)}`).toBeLessThanOrEqual(4)
          expect(hits / of).toBeGreaterThan(0.85)
        }
      })
      // What was laid down wrongly can be taken up again and leaves no trace.
      const first = base.findIndex((a) => a.do === 'leave')
      const { place, at } = base[first] as Extract<Action, { do: 'leave' }>
      const mended = base.toSpliced(first, 0, { do: 'leave', place, at: ((at + 1) % 3) as Which }, { do: 'lift', place })
      expect(read(form, mended).evidence).toEqual(read(form, base).evidence)
    }
  })

  it('shows skill, and hardly minds which parallel form is dealt', () => {
    const ids = [matters.id, source.id, exact.id]
    const at = (skill: number): { mean: number[]; between: number } => {
      const sum = new Map<string, Sum>()
      const perForm: number[] = []
      for (let seed = 1; seed <= 24; seed++) {
        const form = deal({ seed: seed * 977, band: 2, family: seed % 2, free: false })
        const own = new Map<string, Sum>()
        for (let i = 0; i < 20; i++) {
          const rng = createRng(seed * 100 + i)
          const record = herald.policy(form, present(averagePerson({ briefing: skill, sharing: skill, precision: skill }), 'herald', 0, rng.fork('day')), rng.fork('hands'))
          add(sum, form, record)
          add(own, form, record, () => 'all')
        }
        const { hits, of } = own.get('all') as Sum
        perForm.push(hits / of)
      }
      const m = perForm.reduce((a, b) => a + b, 0) / perForm.length
      return { mean: ids.map((id) => (sum.get(id) as Sum).hits / (sum.get(id) as Sum).of), between: Math.sqrt(perForm.reduce((a, b) => a + (b - m) ** 2, 0) / perForm.length) }
    }
    const [low, mid, high] = [at(-1), at(0), at(1)]
    const steps = ids.map((_, i) => [(mid.mean[i] as number) - (low.mean[i] as number), (high.mean[i] as number) - (mid.mean[i] as number)])
    for (const [i, [up, further]] of steps.entries()) {
      expect(up, `${ids[i]} from low to middle`).toBeGreaterThan(0.07)
      expect(further, `${ids[i]} from middle to high`).toBeGreaterThan(i === 2 ? 0.03 : 0.07)
    }
    for (const { between } of [low, mid, high]) expect(between).toBeLessThan(0.06)
  })
})

/** Two ledges and a bit, written down by hand so that every number below can be checked by reading. */
const seat = (kind: Kind, bad: Which, from: number, doubt: Doubt | null, says: Which): Place => ({ kind, bad, source: from, doubt, says, rival: null, lost: null })
const LESSON: Form['lesson'] = { slab: 1, told: 2, goes: [{ drift: 0, told: 1 }, { drift: 2, told: 0 }, { drift: 1, told: 2 }] }
const ROAD: Form = {
  lack: false,
  lesson: LESSON,
  ledges: [
    { family: 'open', looks: ['slab', 'donkey'], need: ['slab', 'donkey'], places: [seat('slab', 0, 2, 'heard', 1), seat('thorns', 1, 1, null, 1), seat('donkey', 2, 3, 'sure', 2), seat('awning', 1, 4, 'sure', 0), seat('moths', 0, 0, 'heard', 2)] },
    // The dishes were only stored there; the lamp was under the blanket.
    { family: 'covered', looks: ['thorns', 'awning'], need: ['thorns', 'moths'], places: [seat('awning', 2, 1, 'heard', 0), seat('moths', 1, 0, 'sure', 0), seat('slab', 0, 2, null, 0), seat('thorns', 1, 4, 'heard', 1), seat('donkey', 2, 3, 'sure', 1)] },
    { family: 'open', looks: ['awning', 'moths'], need: ['awning', 'moths'], places: [seat('moths', 0, 0, null, 0), seat('awning', 1, 2, 'heard', 0), seat('donkey', 1, 1, 'sure', 0), seat('slab', 2, 4, 'sure', 2), seat('thorns', 2, 3, 'heard', 0)] },
  ],
}

describe('a visit worked out by hand', () => {
  const hearAll = SEATS.map((place): Action => ({ do: 'hear', place }))
  const lowest: Action[] = [
    { do: 'climb', ledge: 0 }, ...hearAll, { do: 'greet' },
    // Slabs: fetches the one with the cart, and covers the slab that tipped.
    { do: 'bring', who: 2, place: 0 }, { do: 'leave', place: 0, at: 0 },
    // Donkey: believes the teller, who happens to stand at the right hole.
    { do: 'leave', place: 2, at: 2 },
    // Awnings: brings somebody who was not there, and leaves a pole that this family does not need.
    { do: 'bring', who: 2, place: 3 }, { do: 'leave', place: 3, at: 1 },
  ]
  const middle: Action[] = [
    { do: 'climb', ledge: 1 }, ...hearAll,
    // Lays the rug out before the family has got up, at the drift that was shown.
    { do: 'bring', who: 4, place: 3 }, { do: 'leave', place: 3, at: 1 },
    { do: 'greet' },
    // Moths: asks the right person, and hangs the lantern beside the next crack.
    { do: 'bring', who: 0, place: 1 }, { do: 'leave', place: 1, at: 2 },
  ]

  it('is read place by place', () => {
    const { evidence, facts, flags, measures } = read(ROAD, [...lowest, ...middle, { do: 'climb', ledge: 2 }, { do: 'hear', place: 0 }, { do: 'greet' }, { do: 'climb', ledge: -1 }, { do: 'call' }])
    expect(flags).toEqual([])
    expect(evidence).toEqual([
      { observable: 'herald.matters', episode: 0, level: 1, hits: 4, of: 5, moments: ['first'] },
      { observable: 'herald.source', episode: 0, level: 1, hits: 1, of: 1 },
      { observable: 'herald.source', episode: 0, level: 3, hits: 0, of: 2 },
      { observable: 'herald.exact', episode: 0, level: 1, hits: 1, of: 1, moments: ['first'] },
      { observable: 'herald.matters', episode: 1, level: 2, hits: 5, of: 5 },
      { observable: 'herald.source', episode: 1, level: 1, hits: 1, of: 1 },
      { observable: 'herald.source', episode: 1, level: 3, hits: 1, of: 1 },
      { observable: 'herald.exact', episode: 1, level: 1, hits: 1, of: 2 },
    ])
    // Nothing lies on the top ledge, so it says nothing, neither for nor against anybody.
    expect(evidence.some((e) => e.episode === 2)).toBe(false)
    expect(facts.map(({ id, facet, count, tone, text }) => ({ id, facet, count, tone, text }))).toEqual([
      {
        id: 'herald.matters', facet: 'briefing', count: { hits: 9, of: 10 }, tone: 'strong',
        text: { en: 'At 9 of 10 places on a road, left what the people coming after needed there, and nothing else: 1 thing too many, nothing missing.', fr: 'Sur une route, à 9 endroits sur 10, a laissé ce dont les gens qui passaient ensuite avaient besoin, et rien d’autre : 1 chose en trop, rien ne manque.' },
      },
      {
        id: 'herald.source', facet: 'sharing', count: { hits: 3, of: 5 }, tone: 'plain',
        text: { en: 'For 3 of 5 things left at places known only from hearsay, first asked the person it had happened to.', fr: 'Pour 3 choses sur les 5 laissées à des endroits connus seulement par ouï-dire, a d’abord interrogé la personne à qui c’était arrivé.' },
      },
      {
        id: 'herald.exact', facet: 'precision', count: { hits: 2, of: 3 }, tone: 'plain',
        text: { en: 'Of 3 things whose spot was shown, laid 2 exactly there.', fr: 'Sur 3 choses dont l’endroit a été montré, en a posé 2 exactement là.' },
      },
    ])
    expect(measures).toMatchObject({ 'ledge1.lookedFirst': 1, 'ledge2.lookedFirst': 0, 'ledge1.tooMany': 1, 'ledge2.tooMany': 0, 'ledge1.missing': 0, 'ledge2.missing': 0, 'ledge1.again': 0 })
    expect(Object.keys(measures).some((k) => k.startsWith('ledge3'))).toBe(false)
  })

  it('leaves small scenes that really took place, about something that worked and something that did not', () => {
    const { facts } = read(ROAD, [...lowest, ...middle, { do: 'climb', ledge: 2 }, { do: 'greet' }, { do: 'call' }])
    expect(facts.map((f) => f.moment?.en)).toEqual([
      // The lantern hangs beside the wrong crack, so of the two things that changed when the family got up the dishes are told.
      'A family sits beside a cliff path, and next to them stands a tall stack of dishes. When everybody gets up to leave, the stack goes back on its shelf. On that path, one of several awnings hangs so low that it empties its sand on everything tall. A pole could lift it. You leave the pole at the wall.',
      'Somebody tells you out of which hole in the wall a donkey bit into a hat, and is quite certain of it. You leave a bunch of carrots where the story was told, and ask nobody else. The person it happened to sits further along, with a bitten straw hat.',
      'In front of you, one of several slabs tips, and swings back. You lay an old door over that slab.',
    ])
  })

  it('counts only ledges that are behind somebody who leaves', () => {
    const early = read(ROAD, [...lowest, ...middle])
    expect(early.flags.map((f) => f.id)).toEqual(['left-early'])
    expect(early.flags[0]?.text.en).toBe('Left before the rope was hauled, with 1 of 3 ledges ready.')
    expect(new Set(early.evidence.map((e) => e.episode)), 'the middle ledge was still being worked on').toEqual(new Set([0]))
    const down = read(ROAD, [...lowest, ...middle, { do: 'climb', ledge: -1 }])
    expect(new Set(down.evidence.map((e) => e.episode))).toEqual(new Set([0, 1]))
    const sitting = read(ROAD, [...lowest.filter((a) => a.do !== 'greet'), { do: 'climb', ledge: 1 }])
    expect(sitting.evidence, 'as long as a family sits, its ledge is not finished').toEqual([])
    expect(read(ROAD, []).evidence).toEqual([])
    expect(read(ROAD, []).facts).toEqual([])
  })

  it('remarks on a record that nobody can have made by looking', () => {
    const quick = read(ROAD, visit(ROAD, (l) => [{ do: 'leave', place: l.places.findIndex((_, i) => needs(l, i)), at: 0 }]).filter((a) => a.do !== 'hear'), 3)
    expect(quick.flags.map((f) => f.id)).toEqual(['too-fast'])
    const form = deal({ seed: 5, band: 2, family: 0, free: false })
    const knows = (n: number): string[] => {
      let left = n
      return read(form, visit(form, (l) => l.places.flatMap((p, i): Action[] => (needs(l, i) && p.doubt && left-- > 0 ? [{ do: 'leave', place: i, at: p.bad }] : [])))).flags.map((f) => f.id)
    }
    expect([knows(4), knows(5), knows(6)]).toEqual([[], ['known-answer'], ['known-answer']])
  })
})

describe('hands on the ledges', () => {
  const at = (s: State): LedgeLog => s.logs[0] as LedgeLog

  it('can do what a hand can do, and undo it, until the rope has called', () => {
    const start = rules.begin(ROAD)
    const act = (s: State, a: Action): State => rules.act(ROAD, s, a, 0)
    // Down in the yard nothing is within reach, and nobody sets out while a family sits.
    for (const a of [{ do: 'hear', place: 0 }, { do: 'greet' }, { do: 'leave', place: 0, at: 0 }, { do: 'call' }, { do: 'climb', ledge: -1 }, { do: 'climb', ledge: 3 }] as Action[]) expect(act(start, a), JSON.stringify(a)).toBe(start)
    let s = act(start, { do: 'climb', ledge: 0 })
    for (const a of [{ do: 'lift', place: 0 }, { do: 'bring', who: 2, place: 2 }, { do: 'bring', who: 7, place: 2 }, { do: 'leave', place: 5, at: 0 }, { do: 'climb', ledge: 0 }] as Action[]) expect(act(s, a), JSON.stringify(a)).toBe(s)
    s = act(s, { do: 'leave', place: 0, at: 1 })
    expect(act(s, { do: 'leave', place: 0, at: 0 }), 'there is only one door').toBe(s)
    s = act(s, { do: 'lift', place: 0 })
    expect(at(s).lies).toEqual([null, null, null, null, null])
    s = run(ROAD, best(ROAD))
    expect(rules.over(ROAD, s)).toBe(true)
    expect(act(s, { do: 'lift', place: 0 })).toBe(s)
  })

  it('knows a place from whoever was there, and from nobody else', () => {
    const [slab, thorns] = (ROAD.ledges[0] as Ledge).places as [Place, Place]
    const log = (more: readonly Action[]): LedgeLog => at(run(ROAD, [{ do: 'climb', ledge: 0 }, ...more]))
    expect(shown(slab, log([{ do: 'hear', place: 0 }, { do: 'bring', who: 1, place: 0 }]), 0)).toBe(false)
    expect(shown(slab, log([{ do: 'bring', who: 1, place: 0 }, { do: 'bring', who: 2, place: 0 }]), 0)).toBe(true)
    expect(shown(thorns, log([]), 1)).toBe(false)
    expect(shown(thorns, log([{ do: 'hear', place: 1 }]), 1)).toBe(true)
  })

  it('lets families walk through where the road is right, and stops them where something is missing or too much', () => {
    for (const d of deals(60)) {
      const form = deal(d)
      const done = run(form, best(form))
      const bare = run(form, visit(form, () => []))
      const full = run(form, visit(form, (l) => l.places.map((p, i): Action => ({ do: 'leave', place: i, at: p.bad }))))
      form.ledges.forEach((ledge, k) => {
        const log = (s: State): LedgeLog => s.logs[k] as LedgeLog
        expect(journey(ledge, log(done)).thirds).toBe(3)
        expect(journey(ledge, log(done)).scenes).toHaveLength(ledge.need.length)
        expect(journey(ledge, log(bare)).thirds).toBe(3 - ledge.need.length)
        expect(passing(ledge, log(full).lies).filter((p) => p === 'delayed')).toHaveLength(5 - ledge.need.length)
      })
    }
    expect(souffle(['free', 'caught', 'delayed', 'caught', 'delayed'])).toBe(0)
  })
})

describe('the lane', () => {
  const lesson = LESSON
  const work = (...actions: LaneAction[]): ReturnType<typeof enterLane> => actions.reduce(actInLane, enterLane(lesson))
  const up: LaneAction = { do: 'greet' }
  const ask: LaneAction = { do: 'bring', who: 'source' }
  const rug: LaneAction = { do: 'lay', what: 'rug', at: 0 }
  const clear: LaneAction = { do: 'lay', what: 'door', at: null }

  it('is passed by whoever looks, asks and clears the way, and by nothing less', () => {
    expect(pull(lesson, work())).toBeNull()
    expect(pull(lesson, work(up))).toEqual({ slabs: 'delayed', drifts: 'caught', proof: false })
    expect(pull(lesson, work(up, ask, rug, clear))).toEqual({ slabs: 'free', drifts: 'helped', proof: true })
    expect(pull(lesson, work(up, rug, clear)), 'luck gets Napkin through, and nobody past the lane').toEqual({ slabs: 'free', drifts: 'helped', proof: false })
    expect(pull(lesson, work(up, { do: 'bring', who: 'other' }, rug, clear))?.proof).toBe(false)
    expect(pull(lesson, work(up, ask, rug))).toMatchObject({ slabs: 'delayed', proof: false })
    // Out of all ways to leave door and rug one is right, and only once it has been shown: one go in sixteen by chance, at the very most.
    const ways = [null, ...WHICH].flatMap((door) => [null, ...WHICH].map((at) => work(up, ask, { do: 'lay', what: 'door', at: door }, { do: 'lay', what: 'rug', at })))
    expect(ways.filter((lane) => pull(lesson, lane)?.proof)).toHaveLength(1)
  })

  it('has to be looked at anew at every go, and is put right after the last', () => {
    const second = goAgain(work(up, ask, rug, clear))
    expect(second).toMatchObject({ go: 1, up: true, shown: false, door: null, rug: 0 })
    expect(pull(lesson, second)?.proof).toBe(false)
    expect(pull(lesson, putRight(lesson, goAgain(second)))).toEqual({ slabs: 'free', drifts: 'helped', proof: true })
    for (const d of deals(100)) {
      const { slab, told, goes } = deal(d).lesson
      expect(told, 'the man with the hat tells it beside a wrong one').not.toBe(slab)
      expect(goes.every((g) => g.told !== g.drift)).toBe(true)
      expect(new Set(goes.map((g) => g.drift)).size).toBe(3)
    }
  })
})

describe('who and what one sees', () => {
  it('gives every ledge five people of its own, and the marks to whom they belong', () => {
    for (const d of deals(30)) {
      const { ledges, lack } = deal(d)
      const cast = castOf(d.seed, ledges)
      expect(cast.map((five) => five.length)).toEqual([5, 5, 5])
      expect(new Set(cast.flat().map((x) => x.id)).size).toBe(15)
      ledges.forEach((ledge, k) => {
        ledge.places.forEach((p) => expect(markOf(ledge, p.source)).toBe(lack ? story.LOSSES[p.lost ?? 'boot'].mark : story.WORDS[p.kind].mark))
        const told = SEATS.map((i) => toldAt(ledge, k, i))
        const last = told.map((x) => x.lines.at(-1)?.en)
        expect(new Set(last).size, 'nobody ends a story in the words of their neighbour').toBe(5)
        const seen = standing(ledge, lack)
        expect(seen.along).toHaveLength(lack ? 5 - ledge.need.length : ledge.need.length)
        expect(seen.turns).toHaveLength(ledge.family === 'open' ? 0 : 2)
        expect(sitting(ledge, lack)).toHaveLength(seen.along.length)
      })
    }
  })

  it('is told on paper in both languages, without a blank, a mark of excitement or a typewriter’s apostrophe', () => {
    const everything = (form: Form): Action[] => visit(form, (l) => l.places.flatMap((p, i): Action[] => [...SEATS.filter((x) => x !== i).map((who): Action => ({ do: 'bring', who, place: i })), { do: 'leave', place: i, at: p.bad }]))
    for (const lang of ['en', 'fr'] as const) {
      setLang(lang)
      for (const d of deals(2, 70)) {
        const form = deal(d)
        const actions = everything(form)
        const stops = actions.flatMap((a, i) => (a.do === 'climb' || a.do === 'call' ? [i, i + 1] : []))
        for (const n of new Set([0, ...stops, actions.length])) {
          for (const known of [true, false]) {
            const page = renderToStaticMarkup(createElement(Plain, { form, state: run(form, actions.slice(0, n)), act: () => rules.begin(form), clock: () => 0, tale: { house: { en: 'House', fr: 'Maison' }, role: { en: 'role', fr: 'rôle' }, act: 'middle', seed: d.seed }, known, proven: () => {} }))
            const text = page.replace(/<[^>]+>/g, ' ')
            expect(text).not.toMatch(/[{}!—]|undefined|NaN|\[object|&#x27;/)
            // Words that French writes as one.
            if (lang === 'fr') expect(text).not.toMatch(/\s(?:de|à) les? /)
            expect(text.length).toBeGreaterThan(400)
          }
        }
      }
    }
    setLang('en')
  })

  it('is written with care', () => {
    const texts = (x: unknown): Text[] => (x === null || typeof x !== 'object' ? [] : 'en' in x && 'fr' in x ? [x as Text] : Object.values(x).flatMap(texts))
    const all = texts(Object.fromEntries(Object.entries(story).filter(([, x]) => typeof x !== 'function')))
    expect(all.length).toBeGreaterThan(150)
    for (const { en, fr } of all) {
      for (const s of [en, fr]) expect(s).not.toMatch(/['!—–]/)
      expect(fr, 'a space before double marks').not.toMatch(/[\p{L}\d)][;:!?]/u)
    }
  })
})
