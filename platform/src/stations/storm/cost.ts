import { BEAT, HAUL } from './camp'
import { fromPeg, metres, RING, type Here } from './layout'

/**
 * What it costs to go to one hat and not to another: everything that would still be lost if this one came
 * next, the others followed in the best order and nothing new came up. All orders are looked at.
 */

/** A hat that is up, as anybody can see it. */
export interface Open {
  hat: number
  baskets: number
  halts: number
  joints: number | null
  /** The jolt that brought it up. */
  at: number
}

/** What somebody has in front of them when they choose where to go. */
export interface Sight {
  open: readonly Open[]
  /** Where their feet are. */
  here: Here | null
  /** The hat whose loop they hold, to which there is no way. */
  hands: number | null
  /** Share of the running beat that is over already, 0 in still air. */
  gone: number
}

export interface Choice extends Sight {
  chosen: number
}

/** The longest part of a beat that can be over; the rest is the gust itself. */
export const NEARLY = 0.999

/** Metres a second at which a choice is reckoned: somebody's own pace, kept between a walk and a run. */
export const WALK = 3.4
export const RUN = 6.6

/** Where hats climb, a hair decides whether one is reached in time. So there a choice is reckoned for these paces around somebody's own. */
const AROUND = [0.8, 1, 1.25]
/** Floating point must not decide it either. */
const HAIR = 1e-9

// Tables that are filled anew for every question. A group of hats is a number with one bit for each of them.
const HELD = new Float64Array(1 << RING)
const REST = new Float64Array(RING << RING)
const WAY = new Float64Array(RING * RING)
const SETOFF = new Float64Array(RING)
const HALTS = new Float64Array(RING)
const JOINTS = new Float64Array(RING)

/** The place in the list of the first hat in a group. */
const first = (group: number): number => 31 - Math.clz32(group & -group)

const climbs = ({ open }: Sight): boolean => typeof open[0]?.joints === 'number'

/** Fills the tables with what each hat holds and needs, and with the metres between them. */
function survey({ open, here, hands }: Sight): void {
  for (let j = 0; j < open.length; j++) {
    const { hat, baskets, halts, joints } = open[j] as Open
    SETOFF[j] = hat === hands ? 0 : metres(here, hat, halts)
    HALTS[j] = halts
    JOINTS[j] = joints ?? 0
    for (let i = 0; i < open.length; i++) WAY[i * RING + j] = fromPeg((open[i] as Open).hat, hat, halts)
    for (let group = 0; group < 1 << j; group++) HELD[group | (1 << j)] = (HELD[group] as number) + baskets
  }
}

/**
 * Bowls that would still be lost, or baskets where hats climb, for each hat that is up if it came next.
 * `pace` is in metres a second. Null is still air, where ways cost nothing and every halt is a jolt.
 */
export function costs(sight: Sight, pace: number | null): number[] {
  const n = sight.open.length
  const halt = pace === null ? 1 : HAUL / BEAT
  if (!climbs(sight)) {
    if (pace === null) return bowlsInStillAir(sight)
    survey(sight)
    return bowls(n, 1 / (pace * BEAT), halt)
  }
  survey(sight)
  if (pace === null) return baskets(n, sight.gone, 0, halt)
  const sum = Array.from({ length: n }, () => 0)
  for (const f of AROUND) baskets(n, sight.gone, 1 / (f * pace * BEAT), halt).forEach((c, j) => (sum[j] = (sum[j] as number) + c / AROUND.length))
  return sum
}

/** Raised hats in still air: the others follow by baskets for each halt, most first. */
function bowlsInStillAir({ open }: Sight): number[] {
  const order = open.toSorted((a, b) => b.baskets / b.halts - a.baskets / a.halts)
  return open.map((x) => {
    let jolts = x.halts
    let loss = x.baskets * jolts
    for (const y of order) {
      if (y === x) continue
      jolts += y.halts
      loss += y.baskets * jolts
    }
    return loss
  })
}

