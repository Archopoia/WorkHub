import type { Kind } from './stones'

/**
 * Outlines of everything that has to fit here, seen from the front, in metres. The page and the landscape use the
 * same ones, so that nobody has an easier wall. Each is its own mirror image, because telling b from d is learned at
 * school; of two look-alikes one is broader and one is deeper, so that neither goes into the print of the other.
 */

export type Point = readonly [x: number, y: number]
export type Outline = readonly Point[]

/** One stone of the wall: its width, the joint between its two halves, and the height of a shoe. */
export const STONE = { width: 3, joint: 0.45, shoe: 0.4 }
/** How much of that width the feet share among them. */
const SPREAD = 2.36

/** How far from the middle of its stone foot number `i` of `n` stands. */
export function placeOf(i: number, n: number): number {
  return ((i - (n - 1) / 2) * SPREAD) / n
}

/** A foot from the ankle down: half the width of the leg, where the foot begins, and its sole from left to right. */
interface Foot {
  leg: number
  begin: number
  sole: Outline
}

/** Round toes side by side. */
function toes(count: number, half: number, top: number, tip: number): Outline {
  const wide = (2 * half) / count
  const steps = 14
  return Array.from({ length: count }, (_, j) =>
    Array.from({ length: steps + 1 }, (_, i): Point => {
      const turn = Math.PI * (1 - i / steps)
      return [-half + wide * (j + 0.5) + (wide / 2) * Math.cos(turn), top + (tip - top) * Math.abs(Math.sin(turn)) ** 0.8]
    }),
  ).flat()
}

const FEET: Record<Kind, Foot> = {
  0: { leg: 0.1, begin: 0.07, sole: toes(2, 0.215, 0.11, 0.215) },
  1: { leg: 0.1, begin: 0.09, sole: toes(4, 0.185, 0.15, 0.25) },
  2: { leg: 0.08, begin: 0.07, sole: [[-0.16, 0.3], [0.16, 0.3]] },
  3: { leg: 0.065, begin: 0.09, sole: [[-0.125, 0.26], [-0.1, 0.36], [-0.035, 0.36], [0, 0.2], [0.035, 0.36], [0.1, 0.36], [0.125, 0.26]] },
  4: { leg: 0.03, begin: 0.05, sole: [[-0.22, 0.2], [-0.11, 0.155], [0, 0.235], [0.11, 0.155], [0.22, 0.2]] },
  5: { leg: 0.025, begin: 0.07, sole: [[-0.19, 0.27], [-0.155, 0.3], [-0.03, 0.13], [-0.022, 0.385], [0.022, 0.385], [0.03, 0.13], [0.155, 0.3], [0.19, 0.27]] },
}

/** A foot as it hangs from its stone; y counts downwards. */
export function footOf(kind: Kind): Outline {
  const { leg, begin, sole } = FEET[kind]
  return [[-leg, 0], [-leg, begin], ...sole, [leg, begin], [leg, 0]]
}

/** How deep a foot reaches at `x`; 0 beside it. */
function depth(kind: Kind, x: number): number {
  const { leg, begin, sole } = FEET[kind]
  const under = sole.slice(1).map(([bx, by], i) => {
    const [ax, ay] = sole[i] ?? [bx, by]
    if (x < Math.min(ax, bx) - 1e-9 || x > Math.max(ax, bx) + 1e-9) return 0
    return Math.abs(bx - ax) < 1e-6 ? Math.max(ay, by) : ay + ((by - ay) * (x - ax)) / (bx - ax)
  })
  return Math.max(Math.abs(x) <= leg ? begin : 0, ...under)
}

/** Room that a print leaves around its foot. */
const ROOM = 0.012

/** The print a foot leaves: a hollow in the upper edge of its shoe, open in front; y counts downwards. */
export function printOf(kind: Kind): Outline {
  const steps = 60
  const half = Math.abs(FEET[kind].sole[0]?.[0] ?? 0) + ROOM
  const floor = Array.from({ length: steps + 1 }, (_, i): Point => {
    const x = -half + (2 * half * i) / steps
    return [x, Math.max(depth(kind, x - ROOM), depth(kind, x), depth(kind, x + ROOM)) + ROOM]
  })
  return [[-half, 0], ...floor, [half, 0]]
}

/** Whether a foot can be let down into the print of another. */
export function goesInto(foot: Kind, print: Kind): boolean {
  const room = ROOM * 1.25
  return Array.from({ length: 401 }, (_, i) => -0.25 + i / 800).every((x) => {
    const need = depth(foot, x)
    const there = Math.max(depth(print, x - room), depth(print, x), depth(print, x + room))
    return need <= 0 || (there > 0 && need <= there + room)
  })
}

const mirrored = (right: Outline): Outline => [...right, ...right.map(([x, y]): Point => [-x, y]).reverse()]

/** Half an oval on a flat base; a hedgehog has spikes on it. */
function back(spikes: boolean): Outline {
  const steps = spikes ? 22 : 18
  const over = Array.from({ length: steps + 1 }, (_, i): Point => {
    const turn = (Math.PI * i) / steps
    const [wide, high] = !spikes ? [0.25, 0.29] : i % 2 ? [0.278, 0.32] : [0.23, 0.26]
    return [wide * Math.cos(turn), 0.02 + high * Math.sin(turn)]
  })
  return [...over, [-0.25, 0], [0.25, 0]]
}

const SLEEPERS: Record<Kind, Outline> = {
  0: mirrored([[0, 0.31], [0.05, 0.33], [0.13, 0.47], [0.21, 0.52], [0.17, 0.33], [0.11, 0.24], [0.15, 0.16], [0.17, 0.07], [0.16, 0]]),
  1: mirrored([[0, 0.31], [0.03, 0.33], [0.035, 0.5], [0.07, 0.56], [0.105, 0.5], [0.1, 0.32], [0.1, 0.24], [0.15, 0.16], [0.17, 0.07], [0.16, 0]]),
  2: back(false),
  3: back(true),
  4: mirrored([[0, 0.46], [0.05, 0.45], [0.075, 0.4], [0.065, 0.34], [0.12, 0.26], [0.15, 0.16], [0.13, 0.05], [0.08, 0]]),
  5: mirrored([[0, 0.6], [0.03, 0.54], [0.07, 0.57], [0.075, 0.5], [0.13, 0.52], [0.075, 0.4], [0.065, 0.34], [0.12, 0.26], [0.15, 0.16], [0.13, 0.05], [0.08, 0]]),
}

/** Somebody asleep with their back to us, which is also the shape of their door; y counts upwards from the sill. */
export function sleeperOf(kind: Kind): Outline {
  return SLEEPERS[kind]
}
