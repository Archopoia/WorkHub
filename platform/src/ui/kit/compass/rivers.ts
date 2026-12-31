import type { Rng } from '@/core/rng'
import { bend, round, straight, wobble, type Point, type Shape } from '../landscape/ink'

/** The place of a name in the drawing, whether water reaches it, and what branches off behind it. */
export interface Arm {
  x: number
  y: number
  wet: boolean
  arms: readonly Arm[]
}

const TURN = 14
/** Room between the end of an arm and the name it leads to. */
const SHORE = 13
/** How far left of its name an arm sends on what hangs below it. */
const FORK = 23

/**
 * One direction as a river: a spring, a stream going down, an arm to every skill, smaller arms to
 * the places. Water only runs where somebody has been. The other arms are dry beds, drawn just as
 * clearly, because they are as real as the others.
 */
export function drawRivers(spring: Point, arms: readonly Arm[], rng: Rng): Shape[] {
  const beds: Bed[] = []
  spread(spring, arms, 9, rng, beds)
  const dry = beds.filter((bed) => !bed.wet)
  const wet = beds.filter((bed) => bed.wet)
  const flows = wet.length > 0
  // Two ripples, or two strokes of shade in an empty basin.
  const marks = flows ? ([[-5, -1.5, 2, -1.5], [-2, 3, 4, 3]] as const) : ([[-6, 2, 0, -5], [-2, 6, 6, -3]] as const)
  return [
    ...dry.map((bed) => ({ d: bed.bank, line: 'var(--ink-far)', width: bed.wide + 2.4 })),
    ...dry.map((bed) => ({ d: bed.d, line: 'var(--paint-bone)', width: bed.wide })),
    ...dry.map((bed) => ({ d: pebbles(bed, rng), line: 'var(--ink-far)', width: 1.6 })),
    ...wet.map((bed) => ({ d: bed.bank, line: 'var(--ink)', width: bed.wide + 3.2 })),
    ...wet.map((bed) => ({ d: bed.d, line: 'var(--paint-turquoise)', width: bed.wide })),
    ...wet.map((bed) => ({ d: ripples(bed, rng), line: 'var(--paper)', width: 1.2 })),
    { d: ring(spring, 14.5, rng), fill: 'var(--paint-cream)', line: 'var(--ink)', width: 1.8 },
    { d: ring(spring, 9.5, rng), fill: flows ? 'var(--paint-turquoise)' : 'var(--paint-bone)', line: 'var(--ink)', width: 1.4 },
    { d: marks.map(([a, b, c, d]) => straight([[spring[0] + a, spring[1] + b], [spring[0] + c, spring[1] + d]])).join(''), line: flows ? 'var(--paper)' : 'var(--ink-far)', width: 1.3 },
  ]
}

interface Bed {
  points: readonly Point[]
  d: string
  /** The same way with a slightly different hand, so that the banks are never quite even. */
  bank: string
  wide: number
  wet: boolean
}

function spread(from: Point, arms: readonly Arm[], wide: number, rng: Rng, beds: Bed[]): void {
  const sway = wobble(rng, 90)
  const shake = wobble(rng, 23)
  const down = (y: number): Point => [from[0] + sway(y) * 1.6 * Math.min(1, (y - from[1]) / 30), y]
  for (const arm of arms) {
    const start = arm.y - TURN
    const steps = Math.max(1, Math.round((start - from[1]) / 8))
    const stream = Array.from({ length: steps + 1 }, (_, i) => down(from[1] + ((start - from[1]) * i) / steps))
    const corner = down(arm.y)
    const end: Point = [arm.x - SHORE, arm.y]
    const points = [...stream, ...bend([down(start), corner, [corner[0] + TURN, arm.y]], 5).slice(1), end]
    beds.push({ points, d: round(points), bank: round(points.map(([x, y]) => [x + shake(y) * 0.35, y + shake(x * 3) * 0.35])), wide, wet: arm.wet })
    if (arm.arms.length > 0) spread([arm.x - FORK, arm.y], arm.arms, wide - 3, rng, beds)
  }
}

/** Short light lines along the stream. */
function ripples(bed: Bed, rng: Rng): string {
  return bits(bed, rng, 13, (from, to) => straight([from, to]))
}

/** Stones in a dry bed. */
function pebbles(bed: Bed, rng: Rng): string {
  return bits(bed, rng, 9, ([x, y]) => straight([[x, y], [x + 0.1, y]]))
}

function bits({ points, wide }: Bed, rng: Rng, gap: number, one: (from: Point, to: Point) => string): string {
  let d = ''
  let wait = rng.range(gap, 2 * gap)
  for (const [i, p] of points.entries()) {
    const next = points[i + 1]
    if (!next) break
    wait -= Math.hypot(next[0] - p[0], next[1] - p[1])
    if (wait > 0) continue
    wait = rng.range(gap, 2 * gap)
    const aside = rng.range(-0.25, 0.25) * wide
    d += one([p[0] + aside, p[1] + aside * 0.4], [next[0] + aside, next[1] + aside * 0.4])
  }
  return d
}

function ring([x, y]: Point, radius: number, rng: Rng): string {
  const uneven = wobble(rng, 7)
  return round(Array.from({ length: 14 }, (_, i) => [x + Math.sin((i / 14) * Math.PI * 2) * (radius + uneven(i) * 0.5), y + Math.cos((i / 14) * Math.PI * 2) * (radius + uneven(i + 3) * 0.5)] as const), true)
}
