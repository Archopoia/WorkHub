import type { Rng } from '@/core/rng'

/**
 * What the wall is made of, and how it is dealt.
 *
 * In the first set of rules a stone stands on feet, and under every foot, place by place, belongs the
 * print of just that foot. In the second a board has doors, and on the sill below it as many of each
 * kind have to be asleep as there are doors of that shape, in whatever order.
 *
 * Everything is picked out of complete lists instead of being drawn until it fits, so dealing always ends.
 */

/** Which set of rules: 0 feet and shoes, 1 doors and sleepers. */
export type Family = 0 | 1

/** A shape that stands above and is looked for below. 0 and 1, 2 and 3, 4 and 5 look alike; `story.ts` says who they are. */
export type Kind = 0 | 1 | 2 | 3 | 4 | 5
export const KINDS: readonly Kind[] = [0, 1, 2, 3, 4, 5]
const TWIN: Record<Kind, Kind> = { 0: 1, 1: 0, 2: 3, 3: 2, 4: 5, 5: 4 }

/** What lies below; null is a bare brick, or an empty place on the sill. */
export type Bed = readonly (Kind | null)[]

/**
 * What is wrong: nothing lies in one place, somebody else does, two neighbours have changed places (first set),
 * or one kind is there once too often while another is missing (second set).
 */
export type Slip = 'gone' | 'other' | 'swap' | 'twice'

/** Lichen, a chipped corner, a snail on the crest, something Buckle forgot. Odd to look at, and it does no harm. */
export type Odd = 0 | 1 | 2 | 3

export interface Stone {
  /** Feet from left to right; in the second set the doors of a board. */
  top: readonly Kind[]
  bed: Bed
  slip: Slip | null
  /** The slip lies between two look-alikes. */
  near: boolean
  odd: Odd | null
}

/** When Buckle put these shoes back. The later it was, the more alike what he mixed up. */
export type Shift = 'day' | 'dusk' | 'night'

export interface Line {
  kind: Shift
  /** In walking order. */
  stones: Stone[]
}

export const STONES = 15
/** Stones of a line that will not go down, and loaves of clay to lay under them. */
export const LOAVES = 5
export const SHORT = 9
export const SHORT_LOAVES = 3
/** Sides of the turning beam: one that is shown, three to try. */
export const SIDES = 4

const DOORS = 4
const FEET: Record<Shift, number> = { day: 4, dusk: 5, night: 5 }

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i)
const tally = (row: Bed, kind: Kind): number => row.filter((k) => k === kind).length
const kindsIn = (row: Bed): number => new Set(row).size

/** Whether a stone goes down by itself. */
export function fits({ top, bed }: Pick<Stone, 'top' | 'bed'>, family: Family): boolean {
  return family === 0 ? top.every((k, i) => bed[i] === k) : KINDS.every((k) => tally(bed, k) === tally(top, k))
}

/** What a finger would point at: who finds nothing of its own below, what lies there instead, and where. */
export interface Amiss {
  above: Kind
  /** Null is a bare brick or an empty place. */
  below: Kind | null
  tops: readonly number[]
  beds: readonly number[]
}

/** What does not fit about a stone; null when it goes down. */
export function amiss({ top, bed }: Pick<Stone, 'top' | 'bed'>, family: Family): Amiss | null {
  if (family === 0) {
    const at = range(top.length).filter((i) => bed[i] !== top[i])
    const above = top[at[0] ?? -1]
    return above === undefined ? null : { above, below: bed[at[0] ?? -1] ?? null, tops: at, beds: at }
  }
  const above = KINDS.find((k) => tally(bed, k) < tally(top, k))
  const below = KINDS.find((k) => tally(bed, k) > tally(top, k)) ?? null
  return above === undefined ? null : { above, below, tops: [top.lastIndexOf(above)], beds: [bed.lastIndexOf(below)] }
}

/** Two look-alikes side by side; in the second set, where order says nothing, both anywhere in the row. */
export function alike(row: Bed, family: Family): boolean {
  return row.some((k, i) => k !== null && (family === 0 ? row[i - 1] === TWIN[k] : row.includes(TWIN[k])))
}

/** Feet: neighbours differ, and no kind stands there three times. */
function tidy(row: Bed): boolean {
  return row.every((k, i) => i === 0 || k !== row[i - 1]) && KINDS.every((k) => tally(row, k) <= 2)
}

/** A way of going wrong, and whether it lies between look-alikes. */
type Mistake = readonly [slip: Slip, near: boolean]

/** Every bed below a row that goes wrong like this. */
function wrongBeds(family: Family, top: readonly Kind[], [slip, near]: Mistake): Bed[] {
  return top.flatMap((k, i): Bed[] => {
    const put = (x: Kind | null): Bed => top.map((y, j) => (j === i ? x : y))
    const others = KINDS.filter((x) => x !== k && (x === TWIN[k]) === near)
    switch (slip) {
      case 'gone':
        return [put(null)]
      case 'other':
        // A guest has no door here, and a plain one does not even look like somebody who has.
        return others.filter((x) => family === 0 || (!top.includes(x) && (near || !top.includes(TWIN[x])))).map(put)
      case 'swap': {
        const next = others.find((x) => x === top[i + 1])
        return next === undefined ? [] : [top.map((y, j) => (j === i ? next : j === i + 1 ? k : y))]
      }
      case 'twice':
        return tally(top, k) === 2 ? others.filter((x) => top.includes(x)).map(put) : []
    }
  })
}

