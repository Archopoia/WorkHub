/**
 * How the melon garden goes from moon to moon, and what good and thoughtless planting make of it.
 *
 * Four rows of melons lie in a ring round an old tree, each a moon older than the next. Every moon the ripe
 * row rolls down to the tree, everybody with a stool there eats one melon, and a plait that hangs from a
 * bough takes up the difference. What is planted now is eaten in the fourth moon, so the plait tells only
 * half of what there is, and what grows in the other rows tells the rest.
 *
 * Stock management with a supply line, after Sterman's beer game, in whole melons:
 *   next plait = plait + ripe row - mouths
 */

/** Hollows in a row, each for one plant, and each plant bears one melon. */
export const HOLLOWS = 9
/** Moons from planting to eating, and rows round the tree. */
export const RIPENS = 4
/** Plantings in a life. After them the three rows that still grow are eaten, and nobody plants. */
export const MOONS = 8
/** Moons of a life, the three without planting included. */
export const LAST = MOONS + RIPENS - 1
/** Melons on the longest plait there can be; one more rolls off to the road. */
export const LONGEST = 12
/** The end of the plait hangs where hands reach it and goats do not: at this many melons, one more or one fewer. */
export const MIDDLE = 6

export type Kind = 'hollow' | 'grows' | 'shrinks' | 'brimful' | 'tide' | 'guest' | 'pair' | 'relay' | 'caravan' | 'overlap' | 'market'

/** Plants in the rows that are growing: in the one that is ripe next, in the one after it, and in the one after that. */
export type Way = readonly [number, number, number]

/** Guests on the road. They sit down at `rows` rows, one after the other, `count` at each, and eat when it is ripe: the first of them in moon `first`. */
export interface Party {
  first: number
  rows: number
  count: number
}

/** Things beside the path that look out of place. Each is really out of order, or somebody wants it exactly like that. */
export const WHATS = ['skin', 'sheet', 'ladder', 'parasol'] as const
export type What = (typeof WHATS)[number]
export interface Thing {
  what: What
  wrong: boolean
}

export interface Life {
  kind: Kind
  /** People with a stool under the tree. */
  people: number
  /** Melons on the plait. */
  plait: number
  way: Way
  /** Somebody comes or goes for good during moon `after`, and counts from the next one. */
  change: { after: number; by: 1 | -1 } | null
  parties: readonly Party[]
  /** Two lives of a visit have one. */
  thing: Thing | null
}

/** What lies open to the eye once `t` moons of a life have passed. */
export interface Look {
  t: number
  plait: number
  way: Way
}

/** How far a plait is from the middle of what hands reach and goats do not. */
const off = (plait: number): number => Math.abs(plait - MIDDLE)
/** Hands reach the end of the plait, and goats do not. */
export const within = (plait: number): boolean => off(plait) <= 1
/** How the end of the plait hangs: too high for hands, well, or down where the goats are. */
export const hangs = (plait: number): 'high' | 'well' | 'low' => (within(plait) ? 'well' : plait < MIDDLE ? 'high' : 'low')

const hung = (melons: number): number => Math.min(LONGEST, Math.max(0, melons))
/** The nearest number of plants a row can hold. */
export const held = (n: number): number => Math.min(HOLLOWS, Math.max(0, n))

/** People with a stool once `t` moons have passed. */
export function seated({ people, change }: Life, t: number): number {
  return people + (change && t >= change.after ? change.by : 0)
}

/** Guests who eat in a moon. Until then they sit beside the row that will be ripe in it, from the day it is planted. */
export function guestsIn({ parties }: Life, moon: number): number {
  return parties.reduce((n, p) => n + (moon >= p.first && moon < p.first + p.rows ? p.count : 0), 0)
}

/** Melons eaten in one of the next four moons, as far as anybody can see after `t` of them. */
export function mouths(l: Life, t: number, moon: number): number {
  return seated(l, t) + guestsIn(l, moon)
}

/** Lets a moon pass over a life, with `plants` in the bare row. */
export function flow(l: Life, { t, plait, way }: Look, plants: number): Look {
  return { t: t + 1, plait: hung(plait + way[0] - mouths(l, t, t + 1)), way: [way[1], way[2], plants] }
}

/** Where a life begins. */
export function start({ plait, way }: Life): Look {
  return { t: 0, plait, way }
}

/** What comes to light in the morning after a moon, for whoever has to show it or tell it. */
export interface Morning {
  ripe: number
  eaten: number
  guests: number
  /** People for whom there was nothing left. */
  empty: number
  /** Melons that found no room on the plait. */
  spilled: number
  /** Somebody has come with a stool, or left with it. */
  moved: 1 | -1 | 0
}

export function morning(l: Life, { t, plait, way }: Look): Morning {
  const wanted = mouths(l, t, t + 1)
  const rest = plait + way[0] - wanted
  return { ripe: way[0], eaten: wanted + Math.min(0, rest), guests: guestsIn(l, t + 1), empty: Math.max(0, -rest), spilled: Math.max(0, rest - LONGEST), moved: l.change?.after === t + 1 ? l.change.by : 0 }
}

/** The plait when the bare row is next, if `eat` tells how many melons go in each moon until then. */
function ahead({ t, plait, way }: Look, eat: (moon: number) => number): number {
  return way.reduce((n, ripe, k) => hung(n + ripe - eat(t + 1 + k)), plait)
}

