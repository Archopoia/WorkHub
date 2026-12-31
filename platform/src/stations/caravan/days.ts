import { createRng, type Rng } from '@/core/rng'
import type { Band } from '../contract'
import { STAY, type Circle, type Day, type Kind, type People } from './rounds'
import { drawNet, netOf, PLACES, SILL, START, stretchesBetween, type Net, type Valley } from './valley'

/** Draws a valley and its days from nothing but numbers: what `tools/find-valleys.ts` has found is drawn again here in the same way. */

export type Family = 0 | 1
export const MUSICIANS = 0

/** What a band is dealt: jars, how many sit together, and how many circles call. Four houses more than circles have their door shut. */
export const BANDS: Record<Band, { jars: number; people: readonly People[]; callers: number }> = {
  1: { jars: 12, people: [1, 1, 2, 2, 4, 4, 6], callers: 3 },
  2: { jars: 14, people: [1, 1, 2, 2, 4, 4, 6, 6], callers: 4 },
  3: { jars: 15, people: [1, 1, 2, 2, 2, 4, 4, 6, 6], callers: 4 },
}
const SHUT = 4
export const housesIn = (band: Band): number => BANDS[band].people.length + SHUT

/** The six days that count. The cloud is kept for applications. */
export const programme = (free: boolean): readonly Kind[] => ['none', 'house', 'none', 'door', 'none', free ? 'house' : 'cloud']

/** Which valley: numbers are counted for each band and set of rules by itself. */
export interface Which {
  band: Band
  family: Family
  number: number
}
const rngOf = ({ band, family, number }: Which, what: string): Rng => createRng(`caravan ${band} ${family} ${number} ${what}`)

export const landOf = (which: Which): Pick<Valley, 'cairns' | 'stretches'> | null => drawNet(rngOf(which, 'valley'))

/** Cairns in the order in which houses are tried behind them, and the one with the reed bed. Houses stand two to nine stretches from the start, the reed bed two or three. */
export function plotsIn(which: Which, land: Pick<Valley, 'cairns' | 'stretches'>): { order: number[]; cutter: number | null } {
  const net = netOf(land)
  const between = (from: number, to: number) => (cairn: number): boolean => {
    const far = stretchesBetween(net, START, cairn)
    return far >= from && far <= to
  }
  const order = rngOf(which, 'houses').shuffle(PLACES.flatMap((_, i) => (land.cairns[i] && i !== SILL ? [i] : [])).filter(between(2, 9)))
  return { order, cutter: which.family === MUSICIANS ? null : (order.find(between(2, 3)) ?? null) }
}

/** What is kept of a valley that has been found. From these few numbers everything is drawn again. */
export interface Found {
  number: number
  /** Which draw gives each of the three mornings to practise, and each of the six that count. */
  lessons: readonly number[]
  days: readonly number[]
  /** With which jar the change of each of the six comes, 0 for quiet ones. */
  after: readonly number[]
  /** In the order in which they found their ground: to build them again takes longer than all the rest. */
  houses: readonly number[]
}
export const packed = ({ number, lessons, days, after, houses }: Found): number[] => [number, ...lessons, ...days, ...after, ...houses]
export const unpacked = (row: readonly number[]): Found => ({ number: row[0] ?? 0, lessons: row.slice(1, 4), days: row.slice(4, 10), after: row.slice(10, 16), houses: row.slice(16) })

/** A valley with its mornings as they were found, before the houses get their looks. */
export interface Drawn {
  valley: Valley
  lessons: Day[]
  days: Day[]
}

export function redraw(which: Which, free: boolean, { lessons, days, after, houses }: Found): Drawn {
  const land = there(landOf(which))
  const valley: Valley = { ...land, houses, looks: [], cutter: plotsIn(which, land).cutter }
  return {
    valley,
    lessons: lessons.map((draw) => there(drawLesson(which, valley, draw))),
    days: programme(free).map((kind, i) => ({ ...there(drawDay(which, valley, kind, days[i] ?? 0)), after: after[i] ?? 0 })),
  }
}

function there<T>(drawn: T | null): T {
  if (drawn === null) throw new Error('valleys.json was found by other code than this. Find it again: npx tsx tools/find-valleys.ts')
  return drawn
}

