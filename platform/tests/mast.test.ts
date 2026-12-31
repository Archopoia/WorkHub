import { describe, expect, it } from 'vitest'
import { createRng, type Rng } from '@/core/rng'
import type { Text } from '@/i18n/text'
import type { Evidence, Reading } from '@/science/evidence'
import { averagePerson, present } from '@/science/people'
import type { Band, Timed } from '@/stations/contract'
import { mast } from '@/stations/mast'
import { callUp } from '@/stations/mast/crews'
import { act, begin, hauled, lineOf, over, toCome, waving, type Action, type Crew, type Form, type State } from '@/stations/mast/pull'
import { again, demonstrated, HINGES_LINE, lookedAt, pedlarsOf, PRACTICE, stands } from '@/stations/mast/scene'
import type { Line, LineKind } from '@/stations/mast/song'
import * as story from '@/stations/mast/story'

const { rules } = mast
const BANDS = [1, 2, 3] as const
const WORKS = [0, 1, 2, 3] as const
const ALL = 0
const LEAST = 1
const SETS = [ALL, LEAST].flatMap((family) => BANDS.map((band) => ({ family, band })))

/** Five hundred forms of every band and set of rules, dealt once. */
const dealt = new Map<string, Form[]>()
function forms(family: number, band: Band, n = 500): Form[] {
  const key = `${family} ${band}`
  const list = dealt.get(key) ?? Array.from({ length: 500 }, (_, seed) => rules.deal({ seed, band, family, free: false }))
  dealt.set(key, list)
  return list.slice(0, n)
}
const everywhere = (n: number): Form[] => SETS.flatMap(({ family, band }) => forms(family, band, n))

/** The promises some form breaks, by name. */
function broken(list: readonly Form[], promises: (form: Form) => Array<Record<string, boolean>>): string[] {
  return [...new Set(list.flatMap((form) => promises(form).flatMap((x) => Object.entries(x).flatMap(([name, kept]) => (kept ? [] : [name])))))]
}

const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0)
const mean = (list: readonly number[]): number => sum(list) / list.length
const others = (rope: number): number[] => WORKS.filter((x) => x !== rope)
const near = (share: number, guess: number, by = 0.05): boolean => Math.abs(share - guess) < by

// What a crew brings in, worked out here once more so that the rules do not vouch for themselves.

const ORDERS = WORKS.flatMap((a) => WORKS.flatMap((b) => WORKS.flatMap((c) => WORKS.map((d) => [a, b, c, d])))).filter((order) => new Set(order).size === 4)
const can = (form: Form, who: number, work: number): number => form.can[who]?.[work] as number
const each = (form: Form, posts: readonly number[]): number[] => posts.map((who, work) => can(form, who, work))
const brings = (form: Form, posts: readonly number[], law = form.law): number => (law === 'all' ? sum(each(form, posts)) : Math.min(...each(form, posts)))
/** posts[work] = person, for all 24 ways to spread four people. */
const ways = (who: readonly number[]): number[][] => ORDERS.map((order) => order.map((i) => who[i] as number))
const most = (form: Form, who: readonly number[], law = form.law): number => Math.max(...ways(who).map((posts) => brings(form, posts, law)))
function best(form: Form, who: readonly number[], law = form.law): number[][] {
  const all = ways(who)
  const each = all.map((posts) => brings(form, posts, law))
  const top = Math.max(...each)
  return all.filter((_, i) => each[i] === top)
}
/** Share of the two points of a crew. */
const earned = (form: Form, posts: readonly number[], top = most(form, posts)): number => Math.max(0, 2 - (top - brings(form, posts))) / 2
const home = (form: Form, { who }: Crew): number[] => WORKS.map((work) => who.find((p) => form.likes[p] === work) as number)
/** How the crew before stood, with the newcomer in the gap. */
const asLastTime = (form: Form, k: number, posts: readonly number[]): number[] => posts.map((p) => form.crews[k]?.who[form.crews[k - 1]?.who.indexOf(p) ?? 0] as number)

// Ways to play. Whoever is not careful still knows every number: only the thinking is left out.

interface Player {
  /** Who shall stand at which work when the song begins. */
  place: (form: Form, s: State, rng: Rng) => readonly number[]
  /** Which rope gets help: asked when a line begins, and once more when a rope has run out late. */
  go: (line: Line, s: State, rng: Rng) => number | null
  /** Second set: from which rope the helper comes. */
  fetch: (line: Line, s: State, rope: number, rng: Rng) => number
}

const lowest = (s: State): number => s.out.indexOf(Math.max(...s.out))
const careful: Player = { place: (form, s) => best(form, s.posts)[0] as number[], go: (_, s) => lowest(s), fetch: (line) => line.free as number }

function visit(form: Form, change: Partial<Player> = {}, rng: Rng = createRng(1)): Timed<Action>[] {
  const { place, go, fetch } = { ...careful, ...change }
  const record: Timed<Action>[] = []
  let s = begin(form)
  const does = (a: Action): void => {
    record.push({ t: 4 * record.length + 4, a })
    s = act(form, s, a, 4 * record.length)
  }
  const help = (line: Line): void => {
    const rope = go(line, s, rng)
    if (rope === null || rope === s.help?.rope) return
    does(form.law === 'all' ? { do: 'hand', rope } : { do: 'lend', who: s.posts[fetch(line, s, rope, rng)] as number, rope })
  }
  while (!over(form, s)) {
    if (s.phase === 'place') {
      place(form, s, rng).forEach((who, work) => s.posts[work] !== who && does({ do: 'lead', who, work }))
      does({ do: 'raise' })
    }
    const line = lineOf(form, s) as Line
    help(line)
    if (toCome(line, s)) {
      does({ do: 'slip' })
      help(line)
    }
    does({ do: 'heave' })
  }
  return record
}