/** Plants that would put the plait back to its middle when they are eaten, by everything that can be seen today; it may be more than a row holds, or less than nothing. */
export const wanted = (l: Life, s: Look): number => MIDDLE + mouths(l, s.t, s.t + RIPENS) - ahead(s, (moon) => mouths(l, s.t, moon))
/** Best play: the same, as far as a row allows. */
export const right = (l: Life, s: Look): number => held(wanted(l, s))
/** The same for somebody who looks at the plait and forgets the rows. */
export const treeOnly = (l: Life, s: Look): number => held(MIDDLE + mouths(l, s.t, s.t) - s.plait)
/** The same for somebody who counts the rows, and takes today's mouths for those of every other day. */
export function todayOnly(l: Life, s: Look): number {
  const eat = mouths(l, s.t, s.t)
  return held(MIDDLE + eat - ahead(s, () => eat))
}

/** Somebody has come or gone for good. */
export const changed = ({ change }: Life, t: number): boolean => change !== null && t >= change.after

/** One planting of a life, with what could be seen before it. */
export interface Planting {
  look: Look
  plants: number
  right: number
  /** Whoever forgets something that is on its way would have come to clearly another number. */
  tells: boolean
}

/** What a moon is worth: all of it within reach, half of it one melon beyond. */
export const worth = (plait: number): number => (within(plait) ? 1 : off(plait) === 2 ? 0.5 : 0)

/**
 * What a number of plants is worth: as much as the moon in which they are eaten, as far as it can be seen
 * today. One more or one fewer than `right` does no harm, and two still count half.
 */
export const fit = ({ plants, right: r }: Pick<Planting, 'plants' | 'right'>): number => worth(MIDDLE + plants - r)
/** The plait would end where hands reach it and goats do not. That is also what the practice asks for. */
export const fits = (p: Pick<Planting, 'plants' | 'right'>): boolean => fit(p) === 1

/** Goes through a life once more, planting by planting. */
export function plantings(l: Life, numbers: readonly number[]): Planting[] {
  let look = start(l)
  return numbers.map((plants) => {
    const now = look
    look = flow(l, now, plants)
    const r = right(l, now)
    // Once every row is one's own planting and nobody comes or goes, there is nothing left to notice.
    const open = now.t < RIPENS || changed(l, now.t) || l.parties.length > 0
    return { look: now, plants, right: r, tells: open && (Math.abs(treeOnly(l, now) - r) >= 2 || Math.abs(todayOnly(l, now) - r) >= 2) }
  })
}

/** A way of choosing a number from what can be seen. */
export type Choice = (l: Life, s: Look) => number

/** Plays a life with one way of choosing: what was planted, and the plait at the start and after each of eleven moons. */
export function play(l: Life, choose: Choice): { numbers: number[]; plait: number[] } {
  let s = start(l)
  const numbers: number[] = []
  const plait = [s.plait]
  while (s.t < LAST) {
    const plants = s.t < MOONS ? held(Math.round(choose(l, s))) : 0
    if (s.t < MOONS) numbers.push(plants)
    s = flow(l, s, plants)
    plait.push(s.plait)
  }
  return { numbers, plait }
}

/** The moons whose plait is the traveller's own doing: those in which best play from the first day keeps it within reach. */
export function theirs(l: Life): number[] {
  return play(l, right).plait.flatMap((n, moon) => (moon >= RIPENS && within(n) ? [moon] : []))
}

export const mean = (list: readonly number[]): number => (list.length === 0 ? 0 : list.reduce((sum, x) => sum + x, 0) / list.length)

/** Shares of both counts that a way of choosing earns in a life, and how many of its plantings tell. */
export function earned(l: Life, choose: Choice, moons = theirs(l)): { underway: number; tells: number; reach: number } {
  const { numbers, plait } = play(l, choose)
  const told = plantings(l, numbers).filter((p) => p.tells)
  return { underway: mean(told.map(fit)), tells: told.length, reach: mean(moons.map((m) => worth(plait[m] as number))) }
}

const partly = (share: number): Choice => (l, s) => mouths(l, s.t, s.t) + share * (MIDDLE - s.plait)

/** Ways to plant without counting what is on its way. A life in which one of them earns more than half is dealt again. */
export const HABITS: Readonly<Record<string, Choice>> = {
  'as many as eat today': (l, s) => mouths(l, s.t, s.t),
  'as many as will eat from this row': (l, s) => mouths(l, s.t, s.t + RIPENS),
  'nothing': () => 0,
  'a full row': () => HOLLOWS,
  'always four': () => 4,
  'as many as eat, and what the plait lacks': partly(1),
  'as many as eat, and half of what it lacks': partly(1 / 2),
  'as many as eat, and a third of what it lacks': partly(1 / 3),
  'as many as eat, and a fifth of what it lacks': partly(1 / 5),
  'what the plait lacks': (_, s) => MIDDLE - s.plait,
  'as many as eat, one more or one fewer': (l, s) => mouths(l, s.t, s.t) + Math.sign(MIDDLE - s.plait),
  'a full row or nothing': (_, s) => (s.plait < MIDDLE ? HOLLOWS : 0),
  'the ripe row and no other': (l, s) => 2 * mouths(l, s.t, s.t) + MIDDLE - s.plait - s.way[0],
  'as in the ripe row': (_, s) => s.way[0],
  'as last time': (_, s) => s.way[2],
  'the mean of the rows': (_, s) => mean(s.way),
}
