/**
 * A rock cut up by slits: round halls on a grid of triangles, and between them clefts as high as a house.
 * All but one of them bend, so nobody on the floor sees from one hall into the next.
 * What lies where, which way leads on from where, and how many slits it is from anywhere to a hall.
 */

export type Point = readonly [x: number, z: number]

/** Metres from the middle of a hall to the middle of the next. */
const APART = 22
/** Radius of a hall's floor, width of a slit, and how much of the way to the middle of its bend a slit runs straight. */
export const FLOOR = 6
export const WIDTH = 4.6
const STRAIGHT = 0.62

/** Where a hall can lie, seen from the road from left to right, the row at the back first. */
export const SPOTS: readonly Point[] = [3, 4, 5, 4, 3].flatMap((wide, row) => Array.from({ length: wide }, (_, i): Point => [(i - (wide - 1) / 2) * APART, (row - 2) * APART * Math.sqrt(0.75) - 6]))

/** The hall behind the front slit, and the one in the middle of the rock from which the chase begins. */
export const FRONT = 17
export const START = 9

/** Below a ledge one stands at its foot and gets no farther: as a place, this plus the number of its slit. */
export const FOOT = SPOTS.length

const each = <T>(of: (a: Point, b: Point) => T): readonly T[][] => SPOTS.map((a) => SPOTS.map((b) => of(a, b)))

/** Whole metres and whole degrees, so that every machine deals the same rock. */
const AIR = each(([x, z], [toX, toZ]) => Math.round(Math.hypot(toX - x, toZ - z)))
const HEADING = each(heading)

/** Where one looks from one point to another, in degrees: 0 is away from the road, 90 to the right of that. */
function heading([x, z]: Point, [toX, toZ]: Point): number {
  return (Math.round((Math.atan2(toX - x, z - toZ) * 180) / Math.PI) + 360) % 360
}

/** Whole metres through the air between two halls. */
export const air = (a: number, b: number): number => AIR[a]?.[b] as number
/** Where a hall lies, seen from another. */
export const towards = (from: number, to: number): number => HEADING[from]?.[to] as number
/** How far somebody who looks one way has to turn to look another way: to the right up to 179, to the left down to -180. */
export const turn = (from: number, to: number): number => ((to - from + 540) % 360) - 180
/** The same, always to the right: 0 to 359. */
export const clockwise = (from: number, to: number): number => (to - from + 360) % 360

const beside = (a: number, b: number): boolean => air(a, b) === APART

/** Two spots side by side; a slit can only run between such. */
export const PAIRS: ReadonlyArray<readonly [number, number]> = SPOTS.flatMap((_, a) => SPOTS.flatMap((_, b) => (a < b && beside(a, b) ? [[a, b] as const] : [])))
export const NEIGHBOURS: readonly number[][] = SPOTS.map((_, a) => SPOTS.flatMap((_, b) => (beside(a, b) ? [b] : [])))
/** Three spots side by side, in the order of their numbers. Slits bend round the middle of such a triangle. */
export const TRIANGLES: ReadonlyArray<readonly [number, number, number]> = PAIRS.flatMap(([a, b]) => SPOTS.flatMap((_, c) => (b < c && beside(a, c) && beside(b, c) ? [[a, b, c] as const] : [])))
const MIDDLES: readonly Point[] = TRIANGLES.map((t) => [0, 1].map((k) => t.reduce((sum, h) => sum + (SPOTS[h]?.[k] as number), 0) / 3) as unknown as Point)
const TO_MIDDLE: readonly number[][] = SPOTS.map((a) => MIDDLES.map((b) => heading(a, b)))
/** Spots at the outer wall, where a river can get out. The one behind the front slit is open anyway. */
export const RIM: readonly number[] = NEIGHBOURS.flatMap((near, h) => (near.length < 6 && h !== FRONT ? [h] : []))

const AT_PAIR: readonly number[][][] = SPOTS.map((_, a) => SPOTS.map((_, b) => TRIANGLES.flatMap((t, i) => (a !== b && t.includes(a) && t.includes(b) ? [i] : []))))
/** Triangles on either side of a pair, or the only one at the edge of the rock. */
export const trianglesAt = (a: number, b: number): readonly number[] => AT_PAIR[a]?.[b] as readonly number[]