/** The same visit told once more, with other actions in place of some of them. */
function retold(form: Form, record: readonly Timed<Action>[], tell: (a: Action, s: State, i: number) => readonly Action[]): Timed<Action>[] {
  let s = begin(form)
  return record.flatMap(({ t, a }, i) =>
    tell(a, s, i).map((b) => {
      s = act(form, s, b, t)
      return { t, a: b }
    }),
  )
}

/** What several readings add up to, by observable, or by observable and level. */
function tally(readings: readonly Reading[]): (key: string) => { hits: number; of: number; share: number } {
  const found = new Map<string, { hits: number; of: number }>()
  for (const e of readings.flatMap((r) => r.evidence))
    for (const key of [e.observable, `${e.observable} ${e.level}`]) {
      const so = found.get(key) ?? { hits: 0, of: 0 }
      found.set(key, { hits: so.hits + e.hits, of: so.of + e.of })
    }
  return (key) => {
    const { hits, of } = found.get(key) ?? { hits: 0, of: 0 }
    return { hits, of, share: hits / of }
  }
}
const played = (list: readonly Form[], change: Partial<Player>): ReturnType<typeof tally> => tally(list.map((form, i) => rules.read(form, visit(form, change, createRng(i)))))

const SCORED = ['mast.plan', 'mast.need', 'mast.watch', 'mast.spare'] as const

describe('the crews of the mast', () => {
  it('are made of seven people as the sheet describes them', () => {
    const promises = (form: Form): Array<Record<string, boolean>> => {
      const fresh = form.crews.map(({ who }, k) => who.filter((p) => k > 0 && !form.crews[k - 1]?.who.includes(p)))
      return [
        {
          'seven people, and all of them haul': form.can.length === 7 && new Set(form.crews.flatMap(({ who }) => who)).size === 7,
          'one newcomer a crew': fresh.map((list) => list.length).join() === '0,1,1,1',
          'nobody leaves right after they came': fresh.slice(1, 3).every(([p], k) => form.crews[k + 2]?.who.includes(p as number)),
        },
        ...form.can.map((row) => ({
          'whole knots, three at most': row.every((v) => Number.isInteger(v) && v >= 0 && v <= 3),
          'everybody is good at something': Math.max(...row) >= 2,
          'everybody is no use at one work or two': [1, 2].includes(row.filter((v) => v === 0).length),
        })),
      ]
    }
    expect(broken(everywhere(500), promises)).toEqual([])
  })

  it('stand wrongly where they like to be, and rightly in hardly more than one way', () => {
    const promises = (form: Form): Array<Record<string, boolean>> => {
      const all = form.law === 'all'
      return form.crews.map((crew, k) => {
        const start = home(form, crew)
        const top = most(form, crew.who)
        return {
          'four people like four works': start.every((p) => p !== undefined),
          'staying there earns nothing': earned(form, start, top) === 0,
          'two or three bring in little there': [2, 3].includes(each(form, start).filter((v) => v <= 1).length),
          'every work has somebody for it': WORKS.every((work) => crew.who.some((p) => can(form, p, work) >= 2)),
          'the best way is one, or three at most': best(form, crew.who).length <= (all ? 1 : 3),
          'the weakest side can bring in two': all || top === 2,
          'any way earns next to nothing': mean(ways(crew.who).map((posts) => earned(form, posts, top))) <= (all ? 7 : 6) / 48,
          'last time does not help': k === 0 || best(form, form.crews[k - 1]?.who ?? []).every((posts) => earned(form, asLastTime(form, k, posts), top) <= 0.5),
          'the queue has something left to do': crew.rest === 3 * top + (all ? 2 : 1),
        }
      })
    }
    expect(broken(everywhere(500), promises)).toEqual([])
  })

  it('come in the kinds of their band, each named after the shortcut that fails there', () => {
    interface Haul {
      who: number
      work: number
    }
    /** What it earns to take one strong haul after the other, equal ones in every order. `among`: what somebody chooses from at each step. */
    const greedy = (form: Form, crew: Crew, among: (left: Haul[]) => Haul[][], placed: Haul[] = []): number => {
      if (placed.length === 4) return earned(form, WORKS.map((work) => placed.find((h) => h.work === work)?.who as number))
      const left = crew.who.flatMap((who) => WORKS.map((work) => ({ who, work }))).filter((h) => !placed.some((x) => x.who === h.who || x.work === h.work))
      return mean(
        among(left).map((some) => {
          const strong = Math.max(...some.map((h) => can(form, h.who, h.work)))
          return mean(some.filter((h) => can(form, h.who, h.work) === strong).map((h) => greedy(form, crew, among, [...placed, h])))
        }),
      )
    }
    const oneAfterTheOther = (key: 'who' | 'work') => (left: Haul[]) => [...new Set(left.map((h) => h[key]))].map((x) => left.filter((h) => h[key] === x))
    /** The two that gain most change places, as long as it gets better. */
    const twoAtATime = (form: Form, posts: number[]): number => {
      const next = WORKS.flatMap((a) => WORKS.filter((b) => b > a).map((b) => posts.with(a, posts[b] as number).with(b, posts[a] as number)))
      const top = Math.max(...next.map((x) => brings(form, x)))
      return top <= brings(form, posts) ? earned(form, posts) : mean(next.filter((x) => brings(form, x) === top).map((x) => twoAtATime(form, x)))
    }
    const promises = (form: Form): Array<Record<string, boolean>> =>
      form.crews.map((crew) => {
        const all = form.law === 'all'
        const strongest = greedy(form, crew, (left) => [left])
        const swapped = twoAtATime(form, home(form, crew))
        return {
          'plain: the strongest haul first will nearly do': crew.kind !== 'plain' || strongest >= (all ? 0.9 : 0.5),
          'tempting: it will not do': crew.kind !== 'tempting' || strongest <= (all ? 0.34 : 0.3),
          'knotted: it will not do either': crew.kind !== 'knotted' || strongest <= 0.4,
          'plain and tempting: two at a time will do': crew.kind === 'knotted' || swapped >= 0.75,
          'knotted: two at a time get stuck': crew.kind !== 'knotted' || swapped <= 0.5,
          'one after the other earns half at the most': !all || crew.kind === 'plain' || (['who', 'work'] as const).every((key) => greedy(form, crew, oneAfterTheOther(key)) <= 0.55),
        }
      })
    expect(broken(everywhere(40), promises)).toEqual([])
    const KINDS = { 1: 'plain plain tempting tempting', 2: 'plain tempting tempting knotted', 3: 'tempting tempting knotted knotted' }
    for (const { family, band } of SETS) expect(new Set(forms(family, band).map(({ crews }) => crews.map((crew) => crew.kind).join(' ')))).toEqual(new Set([KINDS[band]]))
  })

  it('are found long before the search gives up', () => {
    const beginnings = Array.from({ length: 40 }, (_, seed) => callUp(createRng(seed), seed % 2 ? 'all' : 'least', ['tempting', 'tempting', 'knotted', 'knotted']).beginnings)
    expect(Math.max(...beginnings)).toBeLessThan(2_000)
  })

  it('differ from visit to visit, also once works and people have been renamed', () => {
    const face = ({ can: rows, crews }: Form): string => crews.map(({ who }) => ORDERS.map((order) => who.map((p) => order.map((work) => rows[p]?.[work]).join('')).sort().join()).sort()[0]).join('|')
    for (const { family, band } of SETS) expect(new Set(forms(family, band, 80).map(face)).size).toBeGreaterThanOrEqual(75)
  })
})

