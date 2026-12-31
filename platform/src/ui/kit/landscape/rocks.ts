import type { Rng } from '@/core/rng'
import type { Light } from './hours'
import { mix } from './hours'
import { along, type Point, type Sheet } from './ink'

export const ROCK_KINDS = ['mesa', 'spire', 'mushroom', 'steps', 'arch'] as const
export type RockKind = (typeof ROCK_KINDS)[number]

export interface Rock {
  kind: RockKind
  x: number
  /** The line where it stands on the plain. */
  base: number
  width: number
  height: number
  /** 0 at the horizon, 1 next to us. */
  near: number
}

/** How wide a rock is at a height between 0 (foot) and 1 (top), as a share of its whole width. */
const OUTLINE: Readonly<Record<RockKind, (h: number) => number>> = {
  mesa: (h) => (h > 0.9 ? 0.86 : 0.8 + 0.2 * (1 - h) ** 2.4),
  spire: (h) => (h > 0.84 ? 0.62 : h > 0.76 ? 0.4 : 0.44 + 0.56 * (1 - h / 0.76) ** 2),
  mushroom: (h) => (h > 0.93 ? 0.72 : h > 0.86 ? 0.94 : h > 0.7 ? 1 : h > 0.5 ? 0.34 + ((h - 0.5) / 0.2) ** 1.6 * 0.5 : h > 0.2 ? 0.34 : 0.34 + 0.34 * (1 - h / 0.2)),
  steps: (h) => (h > 0.78 ? 0.42 : h > 0.5 ? 0.64 : h > 0.24 ? 0.85 : 1),
  arch: (h) => (h > 0.92 ? 0.66 : 0.84 + 0.16 * (1 - h) ** 1.6),
}

interface Slab {
  top: number
  bottom: number
  left: readonly [top: number, bottom: number]
  right: readonly [top: number, bottom: number]
  /** Where the light ends. */
  edge: number
}

/** Draws a rock as a pile of broken slabs, lit from the left, hatched where the light does not reach. */
export function drawRock(sheet: Sheet, light: Light, rock: Rock, rng: Rng): void {
  const { width, near } = rock
  const far = near < 0.12
  const lit = far ? light.farRock : light.rock
  const shade = far ? light.farRockShade : light.rockShade
  const ink = far ? light.farInk : sheet.ink
  const slabs = pile(rock, far ? 0.22 : 0.095, rng)
  const hole = rock.kind === 'arch' ? opening(rock, rng) : null

  const gap = far ? 5 : 3.5
  const left = slabs.flatMap((s): Point[] => [[s.left[1], s.bottom], [s.left[0], s.top]])
  const right = [...slabs].reverse().flatMap((s): Point[] => [[s.right[0], s.top], [s.right[1], s.bottom]])
  const contour = along([...left, ...right], gap)
  sheet.area(contour, lit, hole?.edge)
  for (const s of slabs) {
    const from = Math.max(s.edge, hole?.at(s.top)?.[1] ?? 0)
    const to = Math.max(s.edge, hole?.at(s.bottom)?.[1] ?? 0)
    sheet.block([[to, s.bottom + 0.4], [from + rng.range(-0.02, 0.02) * width, s.top], [s.right[0], s.top], [s.right[1], s.bottom + 0.4]], shade)
  }

  // The thickness of an arch, seen through its opening.
  if (hole) sheet.area(hole.depth, shade)

  // Where a slab sticks out over the one below, it throws a narrow shadow on it.
  const ledges: Point[][] = []
  if (!far) {
    for (const [i, slab] of slabs.entries()) {
      const below = slabs[i - 1]
      if (!below) continue
      const deep = Math.min(4.5, (below.bottom - below.top) * 0.35)
      const reach = Math.min(below.edge, hole?.at(below.top + deep)?.[0] ?? Infinity)
      if (below.left[0] > slab.left[1] + 1) sheet.area(along([[below.left[0], below.top], [reach, below.top], [reach, below.top + deep * 0.6], [below.left[0], below.top + deep]], gap), shade)
      if (Math.abs(below.left[0] - slab.left[1]) > 3) ledges.push([[slab.left[1], slab.bottom], [below.left[0], below.top]])
    }
  }

  const open = (y: number): readonly [number, number] | null => hole?.at(y) ?? null
  const cracks: Point[][] = []
  const joints: Point[][] = []
  const hatch: Point[][] = []
  for (const [i, slab] of slabs.entries()) {
    const from = Math.min(slab.left[1], slab.right[1])
    const wide = slab.right[1] - slab.left[1]
    const deep = slab.bottom - slab.top
    if (i > 0) {
      // A seam runs all the way round, now and then with a gap where the stones hold together.
      let start = from + 0.5
      while (start < slab.right[1] - 2) {
        const stop = Math.min(slab.right[1] - 0.5, start + wide * rng.range(0.25, 1))
        for (const [a, b] of without(start, stop, open(slab.bottom)))
          cracks.push(Array.from({ length: 5 }, (_, k): Point => [a + ((b - a) * k) / 4, slab.bottom + rng.range(-0.5, 0.5)]))
        start = stop + wide * rng.range(0.03, 0.1)
      }
    }
    if (!far) {
      for (let k = rng.int(0, width > 90 ? 4 : 2); k > 0; k--) {
        const jx = rng.range(from + wide * 0.06, slab.right[1] - wide * 0.05)
        const gapHere = open(slab.top + deep / 2)
        if (gapHere && jx > gapHere[0] - 4 && jx < gapHere[1] + 4) continue
        joints.push([[jx, slab.top + deep * rng.range(0, 0.3)], [jx + rng.range(-1.2, 1.2), slab.top + deep * 0.55], [jx + rng.range(-1, 1), slab.top + deep * rng.range(0.7, 1)]])
      }
    }
    const step = far ? 5.2 : 3
    for (let hx = slab.edge + step * 0.5; hx < slab.right[1] + deep * 0.4; hx += step * rng.range(0.75, 1.25)) {
      const a: Point = [Math.min(slab.right[0] - 0.8, hx), slab.top + deep * rng.range(0.04, 0.2)]
      const b: Point = [Math.max(slab.edge, hx - deep * 0.5), slab.bottom - deep * rng.range(0.04, 0.35)]
      const gapHere = open((a[1] + b[1]) / 2)
      if (a[0] - b[0] > 0.4 && !(gapHere && a[0] > gapHere[0] && b[0] < gapHere[1])) hatch.push([a, b])
    }
  }
  sheet.lines(hatch, far ? 0.5 : 0.7, ink)
  sheet.lines(joints, 0.65, mix(ink, lit, 0.15))
  sheet.lines([...cracks, ...ledges], far ? 0.6 : 1, ink)
  if (hole) sheet.pen(hole.edge, 1.2 + near, rng, ink)
  sheet.pen(contour, far ? 1 : 1.3 + near * 1.7, rng, ink)
}

