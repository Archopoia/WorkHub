import type { Rng } from '@/core/rng'

/**
 * The search for four crews in a row, each one person different from the last, that tell thinking of the
 * whole crew from the shortcuts that look at one person at a time.
 *
 * A crew is four people, and each of them is a row of numbers: how many knots they bring in at every work.
 * While searching, everybody is numbered after the work they like, so the first way to spread a crew is to
 * leave them where they are. There are 24 ways, few enough to look at all of them at once: a set of ways is
 * a whole number with one bit for each.
 */

/** All together: a crew brings in the sum of what its people do. All level: it brings in what its weakest side does. */
export type Law = 'all' | 'least'

/** Named after the shortcut that fails: none; the strongest haul first; changing two at a time as well. */
export type CrewKind = 'plain' | 'tempting' | 'knotted'

export interface Called {
  /** brings[person][work], both numbered after the work that person likes. */
  brings: number[][]
  /** Whose place the newcomer took; null in the first crew. */
  fresh: number | null
}

type Ways = number
type Row = readonly number[]

const FOUR = [0, 1, 2, 3] as const
const EVERY: Ways = 2 ** 24 - 1
const HOME: Ways = 1

/** way[person] = work. */
const WAYS: readonly Row[] = FOUR.flatMap((a) => FOUR.flatMap((b) => FOUR.flatMap((c) => FOUR.map((d) => [a, b, c, d])))).filter((way) => new Set(way).size === 4)

/** Everybody is good for two knots or three at some work, and for none at one or two. */
const ROWS: readonly Row[] = FOUR.flatMap((a) => FOUR.flatMap((b) => FOUR.flatMap((c) => FOUR.map((d) => [a, b, c, d])))).filter((row) => {
  const none = row.filter((v) => v === 0).length
  return Math.max(...row) >= 2 && none >= 1 && none <= 2
})

/** GOOD[row]: one bit for every work at which somebody with this row of numbers brings in two knots or three. */
const GOOD = Int32Array.from(ROWS, (row) => row.reduce((set, v, work) => (v >= 2 ? set | (1 << work) : set), 0))

const where = (has: (way: Row) => boolean): Ways => WAYS.reduce((set, way, i) => (has(way) ? set | (1 << i) : set), 0)

/** STANDS[4 * person + work]: the ways in which this person stands there. */
const STANDS = Int32Array.from({ length: 16 }, (_, i) => where((way) => way[i >> 2] === (i & 3)))
/** MINE[person][v][row]: the ways in which somebody with this row of numbers, in the place of this person, brings in at least v. */
const MINE = FOUR.map((person) => FOUR.map((v) => Int32Array.from(ROWS, (row) => where((way) => (row[way[person] as number] as number) >= v))))
/** What becomes of a way when two people change places. */
const SWAPS = WAYS.map((way) => FOUR.flatMap((a) => FOUR.filter((b) => b > a).map((b) => WAYS.findIndex((other) => other.every((work, p) => work === way[p === a ? b : p === b ? a : p])))))

function size(ways: Ways): number {
  let n = 0
  for (let rest = ways; rest !== 0; rest &= rest - 1) n++
  return n
}

/** Most knots a crew can bring in. */
const MOST: Record<Law, number> = { all: 12, least: 3 }

/**
 * For every number of knots, the ways in which these people bring in at least so many; whoever is left out
 * counts for nothing. It begins three below nought, where every way will do, so that a look back at what
 * three knots less would take never falls off the edge.
 */
function reach(law: Law, crew: readonly number[], without: number): Int32Array {
  const so = new Int32Array(MOST.all + 7)
  for (let v = 0; v <= 3 + (law === 'least' ? 3 : 0); v++) so[v] = EVERY
  crew.forEach((row, person) => {
    if (person === without) return
    const [, one, two, three] = (MINE[person] as Int32Array[]).map((mine) => mine[row] as number) as [Ways, Ways, Ways, Ways]
    for (let v = MOST[law]; v > 0; v--) so[v + 3] = joined(law, so, one, two, three, v)
  })
  return so
}

/** The ways in which at least `v` knots come in once somebody has joined the others who brings one, two, three of them in these. */
function joined(law: Law, others: Int32Array, one: Ways, two: Ways, three: Ways, v: number): Ways {
  const so = others[v + 3] as number
  if (law === 'least') return so & (v < 1 ? EVERY : v === 1 ? one : v === 2 ? two : three)
  return so | ((others[v + 2] as number) & one) | ((others[v + 1] as number) & two) | ((others[v] as number) & three)
}