describe('the hauling song', () => {
  it('has the lines of its band, and every pull opens with an easy one', () => {
    const KINDS: readonly LineKind[] = ['one', 'both', 'two', 'late', 'lure']
    const LINES = { 1: '3 3 2 2 2', 2: '2 2 2 3 3', 3: '1 1 4 3 3' }
    for (const { family, band } of SETS) {
      const songs = forms(family, band).map(({ crews }) => crews.map((crew) => crew.lines.map((line) => line.kind)))
      expect(new Set(songs.map((song) => KINDS.map((kind) => song.flat().filter((x) => x === kind).length).join(' ')))).toEqual(new Set([LINES[band]]))
      expect(new Set(songs.flatMap((song) => song.map((lines) => lines[0])))).toEqual(new Set(band === 3 ? ['one', 'both', 'two'] : ['one', 'both']))
    }
  })

  it('makes every rope the neediest three times, and only the ropes say which one it is', () => {
    const promises = (form: Form): Array<Record<string, boolean>> => {
      const lines = form.crews.flatMap((crew) => crew.lines)
      const needy = lines.map(({ runs }) => runs.reduce((a, b) => (b.by > a.by ? b : a)))
      return [
        {
          'every rope three times': WORKS.every((rope) => needy.filter((run) => run.rope === rope).length === 3),
          'none twice running': needy.every((run, i) => run.rope !== needy[i - 1]?.rope),
        },
        ...lines.map(({ kind, runs, waves, free }, i) => {
          const { rope, by, late } = needy[i] as (typeof needy)[number]
          const lesser = runs.filter((run) => run.rope !== rope)
          const caller = waves.find((x) => x !== rope)
          const alone = kind === 'one' || kind === 'both'
          return {
            'two knots or three, and every other rope fewer': [2, 3].includes(by) && lesser.every((run) => run.by >= 1 && run.by < by),
            'one and both: nothing else runs out': alone ? lesser.length === 0 : lesser.length > 0,
            'late: the larger one goes last': late === (kind === 'late'),
            'lure: the caller goes last': lesser.filter((run) => run.late).map((run) => run.rope).join() === (kind === 'lure' ? `${caller}` : ''),
            'who loses most waves in one kind only': waves.includes(rope) === (kind === 'both') && waves.length === (kind === 'both' ? 2 : 1),
            'the other caller has lost less, or nothing': lesser.some((run) => run.rope === caller) === !alone,
            'who can be spared has lost nothing and does not wave': form.law === 'all' ? free === null : free !== null && !waves.includes(free) && !runs.some((run) => run.rope === free),
          }
        }),
      ]
    }
    expect(broken(everywhere(500), promises)).toEqual([])
  })
})

describe('playing the mast well', () => {
  it('earns every chance there is, on five hundred forms of every band and set of rules', () => {
    const CHANCES = { 1: '8 8 4', 2: '8 6 6', 3: '8 6 6' }
    for (const { family, band } of SETS) {
      const readings = forms(family, band).map((form) => rules.read(form, visit(form)))
      expect(readings.flatMap((r) => r.evidence).filter((e) => e.hits < e.of)).toEqual([])
      expect(readings.flatMap((r) => r.facts).filter((fact) => fact.tone !== 'strong')).toEqual([])
      expect(new Set(readings.map((r) => SCORED.map((id) => tally([r])(id).of).join(' ')))).toEqual(new Set([`${CHANCES[band]} ${family === LEAST ? 12 : 0}`]))
    }
  })

  it('is paid by the knot: each of the 24 ways earns two points less what it is short of the best', () => {
    for (const form of everywhere(6))
      for (let i = 0; i < 24; i++) {
        const { evidence } = rules.read(form, visit(form, { place: (_, s) => ways(form.crews[s.at]?.who ?? [])[i] as number[] }))
        expect(evidence.filter((e) => e.observable === 'mast.plan').map((e) => e.hits / e.of)).toEqual(form.crews.map((crew) => earned(form, ways(crew.who)[i] as number[])))
      }
  })

  it('is not given away: a visit offers what the place says of itself', () => {
    for (const band of BANDS) {
      const says = new Map<string, number>()
      for (const y of mast.yields(band)) says.set(`${y.observable} ${y.level}`, (says.get(`${y.observable} ${y.level}`) ?? 0) + y.of)
      for (const form of forms(ALL, band, 20)) {
        const got = tally([rules.read(form, visit(form))])
        for (const [key, of] of says) expect(got(key).of, key).toBe(of)
        expect(sum([...says.values()])).toBe(20)
      }
    }
  })
})