/** Whether a wrong bed, seen without the row above it, looks like any other. A bare brick is seen in any case. */
function inconspicuous(family: Family, top: readonly Kind[], bed: Bed): boolean {
  return bed.includes(null) || ((family === 1 || tidy(bed)) && kindsIn(bed) === kindsIn(top) && alike(bed, family) === alike(top, family))
}

/** What is asked of an upper row when it is dealt. */
interface Wish {
  places: number
  /** Whether look-alikes stand in it. */
  alike: boolean
  /** Every way in which it has to be able to go wrong. */
  able: readonly Mistake[]
}

const shelves = new Map<string, Kind[][]>()

/** A list that is worked out the first time somebody asks for it. */
function once(key: string, make: () => Kind[][]): Kind[][] {
  const known = shelves.get(key) ?? make()
  shelves.set(key, known)
  return known
}

/** All rows of so many places that may stand above. Boards have one shape twice, so that counting kinds alone is not enough. */
function uppers(family: Family, places: number): Kind[][] {
  return once(`${family} ${places}`, () => {
    const all = range(places).reduce<Kind[][]>((list) => list.flatMap((row) => KINDS.map((k) => [...row, k])), [[]])
    return all.filter((row) => (family === 0 ? tidy(row) : kindsIn(row) === DOORS - 1))
  })
}

/** All upper rows that meet a wish. */
function shelf(family: Family, wish: Wish): Kind[][] {
  return once(JSON.stringify([family, wish]), () =>
    uppers(family, wish.places).filter((top) => alike(top, family) === wish.alike && wish.able.every((m) => wrongBeds(family, top, m).some((bed) => inconspicuous(family, top, bed)))),
  )
}

const ORDERS = range(DOORS).reduce<number[][]>((list) => list.flatMap((o) => range(DOORS).filter((i) => !o.includes(i)).map((i) => [...o, i])), [[]])

/** Sleepers never lie the way the doors stand: at most half of them happen to lie below their own shape. */
function mixed(rng: Rng, top: readonly Kind[], bed: Bed): Bed {
  return rng.pick(ORDERS.map((order) => order.map((i) => bed[i] ?? null)).filter((b) => b.filter((k, i) => k === top[i]).length <= DOORS / 2))
}

/** Puts something below a row: what belongs there, or a mistake. */
function shod(rng: Rng, family: Family, top: readonly Kind[], mistake: Mistake | undefined): Stone {
  const bed = mistake ? rng.pick(wrongBeds(family, top, mistake).filter((b) => inconspicuous(family, top, b))) : top
  return { top, bed: family === 0 ? bed : mixed(rng, top, bed), slip: mistake?.[0] ?? null, near: mistake?.[1] ?? false, odd: null }
}

/** What feet and fingers do by themselves: five in a row, every second, every third, pairs. */
export const HABITS: readonly (readonly number[])[] = [
  ...range(STONES - LOAVES + 1).map((from) => range(LOAVES).map((i) => from + i)),
  ...range(7).map((from) => range(LOAVES).map((i) => from + 2 * i)),
  ...range(3).map((from) => range(LOAVES).map((i) => from + 3 * i)),
  [0, 1, 5, 6, 10],
  [0, 1, 6, 7, 12],
]

/** Every way to choose `count` out of a list. */
export function choices(from: readonly number[], count: number): number[][] {
  if (count === 0) return [[]]
  return from.flatMap((x, i) => choices(from.slice(i + 1), count - 1).map((rest) => [x, ...rest]))
}

/** Longest run of neighbours that are all on the list, or all off it. */
function longest(list: readonly number[], length: number, on: boolean): number {
  let run = 0
  return Math.max(...range(length).map((i) => (run = list.includes(i) === on ? run + 1 : 0)))
}

/** Where the five may lie: never more than two wrong stones or five right ones running, and no habit finds more than three. */
const SPREADS = choices(range(STONES), LOAVES).filter((list) => longest(list, STONES, true) <= 2 && longest(list, STONES, false) <= 5 && HABITS.every((h) => h.filter((i) => list.includes(i)).length <= 3))

const changedPair = (family: Family): Slip => (family === 0 ? 'swap' : 'twice')

/** What goes wrong on a line besides the bare bricks, shared between somebody else's shoe and a changed pair. */
function mixUps(rng: Rng, kind: Shift, family: Family): Mistake[] {
  const changed = changedPair(family)
  const [one, two] = rng.chance(0.5) ? (['other', changed] as const) : ([changed, 'other'] as const)
  if (kind === 'day') return [['other', false], [changed, false], [one, false]]
  if (kind === 'dusk') return [[one, false], ['other', true], [changed, true], [two, true]]
  return [['other', true], ['other', true], [changed, true], [changed, true]]
}

