import { RING, type Here } from './layout'

/**
 * The camp: ten hats, two hands, and jolts, one part after the other. What changes a camp does so in place,
 * because dealing a visit means trying out hundreds of parts; `step` makes a copy first and is what the rules use.
 */

/** What a part is made of. In a flurry three hats come up at one jolt; that is kept for applications. */
export type Kind = 'plain' | 'crossed' | 'flurry'

export interface Hat {
  /** What stands in the baskets under it, an index into the goods of the story. Dealt, so that a liking for noodles cannot look like judgement. */
  goods: number
  baskets: number
  /** Halts between its loop and its peg. A hat with none sits from the start, as most do in the practice. */
  halts: number
  /** Joints of the reed above it, null where hats do not climb. */
  joints: number | null
  /** Jolts after which it comes up. */
  at: number
}

export interface Part {
  kind: Kind
  /** A squall, with a gust every five seconds. For somebody who does not want to be hurried it begins without. */
  wind: boolean
  /** Ten, by their places on the ring. */
  hats: readonly Hat[]
}

/** Seconds from one gust to the next, and for one halt: the same for everybody, however they haul. */
export const BEAT = 5
export const HAUL = 2.85
/** Gusts after which a squall is over, whatever is still up. */
export const MOST_GUSTS = 36

export interface Camp {
  /** Whether gusts come; null until somebody has emptied the bowl. */
  wind: boolean | null
  jolts: number
  /** The hat whose loop is held. */
  hands: number | null
  /** The loop that was held last, where it lies now. */
  here: Here | null
  /** Halts to go, by hat. */
  halts: number[]
  /** Joints left above each hat, null where hats do not climb. */
  joints: (number | null)[]
  flown: boolean[]
  /** Hats that are neither safe on their pile nor gone with the wind. */
  left: number
  /** Bowls lost so far. Where hats climb, baskets. */
  lost: number
}

export interface State {
  /** The part that runs, or waits until somebody sits down. As high as there are parts once all are over. */
  at: number
  /** The camps so far, each as it was left. */
  camps: Camp[]
}

/** What hands and wind do. */
export type Action =
  /** The bowl is empty. Without `wind` the part is played in still air, whatever it was meant for. */
  | { do: 'start'; wind: boolean }
  /** `pace` is metres a second on the way to this loop, null where nobody walked. */
  | { do: 'take'; hat: number; pace: number | null }
  | { do: 'halt' }
  | { do: 'leave' }
  | { do: 'gust' }

export function pitch({ hats }: Part): Camp {
  return { wind: null, jolts: 0, hands: null, here: null, halts: hats.map((h) => h.halts), joints: hats.map((h) => h.joints), flown: hats.map(() => false), left: hats.filter((h) => h.halts > 0).length, lost: 0 }
}

export function isUp(part: Part, c: Camp, hat: number): boolean {
  const it = part.hats[hat]
  return it !== undefined && it.at <= c.jolts && c.halts[hat] !== 0 && !c.flown[hat]
}

/** The hats that want something, by their places. */
export function upOf(part: Part, c: Camp): number[] {
  const up: number[] = []
  for (let hat = 0; hat < RING; hat++) if (isUp(part, c, hat)) up.push(hat)
  return up
}

export function anyUp(part: Part, c: Camp): boolean {
  for (let hat = 0; hat < RING; hat++) if (isUp(part, c, hat)) return true
  return false
}

export function isDone(c: Camp): boolean {
  return c.left === 0 || (c.wind === true && c.jolts >= MOST_GUSTS)
}

/** Shakes everything that is up: each bare basket loses a bowl, or each hat that nobody holds climbs a joint. */
export function jolt(part: Part, c: Camp): void {
  for (let i = 0; i < RING; i++) {
    if (!isUp(part, c, i)) continue
    const joints = c.joints[i] as number | null
    if (joints !== null) {
      if (c.hands === i) continue
      c.joints[i] = joints - 1
      if (joints > 1) continue
      c.flown[i] = true
      c.left--
    }
    c.lost += (part.hats[i] as Hat).baskets
  }
  c.jolts++
}

export function take(c: Camp, hat: number): void {
  c.hands = hat
  c.here = { hat, halts: c.halts[hat] as number }
}

/** Hauls the loop in hand one halt further out. Without wind that is what shakes the others. */
export function haul(part: Part, c: Camp): void {
  if (!c.wind) jolt(part, c)
  const hat = c.hands as number
  const halts = (c.halts[hat] as number) - 1
  const joints = c.joints[hat] as number | null
  c.halts[hat] = halts
  if (joints !== null) c.joints[hat] = joints + 1
  c.here = { hat, halts }
  if (halts === 0) {
    c.hands = null
    c.left--
  }
  if (!c.wind) wake(part, c)
}

/** Nothing moves by itself in still air, so when nothing is up the next hat comes at once. */
function wake(part: Part, c: Camp): void {
  if (anyUp(part, c)) return
  const next = Math.min(...part.hats.map(({ at }) => (at > c.jolts ? at : Infinity)))
  if (next < Infinity) c.jolts = next
}

function isPossible(part: Part, c: Camp, a: Action): boolean {
  if (a.do === 'start') return c.wind === null && (part.wind || !a.wind)
  if (c.wind === null || isDone(c)) return false
  if (a.do === 'take') return isUp(part, c, a.hat) && c.hands !== a.hat
  return a.do === 'gust' ? c.wind : c.hands !== null
}

/** The same camp after a move, or the very same object if the move cannot be made. */
export function step(part: Part, before: Camp, a: Action): Camp {
  if (!isPossible(part, before, a)) return before
  const c = { ...before, halts: [...before.halts], joints: [...before.joints], flown: [...before.flown] }
  switch (a.do) {
    case 'start':
      c.wind = a.wind
      break
    case 'take':
      take(c, a.hat)
      break
    case 'halt':
      haul(part, c)
      break
    case 'leave':
      c.hands = null
      break
    case 'gust':
      jolt(part, c)
  }
  return c
}

export function arrive(parts: readonly Part[]): State {
  return { at: 0, camps: parts.slice(0, 1).map(pitch) }
}

/** Plays a list of parts. The practice goes by the same rules, only nobody keeps its record. */
export function actOn(parts: readonly Part[], s: State, a: Action): State {
  const [part, camp] = [parts[s.at], s.camps[s.at]]
  if (!part || !camp) return s
  const now = step(part, camp, a)
  if (now === camp) return s
  const camps = s.camps.with(s.at, now)
  // Every part begins with ten hats on their piles, so that luck does not travel.
  return isDone(now) ? { at: s.at + 1, camps: [...camps, ...parts.slice(s.at + 1, s.at + 2).map(pitch)] } : { ...s, camps }
}