describe('playing the mast without thinking', () => {
  const plans = (family: number, place: Player['place']): number[] => BANDS.map((band) => played(forms(family, band, 60), { place })('mast.plan').share)

  it('earns what chance promises when people stand anywhere, and nothing when they are left alone', () => {
    for (const family of [ALL, LEAST]) {
      expect(plans(family, (_, s) => s.posts)).toEqual([0, 0, 0])
      expect(plans(family, (_, s, rng) => rng.shuffle(s.posts)).every((share) => near(share, 0.07))).toBe(true)
    }
  })

  it('does not pay for a habit that looks at one person at a time', () => {
    const strongestOf = (list: readonly number[], value: (x: number) => number, rng: Rng): number => {
      const top = Math.max(...list.map(value))
      return rng.pick(list.filter((x) => value(x) === top))
    }
    const peopleInTurn: Player['place'] = (form, s, rng) => {
      const posts = s.posts.map(() => -1)
      for (const who of rng.shuffle(s.posts)) posts[strongestOf(WORKS.filter((work) => posts[work] === -1), (work) => can(form, who, work), rng)] = who
      return posts
    }
    const worksInTurn: Player['place'] = (form, s, rng) => {
      const posts = s.posts.map(() => -1)
      for (const work of rng.shuffle(WORKS)) posts[work] = strongestOf(s.posts.filter((who) => !posts.includes(who)), (who) => can(form, who, work), rng)
      return posts
    }
    const strongestFirst: Player['place'] = (form, s, rng) => {
      const posts = s.posts.map(() => -1)
      while (posts.includes(-1)) {
        const left = s.posts.filter((who) => !posts.includes(who)).flatMap((who) => WORKS.filter((work) => posts[work] === -1).map((work) => 10 * who + work))
        const haul = strongestOf(left, (x) => can(form, Math.floor(x / 10), x % 10), rng)
        posts[haul % 10] = Math.floor(haul / 10)
      }
      return posts
    }
    const lastTime: Player['place'] = (form, s) => (s.at === 0 ? s.posts : asLastTime(form, s.at, best(form, form.crews[s.at - 1]?.who ?? [])[0] as number[]))
    const HABITS: Array<{ habit: string; place: Player['place']; all: number; least: number }> = [
      { habit: 'the same two change every time', place: (_, s) => s.posts.with(0, s.posts[1] as number).with(1, s.posts[0] as number), all: 0.12, least: 0.22 },
      { habit: 'what was best last time', place: lastTime, all: 0.22, least: 0.25 },
      { habit: 'one person after the other', place: peopleInTurn, all: 0.55, least: 0.5 },
      { habit: 'one work after the other', place: worksInTurn, all: 0.6, least: 0.45 },
      { habit: 'the strongest haul first', place: strongestFirst, all: 0.7, least: 0.35 },
      { habit: 'the best way under the other rules', place: (form, s) => best(form, s.posts, form.law === 'all' ? 'least' : 'all')[0] as number[], all: 0.55, least: 0.7 },
    ]
    for (const { habit, place, all, least } of HABITS) {
      expect(Math.max(...plans(ALL, place)), `${habit}, all together`).toBeLessThan(all)
      expect(Math.max(...plans(LEAST, place)), `${habit}, all level`).toBeLessThan(least)
    }
  })

  it('earns a quarter of the lines at any rope, less where people wave, and half of the late ones by staying', () => {
    const anyone: Player['fetch'] = (_line, _s, rope, rng) => rng.pick(others(rope))
    for (const { family, band } of SETS) {
      const lines = (go: Player['go']): ReturnType<typeof tally> => played(forms(family, band, 80), { go, fetch: anyone })
      const chance = lines((_line, _s, rng) => rng.int(0, 3))
      const same = lines(() => 2)
      for (const id of ['mast.need', 'mast.watch']) expect(near(chance(id).share, 0.25) && near(same(id).share, 0.25, 0.08), id).toBe(true)
      if (family === LEAST) expect(near(chance('mast.spare').share, 0.33)).toBe(true)
      const waved = lines((line, s, rng) => (waving(line, s).length > 0 ? rng.pick(waving(line, s)) : null))
      expect(waved('mast.need').share).toBeLessThan(0.25)
      expect(waved('mast.watch').share).toBe(0)
      const stayed = lines((_line, s) => s.help?.rope ?? lowest(s))
      const last = lines((line, s) => (s.help ? (line.runs.find((run) => run.late)?.rope ?? s.help.rope) : lowest(s)))
      expect([stayed('mast.watch').share, last('mast.watch').share]).toEqual([0.5, 0.5])
    }
  })

  it('leaves nothing to say about whoever only waves to Hinge and watches', () => {
    for (const form of everywhere(20)) {
      const watched = rules.read(form, visit(form, { place: (_, s) => s.posts, go: () => null }))
      expect([watched.evidence, watched.facts, watched.flags.map((flag) => flag.id)]).toEqual([[], [], ['idle']])
      const placed = rules.read(form, visit(form, { go: () => null }))
      expect(new Set(placed.evidence.map((e) => e.observable))).toEqual(new Set(['mast.plan']))
    }
  })
})

describe('people at the mast', () => {
  /** Visits of somebody who is so many standard deviations above the average in everything the place speaks about. */
  const visits = (list: readonly Form[], skill: number, runs: number): Reading[] => {
    const person = averagePerson({ leading: skill, judgement: skill, support: skill, empathy: skill, learning: skill })
    return list.flatMap((form, i) =>
      Array.from({ length: runs }, (_, run) => {
        const rng = createRng(1000 * run + i)
        return rules.read(form, mast.policy(form, present(person, 'mast', 0, rng.fork('day')), rng.fork('hands')))
      }),
    )
  }

  it('show it when they are a standard deviation better or worse, in everything that is counted', () => {
    const [low, usual, high] = [-1, 0, 1].map((skill) => tally(visits(everywhere(30), skill, 1))) as [ReturnType<typeof tally>, ReturnType<typeof tally>, ReturnType<typeof tally>]
    for (const id of SCORED) {
      expect(usual(id).share - low(id).share, id).toBeGreaterThan(0.08)
      expect(high(id).share - usual(id).share, id).toBeGreaterThan(0.08)
    }
  })

  it('hardly notice which form of a band they have got', () => {
    for (const family of [ALL, LEAST]) {
      const shares = forms(family, 2, 16).map((form) => {
        const evidence = visits([form], 0, 30).flatMap((r) => r.evidence)
        return sum(evidence.map((e) => e.hits)) / sum(evidence.map((e) => e.of))
      })
      expect(Math.sqrt(mean(shares.map((x) => (x - mean(shares)) ** 2)))).toBeLessThan(0.07)
    }
  })
})

