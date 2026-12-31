import { arrangements, CAMPS, hurts, point, THINGS, type Camp, type Halt, type Thing, type Wishes } from './elders'

/**
 * What can be known about two camps from what their elders have shown, and nothing beyond it. Somebody who
 * listens well reckons with every set of stakes that fits all of it, and with none that does not.
 */

/** Two things compared over a cup of tea. */
export interface Choice {
  dear: Thing
  less: Thing
  /** Both arms round it: the stake is at least double. */
  twice: boolean
}

/** What an elder went to pull at when they left the carpet. */
export interface Leaving {
  halts: readonly Halt[]
  hurts: Thing
}

export type Shown = Choice | Leaving
/** shown[camp], in the order in which it was seen. */
export type Told = readonly (readonly Shown[])[]

export const isChoice = (x: Shown): x is Choice => 'dear' in x

export function compare(stake: readonly number[], a: Thing, b: Thing): Choice {
  const [dear, less] = (stake[a] as number) > (stake[b] as number) ? [a, b] : [b, a]
  return { dear, less, twice: (stake[dear] as number) >= 2 * (stake[less] as number) }
}

/** What a camp has to spread over its four things, and the most it can put on one. */
const TOTAL = 20
const MOST = 10

/**
 * Every way in which a camp can hold four things dear: four different whole numbers, each higher than the
 * next by a seventh at least, in any order. 15 sets, 360 rows.
 */
export const ROWS: readonly (readonly number[])[] = sets().flatMap((set) => orders([0, 1, 2, 3]).map((order) => order.map((i) => set[i] as number)))

function sets(): number[][] {
  const clear = (more: number, less: number): boolean => 100 * more >= 114 * less
  const found: number[][] = []
  for (let a = 1; a <= MOST; a++)
    for (let b = 1; b < a; b++)
      for (let c = 1; c < b; c++) {
        const d = TOTAL - a - b - c
        if (d >= 1 && d < c && clear(a, b) && clear(b, c) && clear(c, d)) found.push([a, b, c, d])
      }
  return found
}

export function orders<T>(items: readonly T[]): T[][] {
  return items.length === 0 ? [[]] : items.flatMap((first, i) => orders(items.filter((_, k) => k !== i)).map((rest) => [first, ...rest]))
}

export const ARRANGEMENTS: readonly (readonly Halt[])[] = arrangements(THINGS.length)

/** The place of an arrangement in the list of all of them. */
export const indexOf = (halts: readonly Halt[]): number => halts.reduce<number>((at, halt) => at * 5 + halt, 0)

/** Whether a camp with this row of stakes would have shown this. */
export function fits(wish: Wishes, camp: Camp, row: readonly number[], x: Shown): boolean {
  if (!isChoice(x)) return hurts({ stake: [row, row], wish }, camp, x.halts) === x.hurts
  const [dear, less] = [row[x.dear] as number, row[x.less] as number]
  return dear > less && dear >= 2 * less === x.twice
}

/** The rows of stakes that agree with everything a camp has shown. */
export function fitting(wish: Wishes, camp: Camp, shown: readonly Shown[]): (readonly number[])[] {
  return ROWS.filter((row) => shown.every((x) => fits(wish, camp, row, x)))
}

/** What one point of stake brings a camp, four numbers for every arrangement. */
function points(wish: Wishes, camp: Camp): Int8Array {
  return Int8Array.from(ARRANGEMENTS.flatMap((halts) => THINGS.map((t) => point(wish, camp, t, halts))))
}

/** The gain of a camp in every arrangement, added up over all rows it may have. */
function hopes(wish: Wishes, camp: Camp, rows: readonly (readonly number[])[]): number[] {
  const p = points(wish, camp)
  const sums = ARRANGEMENTS.map(() => 0)
  for (const [a, b, c, d] of rows as readonly (readonly [number, number, number, number])[])
    for (let k = 0, i = 0; k < sums.length; k++, i += 4) {
      const gain = a * (p[i] as number) + b * (p[i + 1] as number) + c * (p[i + 2] as number) + d * (p[i + 3] as number)
      if (gain > 0) sums[k] = (sums[k] as number) + gain
    }
  return sums
}

/** How much every arrangement promises, going by what both camps have shown; `most` is the highest of these numbers. */
export interface Outlook {
  promise: readonly number[]
  most: number
}

export function outlook(wish: Wishes, told: Told): Outlook {
  const [a, b] = CAMPS.map((camp) => hopes(wish, camp, fitting(wish, camp, told[camp] ?? []))) as [number[], number[]]
  const promise = a.map((x, k) => x * (b[k] as number))
  return { promise, most: Math.max(...promise) }
}

/** Share of what could be hoped for, going by what has been shown, that an arrangement secures. */
export function wise({ promise, most }: Outlook, halts: readonly Halt[]): number {
  return Math.sqrt((promise[indexOf(halts)] as number) / most)
}

/** Whether it is certain which of two things is dearer to a camp: all rows it may have agree. */
export function sure(rows: readonly (readonly number[])[], a: Thing, b: Thing): boolean {
  return new Set(rows.map((row) => (row[a] as number) > (row[b] as number))).size === 1
}

/** Pairs of things, six at most, of which it is certain which one is dearer to a camp. */
export function settled(wish: Wishes, camp: Camp, shown: readonly Shown[]): number {
  const rows = fitting(wish, camp, shown)
  return THINGS.flatMap((a) => THINGS.filter((b) => b > a && sure(rows, a, b))).length
}
