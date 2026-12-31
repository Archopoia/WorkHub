import { createRng, type Rng } from '@/core/rng'
import type { Band, Deal } from '../contract'
import { air, FRONT, NEIGHBOURS, onward, PAIRS, RIM, shortest, SPOTS, START, survey, towards, trianglesAt, turn, type Chart, type Exit, type Slit } from './rock'

/**
 * How a rock is dealt: which halls it has, which slits run between them, and where the kite sits down one
 * time after the other. Drawn by lot, and drawn again until it takes a sense of place to follow the kite.
 */

/**
 * What a leg asks for. `near`: two slits, and it is enough to keep towards the kite. `bend`: keeping towards
 * it leads astray at one hall at least. `away`: one has to begin by running away from it.
 */
export type Kind = 'near' | 'bend' | 'away'
/** In the order of the levels at which they are read. */
export const KINDS: readonly Kind[] = ['near', 'bend', 'away']

/** One flight of the kite and the run after it. It starts where the last one ended, the first in the middle of the rock. */
export interface Leg {
  to: number
  kind: Kind
}

export interface Form {
  /** 0: all halls on the ground, 1: some of them one storey up. */
  family: 0 | 1
  /** In the order in which they were added, the three of the practice first. */
  halls: number[]
  high: number[]
  slits: Slit[]
  /** Where the kite sits before anything is noted: behind the front slit, one straight slit on, and round the first bend. */
  practice: [number, number, number]
  legs: Leg[]
}

export const HALLS: Record<Band, number> = { 1: 10, 2: 12, 3: 15 }
/** Slits beyond those it takes to join all halls. A rock of two storeys has one more, because ledges take ways back. */
const LOOPS: Record<Band, number> = { 1: 2, 2: 3, 3: 4 }
export const LEGS: Record<Band, readonly Kind[]> = {
  1: ['near', 'near', 'near', 'bend', 'bend'],
  2: ['near', 'near', 'bend', 'bend', 'away', 'away'],
  3: ['near', 'bend', 'bend', 'bend', 'away', 'away', 'away'],
}
/** Halls the shortest ways of all legs touch together, at least. */
export const TOUCHED: Record<Band, number> = { 1: 6, 2: 8, 3: 10 }
/** Legs that would be shorter if one could climb a ledge, at least. */
export const BARRED: Record<Band, number> = { 1: 2, 2: 3, 3: 4 }
/** Mouths a hall has room for beside its steps. */
export const MOUTHS = 5
/** The kite never sits farther off than two halls in a straight line, so that the view from above holds the whole way. */
export const FARTHEST = 44
/** Chains of legs tried on one rock before another is dealt. */
const CHAINS = 60

type Rock = Omit<Form, 'legs'>

/** A rock and the legs of the chase. `sound` says of a finished form whether running by habit gets nobody far in it. */
export function draw({ seed, band, family }: Deal, sound: (form: Form) => boolean): Form {
  const rng = createRng(seed).fork('canyon')
  for (let go = 0; go < 20_000; go++) {
    const rock = carve(rng, family % 2 === 0 ? 0 : 1, band)
    const form = rock && fly(rng, rock, band, sound)
    if (form) return form
  }
  throw new Error('canyon: no rock found')
}

/** Halls and slits by lot. Null if they do not fit. */
function carve(rng: Rng, family: 0 | 1, band: Band): Rock | null {
  const second = rng.pick([13, 14])
  const halls = [FRONT, second]
  const high = family === 1 ? [second] : []
  const slits: Slit[] = []
  const used = new Set(trianglesAt(FRONT, second))
  const add = (a: number, b: number, bend: number | null): void => {
    const [up, down] = high.includes(b) ? [b, a] : [a, b]
    slits.push({ ends: [up, down], way: high.includes(a) === high.includes(b) ? 'level' : 'stair', bend })
  }
  const full = (hall: number): boolean => slits.filter(({ ends }) => ends.includes(hall)).length === MOUTHS
  const joins = (a: number, b: number): boolean => {
    const free = trianglesAt(a, b).filter((t) => !used.has(t))
    if (free.length === 0 || full(a) || full(b)) return false
    const bend = rng.pick(free)
    used.add(bend)
    add(a, b, bend)
    return true
  }

  add(FRONT, second, null)
  joins(second, START)
  halls.push(START)
  for (let go = 0; halls.length < HALLS[band]; go++) {
    if (go === 200) return null
    const from = halls.length === 3 ? second : rng.pick(rng.chance(0.55) ? halls.slice(1).slice(-3) : halls.slice(1))
    const room = (NEIGHBOURS[from] as number[]).filter((h) => !halls.includes(h))
    if (room.length === 0) continue
    const to = rng.pick(room)
    const up = family === 1 && rng.chance(0.5)
    if (up) high.push(to)
    if (joins(from, to)) halls.push(to)
    else if (up) high.pop()
  }
  const wanted = HALLS[band] - 1 + LOOPS[band] + family
  for (const [a, b] of rng.shuffle(PAIRS)) {
    if (slits.length === wanted) break
    if (a !== FRONT && b !== FRONT && halls.includes(a) && halls.includes(b) && !slits.some(({ ends }) => ends.includes(a) && ends.includes(b))) joins(a, b)
  }
  if (slits.length < wanted) return null
  const cut = family === 0 ? slits : breakOff(rng, slits)
  return cut && { family, halls, high, slits: cut, practice: [FRONT, second, START] }
}