describe('a record of the mast', () => {
  const total = (evidence: readonly Evidence[]): { hits: number; of: number } => ({ hits: sum(evidence.map((e) => e.hits)), of: sum(evidence.map((e) => e.of)) })
  const helps = (a: Action): boolean => a.do === 'hand' || a.do === 'lend'

  it('forgives a hand on the wrong rope, a step back, and one slip', () => {
    /** The same help at a rope where nobody needs it so much. */
    const elsewhere = (form: Form, a: Action, s: State): Action =>
      a.do === 'hand' || a.do === 'lend' ? { ...a, rope: WORKS.find((rope) => rope !== a.rope && rope !== lineOf(form, s)?.free) as number } : a
    for (const form of everywhere(10)) {
      const record = visit(form)
      const clean = rules.read(form, record).evidence
      const { hits, of } = total(clean)
      // Somebody led away and back again, and every time the wrong rope first.
      const [a, b] = home(form, form.crews[0] as Crew) as [number, number]
      const wavering = retold(form, record, (x, s, i) => [...(i === 0 ? [{ do: 'lead', who: a, work: 1 } as const, { do: 'lead', who: b, work: 1 } as const] : []), ...(helps(x) ? [elsewhere(form, x, s)] : []), x])
      expect(rules.read(form, wavering).evidence).toEqual(clean)
      // One haul with the help at the wrong rope costs one chance.
      const at = record.findIndex((x, i) => helps(x.a) && record[i + 1]?.a.do === 'heave')
      expect(total(rules.read(form, retold(form, record, (x, s, i) => [i === at ? elsewhere(form, x, s) : x])).evidence)).toEqual({ hits: hits - 1, of })
      // A song begun before anybody was led anywhere costs that one arrangement.
      expect(total(rules.read(form, visit(form, { place: (f, s, rng) => (s.at === 0 ? s.posts : careful.place(f, s, rng)) })).evidence)).toEqual({ hits: hits - 2, of })
    }
  })

  it('takes no notice of what cannot be done', () => {
    for (const family of [ALL, LEAST]) {
      const form = forms(family, 2)[0] as Form
      const start = begin(form)
      const absent = form.can.findIndex((_, p) => !start.posts.includes(p))
      const [here] = start.posts as [number]
      const place: Action[] = [
        { do: 'lead', who: here, work: 0 }, { do: 'lead', who: here, work: 4 }, { do: 'lead', who: here, work: -1 }, { do: 'lead', who: here, work: 1.5 }, { do: 'lead', who: here, work: Number.NaN },
        { do: 'lead', who: absent, work: 1 }, { do: 'lead', who: 99, work: 1 }, { do: 'hand', rope: 1 }, { do: 'lend', who: here, rope: 1 }, { do: 'slip' }, { do: 'heave' },
      ]
      for (const a of place) expect(act(form, start, a, 1), JSON.stringify(a)).toBe(start)
      const sung = act(form, start, { do: 'raise' }, 1)
      const pull: Action[] = [
        { do: 'raise' }, { do: 'lead', who: here, work: 1 }, { do: 'hand', rope: null }, { do: 'hand', rope: 4 }, { do: 'lend', who: here, rope: null }, { do: 'lend', who: here, rope: 0 }, { do: 'lend', who: absent, rope: 1 },
        family === ALL ? { do: 'lend', who: here, rope: 1 } : { do: 'hand', rope: 1 },
      ]
      for (const a of pull) expect(act(form, sung, a, 2), JSON.stringify(a)).toBe(sung)
      const held = act(form, sung, family === ALL ? { do: 'hand', rope: 2 } : { do: 'lend', who: here, rope: 2 }, 3)
      expect(held).not.toBe(sung)
      expect(act(form, held, family === ALL ? { do: 'hand', rope: 2 } : { do: 'lend', who: here, rope: 2 }, 4)).toBe(held)
      const done = visit(form).reduce((s, { a, t }) => act(form, s, a, t), start)
      for (const a of [...place, ...pull]) expect(act(form, done, a, 999), JSON.stringify(a)).toBe(done)
    }
  })

  it('does not let the crew haul before the late rope has run out', () => {
    for (const form of everywhere(10)) {
      let s = begin(form)
      for (const { a, t } of visit(form)) {
        const line = lineOf(form, s)
        const coming = line && toCome(line, s)
        if (coming) {
          expect(act(form, s, { do: 'heave' }, t)).toBe(s)
          expect(waving(line, s)).not.toContain(coming.rope)
          expect(act(form, s, { do: 'slip' }, t).out[coming.rope]).toBe(coming.by)
        } else if (line) expect(act(form, s, { do: 'slip' }, t)).toBe(s)
        s = act(form, s, a, t)
      }
    }
  })

  it('reads the same however long somebody took', () => {
    for (const form of everywhere(5)) {
      const record = visit(form, { go: (_line, s, rng) => (rng.chance(0.6) ? lowest(s) : rng.int(0, 3)) })
      const [quick, slow] = [record, record.map(({ t, a }) => ({ t: t * 9, a }))].map((x) => rules.read(form, x)) as [Reading, Reading]
      expect([slow.evidence, slow.facts, slow.flags]).toEqual([quick.evidence, quick.facts, quick.flags])
    }
  })

  it('says who left early, who hardly held a rope, and who knew every answer beforehand', () => {
    const form = forms(ALL, 2)[0] as Form
    const record = visit(form)
    const flags = (x: readonly Timed<Action>[]): string[] => rules.read(form, x).flags.map((flag) => `${flag.id}: ${flag.text.en}`)
    expect(rules.read(form, [])).toMatchObject({ evidence: [], facts: [] })
    expect(flags([])).toEqual(['left-early: Left after 0 of 4 pulls.'])
    const second = record.findIndex((_, i) => record.slice(0, i + 1).filter((x) => x.a.do === 'heave').length === 6)
    expect(flags(record.slice(0, second + 1))).toEqual(['left-early: Left after 2 of 4 pulls.'])
    expect(new Set(rules.read(form, record.slice(0, second + 1)).evidence.map((e) => e.episode))).toEqual(new Set([0, 1, 2, 3]))
    expect(flags(record)).toEqual(['known-answer: Every crew was led straight to the places where it brings in most, without a single trial.'])
    // One trial that was not needed, and nobody can say so any more.
    const [a, b] = home(form, form.crews[0] as Crew) as [number, number]
    expect(flags([{ t: 1, a: { do: 'lead', who: a, work: 1 } }, { t: 2, a: { do: 'lead', who: b, work: 1 } }, ...record])).toEqual([])
    // Hands off the ropes in two lines of the last pull.
    const last = record.flatMap((x, i) => (helps(x.a) ? [i] : [])).slice(-2)
    const less = rules.read(form, record.filter((_, i) => !last.includes(i)))
    expect(less.evidence.some((e) => e.episode === 7)).toBe(record.filter((x, i) => helps(x.a) && i > record.findLastIndex((y) => y.a.do === 'raise')).length - 2 >= 2)
  })

  it('keeps knotted crews for applications, and lets learning speak in the first pull only', () => {
    for (const { family, band } of SETS) {
      for (let seed = 0; seed < 5; seed++) {
        const form = rules.deal({ seed, band, family, free: true })
        expect(form.crews.some((crew) => crew.kind === 'knotted')).toBe(false)
        expect(rules.read(form, visit(form)).evidence.some((e) => e.kept)).toBe(false)
      }
      for (const form of forms(family, band, 10)) {
        const { evidence } = rules.read(form, visit(form))
        for (const e of evidence) {
          expect(e.kept ?? false).toBe(e.observable === 'mast.plan' && e.level === 3)
          expect(e.moments ?? []).toEqual(e.episode <= 1 && e.observable !== 'mast.need' ? ['first'] : [])
          expect(e.episode % 2).toBe(e.observable === 'mast.plan' ? 0 : 1)
        }
      }
    }
  })

  it('remembers the work the first person was led to', () => {
    const form = forms(ALL, 1)[0] as Form
    const record = visit(form)
    const first = record[0]?.a
    expect(first?.do === 'lead' && mast.echo.of(record.map((x) => x.a)) === first.work).toBe(true)
    expect(mast.echo.of([{ do: 'raise' }, { do: 'hand', rope: 1 }])).toBeNull()
  })
})

