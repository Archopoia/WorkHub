import { createRng, type Rng } from '@/core/rng'
import type { Evidence, Moment, Reading, RecordFlag } from '@/science/evidence'
import { leftEarly, round } from '../common'
import type { Band, Deal, Rules, Timed } from '../contract'
import { changed, earned, fit, flow, HABITS, held, HOLLOWS, LAST, LONGEST, mean, MIDDLE, MOONS, mouths, plantings, play, right, RIPENS, start, theirs, todayOnly, treeOnly, wanted, WHATS, worth, type Choice, type Kind, type Life, type Look, type Planting, type What } from './moons'
import { tell, type Seen } from './telling'

/**
 * A visit to the melon tree: three lives of eight moons, with years between them. In every moon the traveller
 * pushes a barrow along the bare row, as far as there should be plants, and sits down until the moon is over.
 * What the garden makes of it is in moons.ts.
 */

export interface Form {
  /** The second set of rules: guests on the road sit down beside the row they are going to eat from. */
  guests: boolean
  lives: Life[]
}

export interface LifeLog {
  planted: number[]
  /** Melons on the plait after each moon. */
  plait: number[]
  /** The thing beside the path came into view, and hands were put on it. */
  seen: boolean
  mended: boolean
}

export interface State extends Look {
  life: number
  /** Plants in the bare row, as far as the barrow has been pushed. */
  plants: number
  /** The row from which the small hard melon was last sent down to the tree. */
  toy: number | null
  logs: LifeLog[]
}

export type Action =
  | { do: 'plant'; count: number }
  | { do: 'moon' }
  | { do: 'pass' }
  | { do: 'mend'; on: boolean }
  | { do: 'roll'; row: number }

/** How a kind of life is drawn: the plait at the start and after three moons, who comes or goes, and parties as [first from, to, count from, to]. */
interface Sketch {
  level: number
  plait: readonly [number, number]
  then: readonly [number, number]
  by: 1 | -1 | 0
  parties: ReadonlyArray<readonly [number, number, number, number]>
}

/**
 * Somebody comes where the plait grows long, and leaves where it gets short. Whoever overlooks that goes
 * further astray by it; the other way round it would put their mistake right by chance.
 */
