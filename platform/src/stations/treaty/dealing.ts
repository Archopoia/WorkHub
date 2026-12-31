import { createRng, type Rng } from '@/core/rng'
import type { Band, Deal } from '../contract'
import { arrangements, CAMPS, dearest, hurts, quality, settle, THINGS, walks, willing, type Agreement, type Halt, type Thing, type Wants, type Wish } from './elders'
import { orders } from './listening'
import { TABLES, type Kind } from './tables'

/** One quarrel: what the two camps want, and how things stand when their elders come down. */
export interface Ford extends Wants, Agreement {
  kind: Kind
  /** The thing each elder has a hand on when the pulling stops. */
  hold: Thing[]
  start: Halt[]
}

export interface Form {
  /** One thing hangs on another: a camp wants it beside its neighbour, wherever that comes to stand. */
  linked: boolean
  /** Settled for two children by the road, with two things; not counted. */
  lesson: Ford
  fords: Ford[]
}

/** Which quarrels a visit holds for each set of rules: everything at one's own end, or one thing beside another. */
export const PROGRAMME: ReadonlyArray<Record<Band, readonly Kind[]>> = [
  { 1: ['swap', 'swap', 'rivals'], 2: ['swap', 'rivals', 'narrow'], 3: ['rivals', 'narrow', 'narrow'] },
  { 1: ['one', 'one', 'both'], 2: ['one', 'both', 'clash'], 3: ['both', 'clash', 'clash'] },
]

/** Quarrels that free play never shows, and what stands there instead. */
export const KEPT: Partial<Record<Kind, Kind>> = { narrow: 'rivals', clash: 'both' }

/** The quarrels of one visit, in order. */
export function programme({ band, family, free }: Pick<Deal, 'band' | 'family' | 'free'>): Kind[] {
  const list = (PROGRAMME[family % PROGRAMME.length] as Record<Band, readonly Kind[]>)[band]
  return list.map((kind) => (free ? (KEPT[kind] ?? kind) : kind))
}

/** Rungs of difficulty, by kind. */
export const RUNG: Record<Kind, number> = { swap: 1, rivals: 2, narrow: 3, one: 4, both: 5, clash: 6 }

/** Which rows of a table want their first part beside the second. */
const BESIDE: Record<Kind, readonly [boolean, boolean]> = {
  swap: [false, false],
  rivals: [false, false],
  narrow: [false, false],
  one: [true, false],
  both: [true, true],
  clash: [true, true],
}

/** The end of the ruts at which either camp lives. */
export const HOME: readonly [Halt, Halt] = [0, 4]
const MIDDLE: Halt = 2

/** Ways to hand the four parts of a table to the things: `order[part]` is the thing. Whatever is wanted beside another stands next to it in the bed. */
const ANY = orders(THINGS)
const SIDE_BY_SIDE = ANY.filter(([p, q]) => Math.abs((p as Thing) - (q as Thing)) === 1)

export function drawFord(rng: Rng, kind: Kind): Ford {
  const table = rng.pick(TABLES[kind])
  const order = rng.pick(BESIDE[kind].some(Boolean) ? SIDE_BY_SIDE : ANY)
  const thing = (part: Thing): Thing => order[part] as Thing
  // Half the time the camps change places, and with them everything they want.
  const rows: readonly (0 | 1)[] = rng.chance(0.5) ? [1, 0] : [0, 1]
  const holds = rng.pick(table.holds)
  const stake = rows.map((row) => THINGS.map((t) => table.stake[row][order.indexOf(t)] as number))
  const wish = CAMPS.map((camp) => THINGS.map((t): Wish => (BESIDE[kind][rows[camp] as 0 | 1] && t === thing(0) ? { by: thing(1) } : HOME[camp])))
  const wants = { stake, wish }
  const quarrel = { kind, ...wants, ...settle(wants), hold: rows.map((row) => thing(holds[row])) }
  return { ...quarrel, start: rng.pick(arrangements(THINGS.length).filter((halts) => fairStart(quarrel, halts))) }
}

/**
 * Whether a ford may be found like this: nobody could live with it as it stands, next to nothing is settled
 * by itself, the first pull does not tell what matters most to both, and a walker has somewhere to walk.
 */
export function fairStart(ford: Omit<Ford, 'start' | 'hold'>, halts: readonly Halt[]): boolean {
  if (halts.filter((halt) => halt === MIDDLE).length > 1 || halts.filter((halt, t) => halt === ford.best[t]).length > 1) return false
  if (walks(ford.wish).some(({ from, to }) => halts[from] === halts[to])) return false
  if (quality(ford, halts) > 0 || willing(ford, halts).some(Boolean)) return false
  return CAMPS.some((camp) => hurts(ford, camp, halts) !== dearest(ford, camp))
}

/** Cork and Comb by the road, with a tub and a swing. Each has a hand on what the other cares about more, or both on what matters less. */
function drawLesson(linked: boolean): Ford {
  const wants: Wants = linked
    ? { stake: [[5, 1], [5, 1]], wish: [[0, 0], [{ by: 1 }, 4]] }
    : { stake: [[5, 1], [1, 5]], wish: [[0, 0], [4, 4]] }
  return { kind: linked ? 'one' : 'swap', ...wants, ...settle(wants), hold: linked ? [1, 1] : [1, 0], start: linked ? [0, 4] : [4, 0] }
}

export function deal(d: Deal): Form {
  const rng = createRng(d.seed).fork('treaty')
  const linked = d.family % PROGRAMME.length === 1
  return { linked, lesson: drawLesson(linked), fords: programme(d).map((kind, i) => drawFord(rng.fork(i), kind)) }
}