/** One draw of a morning that counts; null where the musicians find no way. */
export function drawDay(which: Which, valley: Valley, kind: Kind, draw: number): Day | null {
  const { jars, people, callers } = BANDS[which.band]
  const rng = rngOf(which, `${kind} ${draw}`)
  const homes = rng.shuffle(valley.houses).slice(0, people.length)
  const sizes = rng.shuffle(people)
  const waiting = homes.map((at, i): Circle => ({ at, people: sizes[i] ?? 1, until: STAY, reeds: true }))
  const day = { jars, change: kind, after: 0, behind: null } as const
  if (which.family !== MUSICIANS) {
    const chewed = new Set(rng.shuffle(waiting.map((_, i) => i)).slice(0, callers))
    return { ...day, circles: waiting.map((c, i) => ({ ...c, reeds: !chewed.has(i) })), way: [] }
  }
  const parade = drawParade(valley, waiting, callers, jars, rng)
  return parade && { ...day, ...parade }
}

const [TRIES, HOP] = [12, 5]
/** Jars somebody needs to have left when the musicians reach their last guests. */
const SPARE = 3

/**
 * The way of the musicians: from a cairn where nobody waits by shortest ways from guests to guests, over no cairn
 * twice and past nobody else. They reach no circle before a traveller could.
 */
function drawParade(valley: Valley, waiting: readonly Circle[], guests: number, jars: number, rng: Rng): Pick<Day, 'circles' | 'way'> | null {
  const net = netOf(valley)
  const homes = new Set(waiting.map((c) => c.at))
  const benches = PLACES.flatMap((_, i) => (valley.cairns[i] && i !== START && !homes.has(i) ? [i] : []))
  for (let t = 0; t < TRIES; t++) {
    const way = [rng.pick(benches)]
    const until = new Map<number, number>()
    while (until.size < guests) {
      const hop = drawHop(net, waiting, way, until, homes, jars, rng)
      if (!hop) break
      way.push(...hop.way)
      until.set(hop.guest, way.length - 1)
    }
    if (until.size === guests) return { way, circles: waiting.map((c, i) => ({ ...c, until: until.get(i) ?? STAY })) }
  }
  return null
}

function drawHop(net: Net, waiting: readonly Circle[], way: readonly number[], met: ReadonlyMap<number, number>, homes: ReadonlySet<number>, jars: number, rng: Rng): { guest: number; way: number[] } | null {
  const at = way.at(-1) ?? START
  const walked = way.length - 1
  for (const guest of rng.shuffle(waiting.map((_, i) => i))) {
    const goal = waiting[guest]?.at ?? START
    const hop = stretchesBetween(net, at, goal)
    if (met.has(guest) || hop > HOP || walked + hop > jars - SPARE || walked + hop < stretchesBetween(net, START, goal)) continue
    const path = drawPath(net, at, goal, rng)
    if (path.every((cairn, i) => cairn !== START && !way.includes(cairn) && (i === path.length - 1 || !homes.has(cairn)))) return { guest, way: path }
  }
  return null
}

/** One of the shortest ways by lot, the first cairn left out. */
function drawPath(net: Net, from: number, to: number, rng: Rng): number[] {
  const path: number[] = []
  for (let at = from; at !== to; ) {
    const left = stretchesBetween(net, at, to)
    at = rng.pick((net.near[at] ?? []).filter((n) => stretchesBetween(net, n, to) === left - 1))
    path.push(at)
  }
  return path
}

/** Mornings to practise: ten jars, four people who drink alone and two circles of six, all close by. The two sixes are the last in the list. */
export const LESSON = { jars: 10, people: [1, 1, 1, 1, 6, 6] as const, near: 6 }
export const SIXES = [4, 5] as const

/** One draw of a morning to practise: in the first rules one of the sixes waits on the way of the musicians, in the second one of the sixes and one of the others have no reeds. */
export function drawLesson(which: Which, valley: Valley, draw: number): Day | null {
  const net = netOf(valley)
  const rng = rngOf(which, `lesson ${draw}`)
  const homes = rng.shuffle(valley.houses.filter((h) => stretchesBetween(net, START, h) <= LESSON.near)).slice(0, LESSON.people.length)
  if (homes.length < LESSON.people.length) return null
  const waiting = homes.map((at, i): Circle => ({ at, people: LESSON.people[i] ?? 1, until: STAY, reeds: true }))
  const day = { jars: LESSON.jars, change: 'none', after: 0, behind: null } as const
  if (which.family !== MUSICIANS) {
    const chewed = [rng.pick(SIXES), rng.int(0, SIXES[0] - 1)]
    return { ...day, circles: waiting.map((c, i) => ({ ...c, reeds: !chewed.includes(i) })), way: [] }
  }
  const parade = drawParade(valley, waiting, 2, LESSON.jars, rng)
  const [a, b] = SIXES.map((i) => (parade?.circles[i]?.until ?? STAY) < STAY)
  return parade && a !== b ? { ...day, ...parade } : null
}