export const SKETCHES: Readonly<Record<Kind, Sketch>> = {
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
/** A party eats in two moons: its first half from one row, its second half from the next. */
const HALVES = 2
/** Moons after which somebody comes or goes. Any earlier, and whoever only plants for today's mouths would be put right by it. */
const TURN = [5, 6] as const

/** Lives that free play never shows, and what is lived there instead. */
export const KEPT: Partial<Record<Kind, Kind>> = { brimful: 'hollow', tide: 'hollow', overlap: 'caravan', market: 'caravan' }

const PEOPLE: Record<Band, readonly [number, number]> = { 1: [2, 3], 2: [2, 4], 3: [3, 4] }
/** The first life of a visit, for each set of rules. */
const OPENING: ReadonlyArray<Record<Band, Kind>> = [{ 1: 'hollow', 2: 'brimful', 3: 'tide' }, { 1: 'guest', 2: 'overlap', 3: 'market' }]
/** The other two, which follow in either order. */
const LATER: ReadonlyArray<readonly [Kind, Kind]> = [['grows', 'shrinks'], ['pair', 'relay']]

/** The lives of a visit, the first one first. */
export function programme({ band, family, free }: Pick<Deal, 'band' | 'family' | 'free'>): Kind[] {
  const set = family % OPENING.length
  return [(OPENING[set] as Record<Band, Kind>)[band], ...(LATER[set] as readonly [Kind, Kind])].map((kind) => (free ? (KEPT[kind] ?? kind) : kind))
}

function sketch(rng: Rng, kind: Kind, band: Band): Life {
  const { plait, by, parties } = SKETCHES[kind]
  const [few, many] = PEOPLE[band]
  return {
    kind,
    // Where somebody moves away, two are still left to eat together.
    people: rng.int(by < 0 ? Math.max(few, 3) : few, many),
    plait: rng.int(...plait),
    way: [rng.int(0, HOLLOWS), rng.int(0, HOLLOWS), rng.int(0, HOLLOWS)],
    change: by === 0 ? null : { after: rng.int(...TURN), by },
    parties: parties.map(([from, to, few, many]) => ({ first: rng.int(from, to), rows: HALVES, count: rng.int(few, many) })),
    thing: null,
  }
}

const under = ({ underway, reach }: { underway: number; reach: number }, most: number): boolean => underway <= most && reach <= most

/** Whether a life tells counting from guessing: it starts against the eye, can be put right, and rewards no habit. */
export function sound(l: Life): boolean {
  const { then } = SKETCHES[l.kind]
  const early = l.way.map((_, k) => l.way.slice(0, k + 1).reduce((n, ripe) => n + ripe - l.people, l.plait))
  const third = early[2] as number
  if (Math.min(...early) < 0 || Math.max(...early) >= LONGEST || third < then[0] || third > then[1]) return false
  if (l.way.every((n) => n === l.way[0])) return false
  const first = wanted(l, start(l))
  if (first !== held(first) || Math.abs(first - l.people) < 2) return false
  const moons = theirs(l)
  if (moons.length < 5 || earned(l, right, moons).tells < 3) return false
  return Object.values(HABITS).every((habit) => under(earned(l, habit, moons), 1 / 2))
}

/** Chances of each observable in one life. */
const CHANCES = 4

/** What one way of choosing earns in a whole visit. */
export function earnedInAll(lives: readonly Life[], choose: Choice, moons = lives.map(theirs)): { underway: number; reach: number } {
  const each = lives.map((l, i) => earned(l, choose, moons[i]))
  const chances = each.map((e) => Math.min(CHANCES, e.tells))
  return { underway: each.reduce((sum, e, i) => sum + e.underway * (chances[i] as number), 0) / chances.reduce((a, b) => a + b, 0), reach: mean(each.map((e) => e.reach)) }
}

const NUMBERS = Array.from({ length: HOLLOWS + 1 }, (_, n) => n)
/** Neither one number for ever nor any habit must carry somebody through a visit. Dice earn about three tenths. */
function rewardsNoHabit(lives: readonly Life[]): boolean {
  const moons = lives.map(theirs)
  return [...NUMBERS.map((n): Choice => () => n), ...Object.values(HABITS)].every((choose) => under(earnedInAll(lives, choose, moons), 0.4))
}

/** Lives drawn at most for a sound one, and visits for one that rewards no habit: many times more than were ever needed. */
const DRAWS = 20000
const TURNS = 400

/** Draws until something is as it should be. */
function search<T>(most: number, draw: (turn: number) => T, good: (x: T) => boolean): T {
  for (let turn = 1; ; turn++) {
    const x = draw(turn)
    if (turn === most || good(x)) return x
  }
}

/** Two different things beside the path, each in a life of its own. One is out of order, one is meant to be so. */
function scatter(rng: Rng, lives: readonly Life[]): Life[] {
  const [bad, odd] = rng.shuffle(lives.map((_, i) => i))
  const [first, second] = rng.shuffle(WHATS) as [What, What]
  return lives.map((l, i) => ({ ...l, thing: i === bad ? { what: first, wrong: true } : i === odd ? { what: second, wrong: false } : null }))
}

const blank = (): LifeLog => ({ planted: [], plait: [], seen: false, mended: false })

function withLog(s: State, more: Partial<LifeLog>): State {
  return { ...s, logs: s.logs.map((log, i) => (i === s.life ? { ...log, ...more } : log)) }
}

/** Lets a night go over the land. The eighth also runs out the rows that still grow, with nobody planting, and years pass. */
function sit(form: Form, s: State, l: Life, log: LifeLog): State {
  let look = flow(l, s, s.plants)
  const plait = [...log.plait, look.plait]
  while (look.t >= MOONS && look.t < LAST) {
    look = flow(l, look, 0)
    plait.push(look.plait)
  }
  const then = { ...withLog(s, { planted: [...log.planted, s.plants], plait }), plants: 0 }
  if (look.t < MOONS) return { ...then, ...look }
  const next = form.lives[s.life + 1]
  return { ...then, ...(next ? start(next) : { ...look, t: 0 }), life: s.life + 1 }
}

export const rules: Rules<Form, State, Action> = {
  deal: (deal: Deal): Form => {
    const rng = createRng(deal.seed).fork('oasis')
    const [first, ...later] = programme(deal) as [Kind, ...Kind[]]
    const kinds = [first, ...rng.shuffle(later)]
    const draw = (turn: number): Life[] =>
      kinds.map((kind, i) => {
        const own = rng.fork(`${turn}:${i}`)
        return search(DRAWS, () => sketch(own, kind, deal.band), sound)
      })
    return { guests: deal.family % OPENING.length === 1, lives: scatter(rng.fork('things'), search(TURNS, draw, rewardsNoHabit)) }
  },
  begin: (form) => ({ life: 0, ...start(form.lives[0] as Life), plants: 0, toy: null, logs: form.lives.map(blank) }),
  act: (form, s, a) => {
    const l = form.lives[s.life]
    const log = s.logs[s.life]
    if (!l || !log) return s
    switch (a.do) {
      case 'plant':
        return !NUMBERS.includes(a.count) || a.count === s.plants ? s : { ...s, plants: a.count }
      case 'moon':
        return sit(form, s, l, log)
      case 'pass':
        return !l.thing || log.seen ? s : withLog(s, { seen: true })
      case 'mend':
        return !l.thing || log.mended === a.on ? s : withLog(s, { seen: true, mended: a.on })
      case 'roll':
        return !NUMBERS.includes(a.row) || a.row >= RIPENS || a.row === s.toy ? s : { ...s, toy: a.row }
    }
  },
  over: (form, s) => s.life === form.lives.length,
  progress: (form, s) => (MOONS * s.life + s.t) / (MOONS * form.lives.length),
  read: readRecord,
}

/** A night let go within so many seconds of the one before leaves no time to look at anything. */
const HASTY = 5

/** Replays a record, and notes for every planting whether the barrow stood where it was and the next night came at once. */
function replayed(form: Form, record: readonly Timed<Action>[]): { state: State; hasty: boolean[][] } {
  let state = rules.begin(form)
  const hasty: boolean[][] = form.lives.map(() => [])
  let night: number | null = null
  for (const { t, a } of record) {
    const next = rules.act(form, state, a, t)
    if (next !== state && a.do === 'plant') night = null
    if (next !== state && a.do === 'moon') {
      hasty[state.life]?.push(night !== null && t - night < HASTY)
      night = t
    }
    state = next
  }
  return { state, hasty }
}

/** A life of which enough was lived to say something. */
interface Lived {
  episode: number
  life: Life
  log: LifeLog
  all: Planting[]
}

const isWhole = (log: LifeLog): boolean => log.plait.length === LAST
const isIdle = (log: LifeLog): boolean => log.planted.every((n) => n === 0)

/** Where nothing was ever planted nobody has shown anything, and three moons are too few to tell. */
function livedOf(form: Form, state: State): Lived[] {
  return form.lives.flatMap((life, episode) => {
    const log = state.logs[episode] as LifeLog
    return log.planted.length < RIPENS || isIdle(log) ? [] : [{ episode, life, log, all: plantings(life, log.planted) }]
  })
}

/** How the chances of a life fall on either side of a change: two and two, or what there is. */
function halves(before: number, after: number): [number, number] {
  const first = Math.min(before, Math.max(CHANCES / 2, CHANCES - after))
  return [first, Math.min(after, CHANCES - first)]
}

const shareOf = (part: readonly Planting[]): number => mean(part.map(fit))

function evidenceOf({ episode, life, log, all }: Lived): Evidence[] {
  const { level } = SKETCHES[life.kind]
  const found: Evidence[] = []
  const add = (observable: string, share: number, of: number, ...more: Moment[]): void => {
    const moments: Moment[] = episode === 0 ? ['first', ...more] : more
    if (of > 0) found.push({ observable, episode, level, hits: round(of * share), of, ...(life.kind in KEPT ? { kept: true } : {}), ...(moments.length > 0 ? { moments } : {}) })
  }
  const told = all.filter((p) => p.tells)
  const before = told.filter((p) => !changed(life, p.look.t))
  const after = told.filter((p) => changed(life, p.look.t))
  const [a, b] = halves(before.length, after.length)
  add('oasis.underway', shareOf(before), a)
  add('oasis.underway', shareOf(after), b, 'after')
  if (!isWhole(log)) return found
  const plait = [life.plait, ...log.plait]
  add('oasis.reach', mean(theirs(life).map((moon) => worth(plait[moon] as number))), CHANCES)
  if (life.thing && log.seen) found.push({ observable: 'oasis.need', episode, level: 1, hits: log.mended === life.thing.wrong ? 1 : 0, of: 1 })
  return found
}

/** Nothing in sight speaks for this number, whichever way somebody counts: it lies beyond the smallest or the largest they could come to. */
function stray(l: Life, { look, plants, right: r }: Planting): boolean {
  const reasons = [r, treeOnly(l, look), todayOnly(l, look), mouths(l, look.t, look.t), mouths(l, look.t, look.t + RIPENS), held(MIDDLE - look.plait)]
  return plants < Math.min(...reasons) - 1 || plants > Math.max(...reasons) + 1
}

function leftOf(form: Form, state: State): RecordFlag | null {
  if (rules.over(form, state)) return null
  const done = state.logs.filter(isWhole).length
  const lives = form.lives.length
  return leftEarly(`Left after ${done} of ${lives} lives.`, `Départ après ${done} ${done > 1 ? 'vies' : 'vie'} sur ${lives}.`)
}

function idleOf({ logs }: State): RecordFlag | null {
  const idle = logs.filter((log) => isWhole(log) && isIdle(log)).length
  if (idle === 0) return null
  return {
    id: 'idle',
    text: {
      en: `Nothing was planted in ${idle} of ${logs.length} lives, so nothing is counted there.`,
      fr: `Rien n’a été planté pendant ${idle} ${idle > 1 ? 'vies' : 'vie'} sur ${logs.length} : rien n’y est compté.`,
    },
  }
}

function hastyOf(lived: readonly Lived[], hasty: readonly boolean[][]): RecordFlag | null {
  const told = lived.flatMap(({ episode, all }) => all.flatMap((p, k) => (p.tells ? [hasty[episode]?.[k] ?? false] : [])))
  if (told.filter(Boolean).length <= told.length / 2) return null
  return {
    id: 'too-fast',
    text: {
      en: 'Most nights were let go within seconds of the one before, with the barrow left where it stood.',
      fr: 'La plupart des nuits ont suivi la précédente en quelques secondes, sans que la brouette ait bougé.',
    },
  }
}

/** Whoever plants at random has not shown that they cannot count, only that they did not. */
function strayOf(lived: readonly Lived[]): RecordFlag | null {
  const plants = lived.reduce((n, { all }) => n + all.length, 0)
  const strays = lived.reduce((n, { life, all }) => n + all.filter((p) => stray(life, p)).length, 0)
  if (strays < 3 || strays < plants / 5) return null
  return {
    id: 'unusual-pattern',
    text: {
      en: `${strays} of ${plants} plantings were above or below anything that the people, the plait and the rows call for, so nothing of this visit is counted.`,
      fr: `${strays} plantations sur ${plants} étaient au-dessus ou au-dessous de tout ce que demandent les gens, la tresse et les rangs : rien de cette visite n’est compté.`,
    },
  }
}

/** What a life leaves to tell; what hung on the plait only once it was lived to its end. */
function seenOf({ life, log, all }: Lived): Seen {
  const whole = isWhole(log)
  return {
    life,
    told: all.filter((p) => p.tells),
    planted: log.planted,
    plait: whole ? [life.plait, ...log.plait] : [],
    moons: whole ? theirs(life) : [],
    thing: whole && log.seen && life.thing ? { ...life.thing, mended: log.mended } : null,
  }
}

function readRecord(form: Form, record: readonly Timed<Action>[]): Reading {
  const { state, hasty } = replayed(form, record)
  const lived = livedOf(form, state)
  const strayed = strayOf(lived)
  return {
    evidence: strayed ? [] : lived.flatMap(evidenceOf),
    facts: strayed ? [] : tell(lived.map(seenOf)),
    flags: [leftOf(form, state), idleOf(state), hastyOf(lived, hasty), strayed].filter((x) => x !== null),
    commitments: [],
    measures: measuresOf(lived),
  }
}

/** What a run of moons costs a village: two for every melon that hangs too high, one for every melon too many. */
const cost = (plait: readonly number[]): number => plait.reduce((sum, n) => sum + (n < MIDDLE ? 2 * (MIDDLE - n) : n - MIDDLE), 0)

/** For research only: how far the plait swings, what that costs beyond best play, and how somebody counts. */
function measuresOf(lived: readonly Lived[]): Record<string, number> {
  const measures: Record<string, number> = {}
  for (const { episode, life, log } of lived) {
    if (!isWhole(log)) continue
    // Before the fourth moon the plait is the doing of whoever planted before.
    const own = log.plait.slice(RIPENS - 1)
    measures[`life${episode + 1}.swing`] = round(Math.sqrt(mean(own.map((n) => (n - mean(own)) ** 2))))
    measures[`life${episode + 1}.cost`] = cost(own) - cost(play(life, right).plait.slice(RIPENS))
  }
  return { ...measures, ...weights(lived) }
}

/**
 * The share of a gap somebody closes at a time, and the weight they give to what is growing against what
 * hangs on the plait, by least squares over all plantings. At the beer game people gave it about a third.
 */
function weights(lived: readonly Lived[]): Record<string, number> {
  let [aa, ab, bb, ay, by] = [0, 0, 0, 0, 0]
  for (const { life, all } of lived) {
    for (const { look, plants } of all) {
      const gap = MIDDLE - look.plait
      const growing = look.way.reduce((sum, n, k) => sum + mouths(life, look.t, look.t + 1 + k) - n, 0)
      const y = plants - mouths(life, look.t, look.t + RIPENS)
      aa += gap * gap
      ab += gap * growing
      bb += growing * growing
      ay += gap * y
      by += growing * y
    }
  }
  const det = aa * bb - ab * ab
  if (det < 1e-6) return {}
  const closes = (ay * bb - by * ab) / det
  const counts = (by * aa - ay * ab) / det
  // Without any move towards the middle there is nothing the rows could be weighed against.
  return { closes: round(closes), ...(closes > 0.05 ? { weighs: round(counts / closes) } : {}) }
}