describe('two visits worked out by hand', () => {
  /** Runs three lines of a song. `help`: where help is before each haul, first when the line begins and then after a rope ran out late. */
  const sung = (at: number, lines: ReadonlyArray<ReadonlyArray<Action | null>>): Timed<Action>[] =>
    lines.flatMap(([first, ...later], i): Timed<Action>[] => {
      const actions = [first, ...later.flatMap((a): Array<Action | null | undefined> => [{ do: 'slip' }, a]), { do: 'heave' } as const]
      return actions.flatMap((a, k) => (a ? [{ t: at + 20 * i + k, a }] : []))
    })
  const hand = (rope: number): Action => ({ do: 'hand', rope })
  const line = (kind: LineKind, runs: ReadonlyArray<readonly [rope: number, by: number]>, waves: number[], free: number | null = null): Line => ({
    kind,
    runs: runs.map(([rope, by], i) => ({ rope, by, late: i === 1 && (kind === 'late' || kind === 'lure') })),
    waves,
    free,
  })

  // Works: long rope, winch, cart, crane. The first four like them in this order and bring in nothing there.
  const together: Form = {
    law: 'all',
    likes: [0, 1, 2, 3, 1],
    can: [[0, 2, 0, 3], [2, 0, 0, 0], [1, 3, 0, 1], [3, 0, 2, 0], [1, 2, 3, 0]],
    crews: [
      // Best is 2 + 3 + 2 + 3 = 10: the second, the third, the fourth, the first.
      { kind: 'plain', who: [0, 1, 2, 3], rest: 32, lines: [line('one', [[0, 2]], [3]), line('late', [[1, 1], [2, 3]], [1]), line('two', [[3, 2], [0, 1]], [0])] },
      // Best is 3 + 3 + 3 + 3 = 12: the fourth, the third, the newcomer, the first.
      { kind: 'knotted', who: [0, 4, 2, 3], rest: 38, lines: [line('both', [[2, 3]], [2, 1]), line('lure', [[1, 2], [0, 1]], [0]), line('late', [[3, 1], [2, 2]], [3])] },
    ],
  }
  const record: Timed<Action>[] = [
    { t: 10, a: { do: 'lead', who: 0, work: 3 } },
    { t: 20, a: { do: 'lead', who: 2, work: 1 } },
    { t: 30, a: { do: 'raise' } },
    // Holds the tight rope of the one who waves; goes over when more runs out; holds the lower of two.
    ...sung(31, [[hand(3)], [hand(1), hand(2)], [hand(3)]]),
    { t: 100, a: { do: 'lead', who: 2, work: 1 } },
    { t: 110, a: { do: 'lead', who: 0, work: 3 } },
    { t: 120, a: { do: 'raise' } },
    // Holds what hangs; lets itself be called away; holds nothing at all.
    ...sung(121, [[hand(2)], [hand(1), hand(0)], [null, null]]),
  ]

  it('brings in what the ropes show, less what ran out and was not held', () => {
    const s = record.reduce((now, { a, t }) => act(together, now, a, t), begin(together))
    expect(over(together, s)).toBe(true)
    expect(s.logs.map((log) => log.stood)).toEqual([[3, 2, 1, 0], [3, 2, 4, 0]])
    // First crew, 3 + 3 + 0 + 3 = 9 without a loss: less 2, less 1, less 1. Second, 12: nothing, less 2, less 1 and 2.
    expect(s.logs.map((log) => log.rise)).toEqual([7 + 8 + 8, 12 + 10 + 9])
    expect(s.logs.map((log) => [log.changes, log.raised, log.began])).toEqual([[2, 30, 0], [2, 120, 72]])
  })

  it('is read as it was played, all together', () => {
    const reading = rules.read(together, record)
    const plain = { hits: 1, of: 1 }
    expect(reading.evidence).toEqual([
      { observable: 'mast.plan', episode: 0, level: 1, hits: 1, of: 2, moments: ['first'] },
      { observable: 'mast.need', episode: 1, level: 1, hits: 0, of: 1 },
      { observable: 'mast.watch', episode: 1, level: 2, ...plain, moments: ['first'] },
      { observable: 'mast.need', episode: 1, level: 3, ...plain },
      { observable: 'mast.plan', episode: 2, level: 3, hits: 2, of: 2, kept: true },
      { observable: 'mast.need', episode: 3, level: 2, ...plain },
      { observable: 'mast.watch', episode: 3, level: 1, hits: 0, of: 1 },
      { observable: 'mast.watch', episode: 3, level: 2, hits: 0, of: 1 },
    ])
    expect(reading.flags).toEqual([])
    expect(reading.measures).toEqual({
      'pull1.changes': 2, 'pull1.untried': 8, 'pull1.strongest': 1, 'pull1.points': 1, 'pull1.tight': 1, 'pull1.rise': 23, 'pull1.placeSeconds': 20,
      'pull2.changes': 2, 'pull2.untried': 8, 'pull2.strongest': 1, 'pull2.points': 2, 'pull2.tight': 0, 'pull2.rise': 31, 'pull2.placeSeconds': 48,
    })
  })

  it('is told as it was played', () => {
    const { facts } = rules.read(together, record)
    expect(facts.map((fact) => [fact.id, fact.count, fact.tone])).toEqual([
      ['mast.plan', { hits: 1, of: 2 }, 'plain'],
      ['mast.need', { hits: 2, of: 3 }, 'plain'],
      ['mast.watch', { hits: 1, of: 3 }, 'open'],
    ])
    expect(facts[0]?.text.en).toContain('Placed 1 of 2 crews')
    expect(facts[0]?.text.fr).toContain('A placé 1 équipe sur 2')
    expect(facts[1]?.text.en).toContain('held the rope that had slipped farthest 2 times out of 3')
    // Told is the first thing of the kind that happened: the lower rope of two, and the call that was followed.
    expect(facts[1]?.moment?.en).toContain('You go and hold the rope of the one who says nothing.')
    expect(facts[2]?.moment?.en).toContain('You let go of the first and hold that one.')
  })

  it('is read as it was played, all level', () => {
    const level: Form = {
      law: 'least',
      likes: [0, 1, 2, 3],
      can: [[0, 2, 1, 3], [2, 0, 3, 1], [1, 1, 0, 2], [2, 3, 2, 1]],
      // Two at every side: the second, the first, the fourth, the third.
      crews: [{ kind: 'tempting', who: [0, 1, 2, 3], rest: 7, lines: [line('one', [[2, 2]], [0], 1), line('both', [[0, 3]], [0, 3], 2), line('lure', [[3, 2], [1, 1]], [1], 0)] }],
    }
    const lend = (who: number, rope: number): Action => ({ do: 'lend', who, rope })
    const lent: Timed<Action>[] = [
      { t: 5, a: { do: 'lead', who: 0, work: 1 } },
      { t: 15, a: { do: 'lead', who: 2, work: 3 } },
      { t: 25, a: { do: 'raise' } },
      // The first can be spared; the third waves and cannot; the second can again, and stays when somebody else calls.
      ...sung(26, [[lend(0, 2)], [lend(2, 0)], [lend(1, 3), null]]),
    ]
    const s = lent.reduce((now, { a, t }) => act(level, now, a, t), begin(level))
    expect(s.logs[0]?.stood).toEqual([1, 0, 3, 2])
    // Two; nothing, since nobody is left at the crane; one, since the winch has lost one of two.
    expect(s.logs[0]?.rise).toBe(2 + 0 + 1)
    const { evidence, facts } = rules.read(level, lent)
    expect(evidence).toEqual([
      { observable: 'mast.plan', episode: 0, level: 2, hits: 2, of: 2, moments: ['first'] },
      { observable: 'mast.need', episode: 1, level: 1, hits: 1, of: 1 },
      { observable: 'mast.spare', episode: 1, level: 1, hits: 2, of: 3, moments: ['first'] },
      { observable: 'mast.need', episode: 1, level: 2, hits: 1, of: 1 },
      { observable: 'mast.watch', episode: 1, level: 1, hits: 1, of: 1, moments: ['first'] },
    ])
    expect(facts.map((fact) => fact.text.en)).toEqual([
      'Placed 1 of 1 crew so that no other way of spreading the four people over the four ropes would have brought in more.',
      'While a crew was hauling, sent help to the rope that had slipped farthest 2 times out of 2, whoever was waving.',
      'When a second rope slipped a little later, had help at the one that had slipped farthest 1 time out of 1.',
      'Fetched the helper from a rope that held without them 2 times out of 3.',
    ])
    expect(facts[2]?.moment?.en).toContain('Your helper stays at the first.')
  })
})

