import type { Rng } from '@/core/rng'
import type { Band } from '../contract'
import { add, EPISODES, episodeOf, EXTRAS, FAMILY, faint, hitsOf, needsLamp, QUARTER, tally, type Counts, type Kind, type Load, type Row, type Tally } from './loads'

/** Loads in a row whose two signs are faint, and loads that show one sign of the two, by band. */
const SLY: Record<Band, number> = { 1: 5, 2: 8, 3: 11 }
const HALF: Record<Band, number> = { 1: 10, 2: 15, 3: 20 }
/** One in four needs a lamp, in every row and band: how many of them lie in each quarter, in some order. */
const NEEDING = [6, 6, 6, 7]
/** Clear ones in each quarter of the second row that are held against the old ones. */
const TURNING = 2

/** Seconds between two sleepers of a family, and between two families. A row takes 235 of them. */
const INSIDE = [2.1, 2.2]
const BETWEEN = [3, 3.3]
const SIZES = [0.88, 0.94, 1, 1.06, 1.12]
/** Two animals in five wear something odd, each thing as often as any other. */
const ODD: ReadonlyArray<number | null> = Array.from({ length: 20 }, (_, i) => (i < EXTRAS ? i : null))

/** Drafts of two rows after which the search ends. About one in twenty will do, so nobody ever gets there. */
const MOST_DRAFTS = 2000

/** Shares a number over the four quarters as evenly as it goes. */
const shared = (n: number, rng: Rng): number[] => rng.shuffle([0, 1, 2, 3].map((i) => Math.floor(n / 4) + (i < n % 4 ? 1 : 0)))

const many = (kind: Kind, n = 0): Kind[] => new Array<Kind>(n).fill(kind)

/** What lies where in a row: every quarter holds its share of each kind, in any order. */
function drawKinds(rng: Rng, band: Band, row: Row): Kind[] {
  const old = row === 1 ? rng.shuffle(NEEDING) : []
  const sly = shared(SLY[band], rng)
  const half = shared(HALF[band], rng)
  return rng.shuffle(NEEDING).flatMap((n, q) => {
    const some = [...many('clear', n - (sly[q] ?? 0)), ...many('sly', sly[q]), ...many('half', half[q]), ...many('old', old[q])]
    return rng.shuffle([...some, ...many('plain', QUARTER - some.length)])
  })
}

/** No stretch so long that it looks like a rule, and no place in the families that would pay by itself. */
function even(kinds: readonly Kind[]): boolean {
  const places = new Array<number>(FAMILY).fill(0)
  let needing = 0
  let others = 0
  let old = 0
  for (const [i, kind] of kinds.entries()) {
    const needs = needsLamp({ kind })
    needing = needs ? needing + 1 : 0
    others = needs ? 0 : others + 1
    old = kind === 'old' ? old + 1 : 0
    if (needing > 3 || others > 11 || old > 3) return false
    if (needs) places[i % FAMILY] = (places[i % FAMILY] ?? 0) + 1
  }
  return places.every((n) => n >= 3 && n <= 7)
}

/** Deals cards out one by one, from a deck that is used up before it is shuffled again. */
function give<T>(to: readonly Load[], cards: readonly T[], rng: Rng, put: (load: Load, card: T) => void): void {
  const deck: T[] = []
  while (deck.length < to.length) deck.push(...rng.shuffle(cards))
  rng.shuffle(deck.slice(0, to.length)).forEach((card, i) => put(to[i] as Load, card))
}

const COUNTS: Record<Kind, Counts> = { plain: 'steady', clear: 'steady', sly: 'close', half: 'close', old: 'turn' }

/**
 * Everything else that is seen of a load. Distances, sizes of animals and odd things are dealt apart to loads
 * that need a lamp and to all others, in the same proportions, so that none of them tells anything.
 */
function dress(kinds: readonly Kind[], rng: Rng): Load[] {
  const loads = kinds.map((kind): Load => ({ kind, sign: null, counts: COUNTS[kind], after: 0, size: 1, extra: null }))
  give(loads.filter(({ kind }) => kind === 'half'), [0, 1] as const, rng, (load, sign) => (load.sign = sign))
  const firsts = new Set(loads.filter((_, i) => i % FAMILY === 0))
  for (const group of [loads.filter(needsLamp), loads.filter((load) => !needsLamp(load))]) {
    give(group, ODD, rng, (load, extra) => (load.extra = extra))
    give(group, SIZES, rng, (load, size) => (load.size = size))
    give(group.filter((load) => firsts.has(load)), BETWEEN, rng, (load, after) => (load.after = after))
    give(group.filter((load) => !firsts.has(load)), INSIDE, rng, (load, after) => (load.after = after))
  }
  return loads
}

function drawRow(rng: Rng, band: Band, row: Row): Load[] {
  let kinds = drawKinds(rng, band, row)
  while (!even(kinds)) kinds = drawKinds(rng, band, row)
  const loads = dress(kinds, rng)
  if (row === 1) for (let q = 0; q < loads.length; q += QUARTER) rng.shuffle(loads.slice(q, q + QUARTER).filter(({ kind }) => kind === 'clear')).slice(0, TURNING).forEach((load) => (load.counts = 'turn'))
  return loads
}

/** A way to light lamps that looks at anything but the two signs. */
export type Habit = (row: readonly Load[], i: number) => boolean