/** The most that any way brings in, with everybody at work. */
function most(law: Law, others: Int32Array, one: Ways, two: Ways, three: Ways, from: number): number {
  let v = from
  while (joined(law, others, one, two, three, v) === 0) v--
  return v
}

/** What a set of ways earns on average: the best ones earn everything, those one knot short of them half. Whatever is best is close as well. */
const earned = (ways: Ways, best: Ways, close: Ways): number => (size(ways & best) + size(ways & close)) / (2 * size(ways))
const single = (ways: Ways): boolean => (ways & (ways - 1)) === 0

/** The strongest haul of all first, then the strongest of what is left; equal ones are taken in every order. */
function strongestFirst(crew: readonly Row[], best: Ways, close: Ways, open: Ways, placed: number): number {
  if (single(open)) return earned(open, best, close)
  for (let v = 3; v >= 0; v--) {
    let n = 0
    let sum = 0
    for (let p = 0; p < 4; p++) {
      if (placed & (1 << p)) continue
      for (let w = 0; w < 4; w++) {
        const then = open & (STANDS[4 * p + w] as number)
        if ((crew[p] as Row)[w] !== v || then === 0) continue
        n++
        sum += strongestFirst(crew, best, close, then, placed | (1 << p))
      }
    }
    if (n > 0) return sum / n
  }
  return 0
}

/** One after the other, in any order, each with the best of what is left: every person takes a work, or every work a person. */
function inTurn(crew: readonly Row[], best: Ways, close: Ways, open: Ways, taken: number, people: boolean): number {
  if (single(open)) return earned(open, best, close)
  let left = 0
  let sum = 0
  for (let a = 0; a < 4; a++) {
    if (taken & (1 << a)) continue
    left++
    for (let v = 3; v >= 0; v--) {
      let n = 0
      let part = 0
      for (let b = 0; b < 4; b++) {
        const [p, w] = people ? [a, b] : [b, a]
        const then = open & (STANDS[4 * p + w] as number)
        if ((crew[p] as Row)[w] !== v || then === 0) continue
        n++
        part += inTurn(crew, best, close, then, taken | (1 << a), people)
      }
      if (n === 0) continue
      sum += part / n
      break
    }
  }
  return sum / left
}

/** From this way on, the two that gain most change places, as long as it gets better. */
function twoAtATime(brought: readonly number[], best: Ways, close: Ways, from: number): number {
  const next = SWAPS[from] as readonly number[]
  let top = brought[from] as number
  for (const to of next) top = Math.max(top, brought[to] as number)
  if (top === brought[from]) return earned(1 << from, best, close)
  const likely = next.filter((to) => brought[to] === top)
  return likely.reduce((sum, to) => sum + twoAtATime(brought, best, close, to), 0) / likely.length
}

/** What a crew brings in, spread like this. */
function broughtIn(law: Law, crew: readonly Row[], way: Row): number {
  let sum = 0
  let least = 3
  for (let p = 0; p < 4; p++) {
    const own = (crew[p] as Row)[way[p] as number] as number
    sum += own
    least = Math.min(least, own)
  }
  return law === 'all' ? sum : least
}

/** What the shortcuts may earn in a crew of each kind, as shares of the points, from and to. */
type Taste = Record<'strongest' | 'inTurn' | 'swaps' | 'other', readonly [number, number]>
const ANY = [0, 1] as const
const TASTE: Record<Law, Record<CrewKind, Taste>> = {
  all: {
    plain: { strongest: [0.9, 1], inTurn: ANY, swaps: [0.75, 1], other: [0, 0.6] },
    tempting: { strongest: [0, 0.34], inTurn: [0, 0.55], swaps: [0.75, 1], other: [0, 0.6] },
    knotted: { strongest: [0, 0.4], inTurn: [0, 0.55], swaps: [0, 0.5], other: [0, 0.6] },
  },
  least: {
    plain: { strongest: [0.5, 1], inTurn: ANY, swaps: [0.75, 1], other: [0, 0.75] },
    tempting: { strongest: [0, 0.3], inTurn: ANY, swaps: [0.75, 1], other: [0, 0.5] },
    knotted: { strongest: [0, 0.4], inTurn: ANY, swaps: [0, 0.5], other: [0, 0.5] },
  },
}
const within = ([from, to]: readonly [number, number], share: number): boolean => share >= from && share <= to