/** Mistakes that can only be made where look-alikes stand. */
function needsAlike([slip, near]: Mistake, family: Family): boolean {
  return family === 0 ? slip === 'swap' && near : (slip === 'twice' && near) || (slip === 'other' && !near)
}

/** Share of the stones that hold look-alikes. It is the same over a bare brick, over a mix-up and over what goes down, so that one row alone gives nothing away. */
const ALIKE: Record<Shift, number> = { day: 2 / 3, dusk: 3 / 4, night: 1 }

export function drawLine(rng: Rng, kind: Shift, family: Family): Line {
  const places = family === 0 ? FEET[kind] : DOORS
  const wrong = rng.shuffle(rng.pick(SPREADS))
  const right = rng.shuffle(range(STONES).filter((i) => !wrong.includes(i)))
  const holding = (count: number): number => Math.floor(count * ALIKE[kind]) + Number(rng.chance((count * ALIKE[kind]) % 1))
  // Mix-ups that cannot do without look-alikes come first, the others in whatever order.
  const others = rng.shuffle(mixUps(rng, kind, family)).sort((a, b) => Number(needsAlike(b, family)) - Number(needsAlike(a, family)))
  const gaps = range(LOAVES - others.length).map((): Mistake => ['gone', false])
  const slips = [gaps, others].flatMap((sort) => {
    const count = holding(sort.length)
    return sort.map((mistake, i) => ({ mistake, alike: i < count }))
  })
  const calm = right.slice(0, holding(right.length))
  const odd = [...rng.shuffle(wrong).slice(0, 2), ...rng.shuffle(right).slice(0, 4)]
  const stones = range(STONES).map((i): Stone => {
    const slip = slips[wrong.indexOf(i)]
    const top = rng.pick(shelf(family, { places, alike: slip ? slip.alike : calm.includes(i), able: slip ? [slip.mistake] : [] }))
    return { ...shod(rng, family, top, slip?.mistake), odd: odd.includes(i) ? rng.pick([0, 1, 2, 3] as const) : null }
  })
  return { kind, stones }
}

/** The look-alike of the practice: whoever belongs to `above` finds the shoe of `below`, a lion the shoe of a camel. */
export const SHOWN = { above: 1, below: 0 } as const satisfies Record<string, Kind>

const TRIOS = choices(range(SHORT), SHORT_LOAVES).filter((t) => longest(t, SHORT, true) <= 2 && new Set(t.map((i) => i % 3)).size > 1)

/** Which three are wrong on each side of the beam. One of the odd ones is wrong on every side that is tried, as many as chance would have it. */
function drawSides(rng: Rng): { odd: number[]; sides: number[][] } {
  const first = rng.shuffle(rng.pick(TRIOS))
  const odd = rng.shuffle(range(SHORT).filter((i) => !first.includes(i))).slice(0, SHORT_LOAVES)
  const sides = [first]
  while (sides.length < SIDES) {
    const before = sides.at(-1) ?? first
    sides.push(rng.shuffle(rng.pick(TRIOS.filter((t) => t.filter((i) => odd.includes(i)).length === 1 && t.filter((i) => before.includes(i)).length <= 1))))
  }
  return { odd, sides }
}

/**
 * The short line: nine stones above a beam with four sides, each with one gap, one shoe that is somebody else's and
 * one changed pair. The stones stay the same while the beam turns. Side 0 is the one that is shown: there the wrong
 * shoe is a look-alike, and lichen, a chipped corner and a snail sit on stones that go down.
 */
export function drawLesson(rng: Rng, family: Family): Stone[][] {
  const { odd, sides } = drawSides(rng)
  const sorts: readonly Mistake[] = [['other', false], ['gone', false], [changedPair(family), false]]
  /** What goes wrong with a stone on one side; the order of the three on a side is by chance already. */
  const slipOf = (i: number, side: number): Mistake | undefined => (side === 0 && sides[0]?.[0] === i ? ['other', true] : sorts[sides[side]?.indexOf(i) ?? -1])
  const tops = range(SHORT).map((i) => {
    const able = range(SIDES).map((side) => slipOf(i, side)).filter((m) => m !== undefined)
    const rows = shelf(family, { places: DOORS, alike: able.some((m) => needsAlike(m, family)), able })
    return rng.pick(sides[0]?.[0] === i ? rows.filter((top) => tally(top, SHOWN.above) === 1 && tally(top, SHOWN.below) === 0) : rows)
  })
  return range(SIDES).map((side) =>
    tops.map((top, i): Stone => {
      const mistake = slipOf(i, side)
      const lion = top.map((k) => (k === SHOWN.above ? SHOWN.below : k))
      const stone = mistake?.[1] ? { top, bed: family === 0 ? lion : mixed(rng, top, lion), slip: mistake[0], near: true } : shod(rng, family, top, mistake)
      return { ...stone, odd: odd.includes(i) ? (odd.indexOf(i) as Odd) : null }
    }),
  )
}