const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const needed = (row: readonly Load[], i: number): boolean => i >= 0 && needsLamp(row[i] as Load)

/** What somebody could do with their hands while thinking of something else. None of it may pay on any form. */
export const HABITS: ReadonlyMap<string, Habit> = new Map<string, Habit>([
  ...[2, 3, 4, 6].flatMap((n) => range(0, n - 1).map((from): [string, Habit] => [`every ${n} from ${from}`, (_, i) => i % n === from])),
  ...range(0, FAMILY - 1).map((place): [string, Habit] => [`place ${place}`, (_, i) => i % FAMILY === place]),
  ...range(0, FAMILY - 1).flatMap((a) => range(a + 1, FAMILY - 1).map((b): [string, Habit] => [`places ${a} and ${b}`, (_, i) => i % FAMILY === a || i % FAMILY === b])),
  ['one after a load that needed a lamp', (row, i) => needed(row, i - 1)],
  ['two after a load that needed a lamp', (row, i) => needed(row, i - 2)],
  ['long since the last', (row, i) => i > 3 && ![1, 2, 3].some((back) => needed(row, i - back))],
  ['shorter distance', (row, i) => [INSIDE[0], BETWEEN[0]].includes(row[i]?.after)],
  ['something odd on it', (row, i) => row[i]?.extra !== null],
  ['big animals', (row, i) => (row[i] as Load).size > 1],
  ['small animals', (row, i) => (row[i] as Load).size < 1],
  ['faint loads', (row, i) => faint(row[i] as Load)],
  ['all but faint loads', (row, i) => !faint(row[i] as Load)],
])

/** The most any habit may earn on a form, as a share of its chances. */
export const LIMIT: Record<Counts, number> = { steady: 0.22, close: 0.3, turn: 0.4 }

/** Tells what a habit earns on two rows, as a share of the chances of each observable. */
export function purse(rows: readonly (readonly Load[])[]): (habit: Habit) => Record<Counts, number> {
  const tallies = Array.from({ length: EPISODES }, tally)
  const counts = new Array<Counts>(EPISODES).fill('steady')
  const chances: Record<Counts, number> = { steady: 0, close: 0, turn: 0 }
  const tallyOf = rows.map((row, r) =>
    row.map((load, i) => {
      const episode = episodeOf(load, r as Row, i)
      counts[episode] = load.counts
      if (needsLamp(load)) chances[load.counts]++
      return tallies[episode] as Tally
    }),
  )
  return (habit) => {
    for (const t of tallies) t.need = t.found = t.rest = t.wrong = 0
    tallyOf.forEach((to, r) => {
      const row = rows[r] as readonly Load[]
      to.forEach((t, i) => add(t, row[i] as Load, habit(row, i)))
    })
    const hits: Record<Counts, number> = { steady: 0, close: 0, turn: 0 }
    tallies.forEach((t, e) => (hits[counts[e] as Counts] += hitsOf(t)))
    return { steady: hits.steady / chances.steady, close: hits.close / chances.close, turn: hits.turn / chances.turn }
  }
}

function pays(rows: readonly (readonly Load[])[]): boolean {
  const earned = purse(rows)
  for (const habit of HABITS.values()) {
    const { steady, close, turn } = earned(habit)
    if (steady > LIMIT.steady || close > LIMIT.close || turn > LIMIT.turn) return true
  }
  return false
}

/** What a whole visit offers to each observable, row by row, for planning quests. */
export function offered(band: Band): Array<{ observable: string; level: number; of: number }> {
  const turning = 4 * TURNING
  const clear = QUARTER - SLY[band]
  return [
    { observable: 'watch.steady', level: 1, of: clear },
    { observable: 'watch.steady', level: 2, of: clear - turning },
    { observable: 'watch.close', level: 1, of: SLY[band] },
    { observable: 'watch.close', level: 2, of: SLY[band] },
    { observable: 'watch.turn', level: 2, of: turning },
  ]
}

/** Two rows of a hundred on which nothing but looking pays. */
export function drawRows(rng: Rng, band: Band): [Load[], Load[]] {
  const draw = (): [Load[], Load[]] => [drawRow(rng, band, 0), drawRow(rng, band, 1)]
  let rows = draw()
  for (let i = 1; i < MOST_DRAFTS && pays(rows); i++) rows = draw()
  return rows
}

/** Sleepers in the line that is practised on, and how many of them come at an easy pace before the night's own begins. */
export const LINE = 12
export const EASY = 7
const SLOW = 3

/** What lies in the line, for each of the two rules: three that would get lost, two of each sort with one sign, and others. */
const LINES: Record<Row, readonly Kind[]> = {
  0: [...many('clear', 3), ...many('half', 4), ...many('plain', 5)],
  1: [...many('clear', 3), ...many('half', 4), ...many('old', 3), ...many('plain', 2)],
}

/** One line of twelve. Among its last five, which are all that somebody meets who has been here before, there is a bit of everything. */
export function drawLine(rng: Rng, row: Row): Load[] {
  let kinds = rng.shuffle(LINES[row])
  const last = (kind: Kind): number => kinds.slice(EASY).filter((k) => k === kind).length
  while (last('clear') < 1 || last('clear') > 2 || last('half') < 1) kinds = rng.shuffle(LINES[row])
  return dress(kinds, rng).map((load, i) => ({ ...load, after: i < EASY ? SLOW : (INSIDE[i % INSIDE.length] as number) }))
}