/** Raised hats in the wind: every basket loses at every jolt until its hat sits. */
function bowls(n: number, metre: number, halt: number): number[] {
  const all = (1 << n) - 1
  const beats = (from: number, j: number): number => (WAY[from * RING + j] as number) * metre + (HALTS[j] as number) * halt
  for (let i = 0; i < n; i++) REST[i] = 0
  // The least a group still loses, for whoever stands at the peg of a hat outside it.
  for (let group = 1; group < all; group++) {
    for (let i = 0; i < n; i++) {
      if ((group >> i) & 1) continue
      let least = Infinity
      for (let left = group; left > 0; left &= left - 1) {
        const j = first(left)
        const loss = beats(i, j) * (HELD[group] as number) + (REST[(group ^ (1 << j)) * RING + j] as number)
        if (loss < least) least = loss
      }
      REST[group * RING + i] = least
    }
  }
  const cost: number[] = []
  for (let j = 0; j < n; j++) cost.push(((SETOFF[j] as number) * metre + (HALTS[j] as number) * halt) * (HELD[all] as number) + (REST[(all ^ (1 << j)) * RING + j] as number))
  return cost
}

/** Climbing hats: one that is not reached before its last joint takes all its baskets along, and the way to it was for nothing. */
function baskets(n: number, gone: number, metre: number, halt: number): number[] {
  const all = (1 << n) - 1
  const cost: number[] = []
  for (let j = 0; j < n; j++) {
    const time = gone + (SETOFF[j] as number) * metre + HAIR
    const others = all ^ (1 << j)
    const inTime = Math.floor(time) < (JOINTS[j] as number)
    cost.push((HELD[others] as number) - kept(others, j, inTime ? time + (HALTS[j] as number) * halt : time, metre, halt) + (inTime ? 0 : (HELD[1 << j] as number)))
  }
  return cost
}

/** The most baskets of a group that can still be kept by whoever stands at the peg of a hat at some time. */
function kept(group: number, from: number, time: number, metre: number, halt: number): number {
  let most = 0
  for (let left = group; left > 0 && most < (HELD[group] as number); left &= left - 1) {
    const j = first(left)
    const then = time + (WAY[from * RING + j] as number) * metre
    if (Math.floor(then) >= (JOINTS[j] as number)) continue
    const now = (HELD[1 << j] as number) + kept(group ^ (1 << j), j, then + (HALTS[j] as number) * halt, metre, halt)
    if (now > most) most = now
  }
  return most
}

/** Least difference between the best choice and an average one for a choice to count, in bowls or in baskets. */
export const STAKE = { raised: 2, climbing: 0.5 } as const
/** A choice that costs at most this share of what was at stake more than the best one is told as made. */
const NEAR = 0.1

/** What a choice was worth. */
export interface Worth {
  /** What was at stake: how much less the best choice cost than an average one. */
  stake: number
  /** How much less this one cost than an average one. Below 0 it cost more. */
  won: number
  /** What each hat would have cost, in the order in which they were seen, and the one that would have cost least. */
  costs: readonly number[]
  best: number
  /** As good as the best. */
  near: boolean
}

/** What a choice was worth at somebody's pace, or null if it hardly mattered. */
export function worth(choice: Choice, pace: number | null): Worth | null {
  const all = costs(choice, pace)
  let least = Infinity
  let best = 0
  let sum = 0
  let own = 0
  for (let j = 0; j < all.length; j++) {
    const cost = all[j] as number
    const { hat } = choice.open[j] as Open
    sum += cost
    if (hat === choice.chosen) own = cost
    if (cost >= least) continue
    least = cost
    best = hat
  }
  const mean = sum / all.length
  const stake = mean - least
  return stake < (climbs(choice) ? STAKE.climbing : STAKE.raised) ? null : { stake, won: mean - own, costs: all, best, near: own - least <= NEAR * stake }
}

/** 1 for the best choice every time, 0 for no better than drawing lots. */
export function share(list: readonly Worth[]): number {
  let stake = 0
  let won = 0
  for (const w of list) {
    stake += w.stake
    won += w.won
  }
  return stake > 0 ? Math.max(0, won / stake) : 0
}