/** Ways that may be the best ones together, and points (of 48) that all 24 ways may earn together. */
const LIMITS: Record<Law, { best: number; points: number }> = { all: { best: 1, points: 7 }, least: { best: 3, points: 6 } }

interface Found {
  row: number
  best: Ways
}

/**
 * The first few who could stand in for one person so that the crew becomes one of this kind: the best way is
 * (nearly) the only one, leaving everybody where they like to be earns nothing, any way at random hardly
 * anything, and last time's best way with the newcomer in the gap half at the most.
 */
function standIns(law: Law, kind: CrewKind, crew: readonly number[], person: number, before: Ways, order: Int32Array): Found[] {
  const taste = TASTE[law][kind]
  const limit = LIMITS[law]
  const other: Law = law === 'all' ? 'least' : 'all'
  const others = reach(law, crew, person)
  // Three who cannot bring in two knots each at the same time will not do so with a fourth.
  if (law === 'least' && others[2 + 3] === 0) return []
  const theirs = reach(other, crew, person)
  const [, ones, twos, threes] = MINE[person] as [Int32Array, Int32Array, Int32Array, Int32Array]
  const good = crew.map((row) => GOOD[row] as number).with(person, 0)
  const covered = good.reduce((set, works) => set | works, 0)
  const little = good.filter((works, p) => p !== person && !(works & (1 << p))).length
  const rows = crew.map((row) => ROWS[row] as Row)
  const found: Found[] = []
  for (let i = 0; i < order.length && found.length < TRIES; i++) {
    const row = order[i] as number
    const own = GOOD[row] as number
    // Two or three of the four like a work they bring little in at, and every work has somebody who is good at it.
    const few = little + (own & (1 << person) ? 0 : 1)
    if (few < 2 || few > 3 || (covered | own) !== 15) continue
    const one = ones[row] as number
    const two = twos[row] as number
    const three = threes[row] as number
    const top = most(law, others, one, two, three, MOST[law])
    if (law === 'least' && top !== 2) continue
    const best = joined(law, others, one, two, three, top)
    const close = joined(law, others, one, two, three, top - 1)
    if (best & before || close & HOME) continue
    const n = size(best)
    if (n > limit.best || n + size(close) > limit.points) continue
    if (!within(taste.other, earned(joined(other, theirs, one, two, three, most(other, theirs, one, two, three, MOST[other])), best, close))) continue
    rows[person] = ROWS[row] as Row
    if (!within(taste.strongest, strongestFirst(rows, best, close, EVERY, 0))) continue
    if (!within(taste.swaps, twoAtATime(WAYS.map((way) => broughtIn(law, rows, way)), best, close, 0))) continue
    if (taste.inTurn === ANY || [true, false].every((people) => within(taste.inTurn, inTurn(rows, best, close, EVERY, 0, people)))) found.push({ row, best })
  }
  return found
}

/** How many people are tried out for one place before the search looks elsewhere. */
const TRIES = 6
/** Beginnings after which the search gives up. The longest anybody has seen took a few hundred. */
export const BEGINNINGS = 20_000

/** Draws crews of these kinds, each with one newcomer; nobody leaves right after they came. */
export function callUp(rng: Rng, law: Law, kinds: readonly CrewKind[]): { crews: Called[]; beginnings: number } {
  const order = Int32Array.from(rng.shuffle(ROWS.map((_, i) => i)))
  const next = (crew: readonly number[], k: number, before: Ways, fresh: number | null): Called[] | null => {
    const kind = kinds[k]
    if (!kind) return []
    for (const person of k === 0 ? [3] : rng.shuffle(FOUR)) {
      if (person === fresh) continue
      for (const { row, best } of standIns(law, kind, crew, person, before, order)) {
        const now = crew.with(person, row)
        const came = k === 0 ? null : person
        const more = next(now, k + 1, best, came)
        if (more) return [{ brings: now.map((r) => [...(ROWS[r] as Row)]), fresh: came }, ...more]
      }
    }
    return null
  }
  for (let beginnings = 1; beginnings <= BEGINNINGS; beginnings++) {
    const crews = next(FOUR.map(() => rng.int(0, ROWS.length - 1)), 0, 0, null)
    if (crews) return { crews, beginnings }
  }
  throw new Error(`No crews of these kinds: ${kinds.join(', ')}`)
}