describe('the small pole by the road', () => {
  const three = [0, 1, 2]
  const orders = three.flatMap((a) => three.flatMap((b) => three.map((c) => [a, b, c]))).filter((posts) => new Set(posts).size === 3)
  /** Every way to work it: where the three stand, and where help is at each of the three hauls. */
  const goes = (form: Form, helps: ReadonlyArray<{ rope: number; from: number | null }>): Array<{ posts: number[]; at: number[]; s: State }> =>
    orders.flatMap((posts) =>
      helps.flatMap((a) => helps.flatMap((b) => helps.map((c) => [a, b, c]))).map((chosen) => {
        let s: State = { ...demonstrated(form.law), posts }
        s = act(form, s, { do: 'raise' }, 0)
        for (const { rope, from } of chosen) {
          const does: Action = from === null ? { do: 'hand', rope } : { do: 'lend', who: s.posts[from] as number, rope }
          for (const a of [{ do: 'slip' } as const, does, { do: 'heave' } as const]) s = act(form, s, a, 0)
        }
        return { posts, at: chosen.map((x) => x.rope), s }
      }),
    )
  const all = goes(PRACTICE.all, three.map((rope) => ({ rope, from: null })))
  const least = goes(PRACTICE.least, three.flatMap((rope) => three.filter((from) => from !== rope).map((from) => ({ rope, from }))))
  const rise = (s: State): number => s.logs[0]?.rise as number
  const hinges = demonstrated('all').posts

  it('goes up in one single way out of 162, and never in the way Hinge shows', () => {
    expect(all).toHaveLength(162)
    const up = all.filter(({ s }) => stands(PRACTICE.all, s))
    expect(up.map(({ posts, at }) => [posts, at])).toEqual([[[0, 1, 2], [1, 0, 2]]])
    const kept = all.filter(({ posts }) => posts.join() === hinges.join())
    expect(Math.max(...kept.map(({ s }) => rise(s)))).toBe(14)
    const oneWrong = all.filter(({ posts, at }) => posts.join() === '0,1,2' && at.filter((rope, i) => rope !== [1, 0, 2][i]).length === 1)
    expect(Math.max(...oneWrong.map(({ s }) => rise(s)))).toBe(16)
    // By luck, in three goes: 1.8 in a hundred.
    expect(1 - (161 / 162) ** 3).toBeLessThan(0.02)
  })

  it('goes up in one single way as well where the lowest side counts, and in Hinge’s way by nothing at all', () => {
    expect(least).toHaveLength(6 * 6 ** 3)
    expect(least.filter(({ s }) => stands(PRACTICE.least, s)).map(({ posts, at }) => [posts, at])).toEqual([[[0, 1, 2], [1, 0, 2]]])
    expect(Math.max(...least.filter(({ posts }) => posts.join() === hinges.join()).map(({ s }) => rise(s)))).toBe(0)
  })

  it('is shown by Hinge with three knots at the winch she is so pleased about', () => {
    for (const [law, together] of [['all', 5], ['least', 0]] as const) {
      const form: Form = { ...PRACTICE[law], crews: [{ ...(PRACTICE[law].crews[0] as Crew), lines: [HINGES_LINE[law]] }] }
      const s = act(form, demonstrated(law), { do: 'raise' }, 0)
      const helped = act(form, s, law === 'all' ? { do: 'hand', rope: 2 } : { do: 'lend', who: 2, rope: 1 }, 0)
      expect(hauled(form, helped)).toEqual([0, 3, 2])
      expect(law === 'all' ? sum(hauled(form, helped)) : Math.min(...hauled(form, helped))).toBe(together)
      expect(waving(HINGES_LINE[law], s)).toEqual([0])
    }
  })

  it('has everybody look at one rope when it comes down, and at the right one', () => {
    for (const [form, list] of [[PRACTICE.all, all], [PRACTICE.least, least]] as const)
      for (const { posts, at, s } of list) {
        const look = lookedAt(form, s)
        if (stands(form, s)) expect(look).toBeNull()
        else if (posts.join() !== '0,1,2') {
          // Somebody stands wrongly: they look at the work where least comes in.
          const each = posts.map((who, work) => can(form, who, work))
          expect(each[look?.work as number]).toBe(Math.min(...each))
          expect(look?.why).toBe(Math.min(...each) === 0 ? 'nothing' : 'little')
        } else if (look?.why === 'hanging') expect(at[[1, 0, 2].indexOf(look.work)]).not.toBe(look.work)
        else expect(look?.why).toBe('left')
      }
  })

  it('leaves people and wares where they are for another go', () => {
    const { s } = all[40] as (typeof all)[number]
    const next = again(PRACTICE.all, s)
    expect([next.phase, next.posts, next.shown, next.logs[0]?.rise]).toEqual(['place', s.posts, s.shown, 0])
  })
})