function pile({ kind, x, base, width, height }: Rock, thick: number, rng: Rng): Slab[] {
  const slabs: Slab[] = []
  const lean = rng.range(-0.06, 0.06) * width
  let h = 0
  while (h < 1) {
    // Thin and thick layers take turns by chance; a very thin last one would look like a lid.
    let up = h + thick * (rng.chance(0.3) ? rng.range(0.4, 0.6) : rng.range(0.8, 1.7))
    if (up > 0.94) up = 1
    const middle = (h + up) / 2
    const half = (width / 2) * OUTLINE[kind](middle)
    const side = (sign: 1 | -1): readonly [number, number] => {
      const out = x + lean * middle + sign * half * rng.range(0.92, 1.06)
      return [out - sign * half * rng.range(0, 0.07), out]
    }
    const left = side(-1)
    const right = side(1)
    slabs.push({ top: base - up * height, bottom: base - h * height, left, right, edge: left[1] + (right[1] - left[1]) * rng.range(0.56, 0.7) })
    h = up
  }
  return slabs
}

interface Opening {
  edge: Point[]
  /** The dark inner side, seen because the rock is thick. */
  depth: Point[]
  /** From where to where the opening reaches at a height of the picture. */
  at(y: number): readonly [number, number] | null
}

function opening({ x, base, width, height }: Rock, rng: Rng): Opening {
  const cx = x + width * 0.04
  const half = width * 0.27
  const high = height * 0.7
  const rough = Array.from({ length: 13 }, () => rng.range(0.94, 1.06))
  const arc = (shift: number): Point[] =>
    rough.map((r, i): Point => {
      const turn = Math.PI * (1 - i / 12)
      return [cx + shift + Math.sign(Math.cos(turn)) * Math.abs(Math.cos(turn)) ** 0.75 * half * r, base + 1 - Math.sin(turn) ** 0.7 * high * r]
    })
  const edge = arc(0)
  const inner = edge.map(([px, py], i): Point => [px + width * 0.055 * Math.max(0, 1 - i / 9), py + height * 0.075 * Math.sin((Math.PI * Math.min(i, 9)) / 9)])
  return {
    edge: along(edge, 6),
    depth: along([...edge.slice(0, 10), ...inner.slice(0, 10).reverse()], 6),
    at(y) {
      const up = (base + 1 - y) / high
      if (up >= 1 || up < 0) return null
      const reach = half * Math.cos(Math.asin(up ** (1 / 0.7))) ** 0.75
      return [cx - reach, cx + reach]
    },
  }
}

function without(a: number, b: number, gap: readonly [number, number] | null): Array<readonly [number, number]> {
  if (!gap || gap[1] < a || gap[0] > b) return [[a, b]]
  return ([[a, gap[0]], [gap[1], b]] as const).filter(([from, to]) => to - from > 1)
}
