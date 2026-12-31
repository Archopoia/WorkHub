/**
 * What two camps want with the things that stand between them, in whole steps.
 *
 * Each camp spreads its stakes over the things: the higher the stake, the more it matters to the camp that
 * this one comes to stand where it wants it. That is an end of the ruts, or wherever another thing stands.
 * Everything halfway is what both could have without a word, so it counts as nothing gained.
 */

/** Potters on the left, weavers on the right. */
export type Camp = 0 | 1
/** From the carpet upstream: trough, pen, raft, sweep. The practice has two, 0 the tub and 1 the swing. */
export type Thing = 0 | 1 | 2 | 3
/** Hollows worn into the ruts, from left to right. */
export type Halt = 0 | 1 | 2 | 3 | 4
/** Where a camp wants a thing: in a hollow, or beside another thing, wherever that stands. */
export type Wish = Halt | { by: Thing }
/** wishes[camp][thing] */
export type Wishes = readonly (readonly Wish[])[]

export const CAMPS: readonly Camp[] = [0, 1]
export const THINGS: readonly Thing[] = [0, 1, 2, 3]
export const HALTS: readonly Halt[] = [0, 1, 2, 3, 4]
/** Hollows from an end of the ruts to their middle. */
const HALF = 2

export interface Wants {
  /** stake[camp][thing] */
  stake: readonly (readonly number[])[]
  wish: Wishes
}

/** What the best arrangement is, and the gain from which on an elder can live with one. */
export interface Agreement {
  best: Halt[]
  enough: number[]
}

const stakes = ({ stake }: Pick<Wants, 'stake'>, camp: Camp): readonly number[] => stake[camp] as readonly number[]
const wishOf = (wish: Wishes, camp: Camp, thing: Thing): Wish => (wish[camp] as readonly Wish[])[thing] as Wish

/** The things of a ford, or of the practice. */
export function thingsOf(w: Pick<Wants, 'stake'>): readonly Thing[] {
  return THINGS.slice(0, stakes(w, 0).length)
}

/** Where a camp wants a thing, as the others stand. */
export function aim(wish: Wishes, camp: Camp, thing: Thing, halts: readonly Halt[]): Halt {
  const w = wishOf(wish, camp, thing)
  return typeof w === 'number' ? w : (halts[w.by] as Halt)
}

/** Hollows between a thing and where a camp wants it. */
export function off(wish: Wishes, camp: Camp, thing: Thing, halts: readonly Halt[]): number {
  return Math.abs((halts[thing] as Halt) - aim(wish, camp, thing, halts))
}

/** A thing that a camp wants beside another. One of its people walks from the first to the second all day. */
export interface Walk {
  camp: Camp
  from: Thing
  to: Thing
}

export function walks(wish: Wishes): Walk[] {
  return CAMPS.flatMap((camp) => (wish[camp] as readonly Wish[]).flatMap((w, t) => (typeof w === 'object' ? [{ camp, from: t as Thing, to: w.by }] : [])))
}

/** The thing that matters most to a camp. */
export function dearest(w: Pick<Wants, 'stake'>, camp: Camp): Thing {
  const stake = stakes(w, camp)
  return stake.indexOf(Math.max(...stake)) as Thing
}

/** Whether both camps want a thing beside the same neighbour. Then there is nothing to share out: both can have all of it. */
export function common(wish: Wishes, thing: Thing): boolean {
  const [a, b] = [wishOf(wish, 0, thing), wishOf(wish, 1, thing)]
  return typeof a === 'object' && typeof b === 'object' && a.by === b.by
}

/** What one point of stake brings a camp: 2 where it wants the thing, nothing halfway, -2 at the far end. */
export function point(wish: Wishes, camp: Camp, thing: Thing, halts: readonly Halt[]): number {
  return (common(wish, thing) ? 0 : HALF) - off(wish, camp, thing, halts)
}

/** What an arrangement brings a camp beyond halving everything, never below nothing. */
export function gain(w: Wants, camp: Camp, halts: readonly Halt[]): number {
  return Math.max(0, stakes(w, camp).reduce((sum, stake, t) => sum + stake * point(w.wish, camp, t as Thing, halts), 0))
}

const product = (w: Wants, halts: readonly Halt[]): number => gain(w, 0, halts) * gain(w, 1, halts)

/** The thing that costs a camp most as things stand; the dearer one if two cost the same. */
export function hurts(w: Wants, camp: Camp, halts: readonly Halt[]): Thing {
  const stake = stakes(w, camp)
  const cost = (t: Thing): number => (stake[t] as number) * off(w.wish, camp, t, halts)
  return thingsOf(w).reduce((most, t) => (cost(t) > cost(most) || (cost(t) === cost(most) && (stake[t] as number) > (stake[most] as number)) ? t : most))
}

/** Every way in which so many things can stand; the first of them changes slowest. */
export function arrangements(things: number): Halt[][] {
  let all: Halt[][] = [[]]
  for (let t = 0; t < things; t++) all = all.flatMap((x) => HALTS.map((halt) => [...x, halt]))
  return all
}

export const alike = (a: readonly number[], b: readonly number[]): boolean => a.every((v, i) => v === b[i])

/** Goes through all arrangements for the one whose two gains multiply to the most. An elder can live with half of what it would bring them. */
export function settle(w: Wants): Agreement {
  const best = arrangements(thingsOf(w).length).reduce((a, b) => (product(w, b) > product(w, a) ? b : a))
  return { best, enough: CAMPS.map((camp) => Math.ceil(gain(w, camp, best) / 2)) }
}

/** Who could live with an arrangement, by camp. */
export function willing(w: Wants & Pick<Agreement, 'enough'>, halts: readonly Halt[]): boolean[] {
  return CAMPS.map((camp) => gain(w, camp, halts) >= (w.enough[camp] as number))
}

/** How much of what both could have together an arrangement gives them: 0 where a camp gains nothing, 1 for the best one. */
export function quality(w: Wants & Pick<Agreement, 'best'>, halts: readonly Halt[]): number {
  return Math.sqrt(product(w, halts) / product(w, w.best))
}