describe('the people of the mast', () => {
  it('are seven at the mast and three by the road, dealt anew by every tale', () => {
    const names = (seed: number): string => pedlarsOf(seed).map((p) => p.id).join()
    expect(new Set(pedlarsOf(1).map((p) => p.id)).size).toBe(7)
    expect(new Set(Array.from({ length: 30 }, (_, seed) => names(seed))).size).toBeGreaterThan(25)
    expect(names(5)).toBe(names(5))
    expect(story.PRACTISING.some((p) => story.PEDLARS.some((q) => q.id === p.id))).toBe(false)
  })

  it('speak two languages, and neither with a typewriter', () => {
    const texts = (x: unknown): Text[] => (typeof x !== 'object' || x === null ? [] : 'en' in x && 'fr' in x ? [x as Text] : Object.values(x).flatMap(texts))
    const all = texts({ ...story })
    expect(all.length).toBeGreaterThan(60)
    for (const { en, fr } of all) {
      expect(en + fr).not.toMatch(/['"!—–]|\.\.\./)
      expect(fr, fr).not.toMatch(/[^\s\u202f\u00a0][;:?»]|«[^\s\u202f\u00a0]/)
      expect((en.match(/\{\w+\}/g) ?? []).sort()).toEqual((fr.match(/\{\w+\}/g) ?? []).sort())
    }
  })
})