/**
 * Stairs break off to ledges, one after the other in any order, until half of all steps are ledges or no
 * other can go without cutting somebody off. The two of the practice stay what they are: up a stair, down a ledge.
 */
function breakOff(rng: Rng, slits: readonly Slit[]): Slit[] | null {
  const steps = slits.flatMap(({ way }, k) => (way === 'stair' ? [k] : []))
  const ledges = new Set<number>()
  /** Whether one gets from below a step back up by other ways. Then everything hangs together without it. */
  const spare = (step: number): boolean => {
    const [above, below] = (slits[step] as Slit).ends
    const seen = new Set([below])
    for (const at of seen) {
      if (at === above) return true
      for (const [k, { ends }] of slits.entries()) {
        if (ends[0] === at) seen.add(ends[1])
        else if (ends[1] === at && k !== step && !ledges.has(k)) seen.add(ends[0])
      }
    }
    return false
  }
  if (!spare(1)) return null
  ledges.add(1)
  for (const k of rng.shuffle(steps.slice(2))) if (ledges.size < Math.floor(steps.length / 2) && spare(k)) ledges.add(k)
  return slits.map((s, k) => (ledges.has(k) ? { ...s, way: 'ledge' } : s))
}

/** Out of the ways on, the one whose mouth points most nearly at the kite. Of two that do so equally, the one that leaves more to go. */
export function nearest(ways: readonly Exit[], at: number, goal: number, least: readonly number[]): Exit {
  const off = ({ mouth }: Exit): number => Math.abs(turn(towards(at, goal), mouth))
  return ways.reduce((a, b) => (off(b) < off(a) || (off(b) === off(a) && (least[b.to] as number) > (least[a.to] as number)) ? b : a))
}

/** A flight from one hall to another, looked at before it is taken into a form. */
interface Flight extends Leg {
  from: number
  way: readonly Exit[]
}

function judge(chart: Chart, from: number, to: number): Flight | null {
  if (air(from, to) > FARTHEST) return null
  const least = chart.least(to)
  const fewest = least[from] as number
  if (fewest < 2 || fewest > 5) return null
  const way = shortest(chart, from, to)
  const exitsAt = (at: number): readonly Exit[] => chart.exits[at] as readonly Exit[]
  const astray = (): boolean =>
    way.some((_, i) => {
      const at = way[i - 1]?.to ?? from
      return (least[nearest(onward(exitsAt(at), way[i - 1]?.slit ?? null), at, to, least).to] as number) >= (least[at] as number)
    })
  if (fewest === 2) return astray() ? null : { from, to, kind: 'near', way }
  const away = exitsAt(from).every((e) => (least[e.to] as number) >= fewest || air(e.to, to) > air(from, to) || Math.abs(turn(towards(from, to), e.mouth)) > 90)
  if (away) return { from, to, kind: 'away', way }
  return fewest < 5 && astray() ? { from, to, kind: 'bend', way } : null
}

/** Where the kite sits down one time after the other. Null if this rock has no such chain. */
function fly(rng: Rng, rock: Rock, band: Band, sound: (form: Form) => boolean): Form | null {
  const goals = rock.halls.slice(3)
  const chart = survey(rock.slits)
  const judged = new Map<number, Flight | null>()
  const flight = (from: number, to: number): Flight | null => {
    const key = from * SPOTS.length + to
    const known = judged.get(key)
    if (known !== undefined) return known
    const fresh = judge(chart, from, to)
    judged.set(key, fresh)
    return fresh
  }
  const wanted = LEGS[band]
  let chains = 0
  /** The rest of the chain; null when there is none, or when enough have been tried. */
  const on = (flights: readonly Flight[], bag: readonly Kind[]): Form | null => {
    if (bag.length === 0) {
      chains++
      const form = { ...rock, legs: flights.map(({ to, kind }) => ({ to, kind })) }
      return varied(rock, flights, band) && sound(form) ? form : null
    }
    const from = flights.at(-1)?.to ?? START
    for (const to of rng.shuffle(goals)) {
      if (flights.some((f) => f.to === to) || (bag.length === 1 && !RIM.includes(to))) continue
      const next = flight(from, to)
      if (!next || !bag.includes(next.kind) || (flights.length === 0 && next.kind !== 'near')) continue
      const found = on([...flights, next], bag.toSpliced(bag.indexOf(next.kind), 1))
      if (found || chains >= CHAINS) return found
    }
    return null
  }
  return on([], wanted)
}

/** Whether the shortest ways lead through enough of the rock, and in two storeys whether ledges bar the way and both kinds of steps are used. */
function varied({ family, slits }: Rock, flights: readonly Flight[], band: Band): boolean {
  const ways = flights.flatMap((f) => f.way)
  if (new Set([START, ...ways.map(({ to }) => to)]).size < TOUCHED[band]) return false
  if (family === 0) return true
  const uses = (way: Slit['way']): boolean => ways.some(({ slit }) => slits[slit]?.way === way)
  const climbed = survey(slits.map((s) => (s.way === 'ledge' ? { ...s, way: 'stair' } : s)))
  return uses('stair') && uses('ledge') && flights.filter(({ from, to, way }) => (climbed.least(to)[from] as number) < way.length).length >= BARRED[band]
}