/** On one level, or between two heights: up and down a stair, or down over a ledge that nobody gets up again. */
export type Way = 'level' | 'stair' | 'ledge'

export interface Slit {
  /** The two halls it joins; where one lies higher, that one first. */
  ends: readonly [number, number]
  way: Way
  /** The triangle round whose middle it bends, an index into `TRIANGLES`. Null: it runs straight. */
  bend: number | null
}

/** The middle line of a slit from its first hall to its second. A bent one is straight as far as the second point and from the fourth, with one curve round the third between them. */
export function middleLine({ ends, bend }: Slit): readonly Point[] {
  const [a, b] = ends.map((h) => SPOTS[h] as Point) as [Point, Point]
  if (bend === null) return [a, b]
  const middle = MIDDLES[bend] as Point
  const straight = ([x, z]: Point): Point => [x + STRAIGHT * (middle[0] - x), z + STRAIGHT * (middle[1] - z)]
  return [a, straight(a), middle, straight(b), b]
}

/** Through which slit somebody goes, and where they stand then: in a hall, or at the foot of a ledge. */
export interface Pass {
  slit: number
  to: number
}

/** A way out of a hall. */
export interface Exit extends Pass {
  /** Where its mouth lies as one stands in the middle of the hall. A slit begins straight towards its bend. */
  mouth: number
}

/** What there is to know of a rock for somebody who looks down on it for long enough. */
export interface Chart {
  /** Ways out of every place, by its number. */
  exits: ReadonlyArray<readonly Exit[]>
  /** Fewest slits from every place to a hall. */
  least(goal: number): readonly number[]
}

export function survey(slits: readonly Slit[]): Chart {
  const exits: Exit[][] = Array.from({ length: FOOT + slits.length }, () => [])
  /** Places from which one slit leads here. */
  const into: number[][] = exits.map(() => [])
  const leads = (from: number, slit: number, to: number, mouth: number): void => {
    exits[from]?.push({ slit, to, mouth })
    into[to]?.push(from)
  }
  slits.forEach(({ ends: [a, b], way, bend }, slit) => {
    const mouth = (at: number, other: number): number => (bend === null ? towards(at, other) : (TO_MIDDLE[at]?.[bend] as number))
    leads(a, slit, b, mouth(a, b))
    leads(b, slit, way === 'ledge' ? FOOT + slit : a, mouth(b, a))
    // Whoever has run against a ledge has only the way back before them.
    if (way === 'ledge') leads(FOOT + slit, slit, b, mouth(a, b))
  })
  const tables: Array<readonly number[] | undefined> = []
  return { exits, least: (goal) => (tables[goal] ??= ripple(into, goal)) }
}

const charts = new WeakMap<readonly Slit[], Chart>()

/** The same for a rock that has been dealt: surveyed once, however often it is asked for. */
export function chartOf(slits: readonly Slit[]): Chart {
  const chart = charts.get(slits) ?? survey(slits)
  charts.set(slits, chart)
  return chart
}

/** Goes back from a hall ring by ring. What cannot reach it stays infinitely far. */
function ripple(into: ReadonlyArray<readonly number[]>, goal: number): number[] {
  const least = into.map(() => Infinity)
  least[goal] = 0
  const reached = [goal]
  for (const at of reached) {
    for (const from of into[at] as readonly number[]) {
      if (least[from] !== Infinity) continue
      least[from] = (least[at] as number) + 1
      reached.push(from)
    }
  }
  return least
}

/** A shortest way to a hall, slit by slit. */
export function shortest({ exits, least }: Chart, from: number, goal: number): Exit[] {
  const left = least(goal)
  const way: Exit[] = []
  for (let at = from; at !== goal; ) {
    const next = exits[at]?.find(({ to }) => (left[to] as number) < (left[at] as number))
    if (!next) throw new Error(`canyon: no way from ${from} to ${goal}`)
    way.push(next)
    at = next.to
  }
  return way
}

/** The ways out without the slit somebody came by. Where there is no other, that one. */
export function onward(ways: readonly Exit[], came: number | null): readonly Exit[] {
  const others = ways.filter(({ slit }) => slit !== came)
  return others.length > 0 ? others : ways
}
