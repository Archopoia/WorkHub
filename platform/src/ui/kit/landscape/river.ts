import type { Rng } from '@/core/rng'
import type { Light } from './hours'
import { mix } from './hours'
import { through, wobble, type Point, type Sheet } from './ink'
import { metre, toPaper, toPlain } from './plain'

/** Half of the bed, in metres. */
const BED = 4.6
/** How far the green reaches from the water when everything grows, in metres. */
const MEADOW = 26

export type Side = 1 | -1

export interface River {
  /** The point of the paper at a share of the way from the horizon to us, on one side, so many metres from the bed. Below 0 it lies in the bed. */
  beside(share: number, side: Side, off: number): Point
  /** Whether a point of the paper lies in the bed, or less than `room` metres from it. */
  wet(at: Point, room: number): boolean
}

/** The river's way over the plain, given as points on the paper from the horizon to us. */
export function layRiver(way: readonly Point[]): River {
  const middle = through(way, 10).map(toPlain)
  const spot = (share: number): { p: Point; nx: number; ny: number } => {
    const place = Math.max(0.5, Math.min(middle.length - 1.5, share * (middle.length - 1)))
    const i = Math.floor(place)
    const a = middle[i] ?? [0, 1]
    const b = middle[i + 1] ?? a
    const long = Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) || 1
    const f = place - i
    return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], nx: -(b[1] - a[1]) / long, ny: (b[0] - a[0]) / long }
  }
  return {
    beside(share, side, off) {
      const { p, nx, ny } = spot(share)
      const d = side * (BED + off)
      // Nothing is drawn behind our own back.
      return toPaper([p[0] + nx * d, Math.max(8, p[1] + ny * d)])
    },
    wet(at, room) {
      const [x, away] = toPlain(at)
      const reach = (BED + room) ** 2
      return middle.some((q) => (x - q[0]) ** 2 + (away - q[1]) ** 2 < reach)
    },
  }
}

const STEPS = 90

/** Draws the bed, the water in it and the green on both sides. At lush 0 only cracked earth is left. */
export function drawRiver(sheet: Sheet, light: Light, river: River, lush: number, rng: Rng): void {
  const swayA = wobble(rng, 0.3)
  const swayB = wobble(rng, 0.26)
  const band = (reach: number, rough: number): Point[] => {
    const bank = (side: Side, sway: (x: number) => number): Point[] => Array.from({ length: STEPS + 1 }, (_, i) => river.beside(i / STEPS, side, reach * (1 + rough * sway(i / STEPS))))
    return [...bank(1, swayA), ...bank(-1, swayB).reverse()]
  }
  if (lush > 0.02) {
    sheet.area(band(MEADOW * lush ** 0.8 + 1, 0.55), mix(light.ground[2], light.grass, Math.min(1, 0.35 + lush)))
    if (lush > 0.35) sheet.area(band(MEADOW * 0.36 * lush, 0.75), mix(light.grass, light.grassDeep, 0.42))
  }
  sheet.area(band(0, 0), light.bed)
  if (lush > 0.02) {
    const water = band(-BED * (1 - (0.42 + 0.55 * lush ** 0.7)), 0.12)
    sheet.area(water, light.water)
    sheet.lines([water], 0.7, mix(sheet.ink, light.water, 0.25))
  }
  for (const side of [1, -1] as const) sheet.pen(Array.from({ length: STEPS + 1 }, (_, i) => river.beside(i / STEPS, side, 0)), 1.5, rng)

  const marks: Point[][] = []
  if (lush <= 0.02) {
    // Dry: the bed is cracked.
    for (let i = 0; i < 60; i++) {
      const at = river.beside(rng.range(0.2, 1), 1, rng.range(-1.8, -0.2) * BED)
      const m = metre(at[1])
      if (m < 6) continue
      const turn = rng.range(0, 6)
      marks.push([at, [at[0] + Math.cos(turn) * m * 0.9, at[1] + Math.sin(turn) * m * 0.2], [at[0] + Math.cos(turn + 0.7) * m * 1.7, at[1] + Math.sin(turn + 0.7) * m * 0.34]])
    }
    sheet.lines(marks, 0.8, mix(sheet.ink, light.bed, 0.25))
    return
  }
  for (let i = 0; i < 70; i++) {
    const at = river.beside(rng.range(0.1, 1), 1, -BED * (1 + rng.range(-0.34, 0.34) * (0.5 + lush)))
    const m = metre(at[1])
    marks.push([[at[0] - m * rng.range(0.4, 1.6), at[1]], [at[0], at[1] + m * 0.03], [at[0] + m * rng.range(0.4, 1.6), at[1]]])
  }
  sheet.lines(marks, 1.1, light.waterShine)
}

/** Grass and flowers in the green: small black tufts and flat dots, nearer ones bigger. They come up one by one with lush. */
export function drawMeadow(sheet: Sheet, light: Light, river: River, lush: number, rng: Rng): void {
  const tufts: Point[][] = []
  const petals: Record<string, { big: Point[][]; small: Point[][] }> = {}
  const colors = ['#fff8ea', '#ec8d7a', '#f7e08a'].map((c) => mix(c, light.veil[0], light.veil[1]))
  for (let i = 0; i < 560; i++) {
    const share = 0.12 + 0.88 * rng.next() ** 0.7
    const reach = rng.range(0.05, 1)
    const side = rng.chance(0.5) ? 1 : -1
    const flower = rng.chance(0.6) ? rng.pick(colors) : null
    const size = rng.range(0.7, 1.2)
    if (reach > lush ** 0.8 * 0.92) continue
    const at = river.beside(share, side, reach * MEADOW)
    const m = metre(at[1]) * size
    if (m < 2.2 || river.wet(at, 0.3)) continue
    if (flower) {
      const kind = (petals[flower] ??= { big: [], small: [] })
      ;(m > 22 ? kind.big : kind.small).push([[at[0] - m * 0.05, at[1]], [at[0] + m * 0.05, at[1]]])
    } else
      tufts.push(
        [[at[0], at[1]], [at[0] - m * 0.1, at[1] - m * 0.12], [at[0] - m * 0.22, at[1] - m * 0.18]],
        [[at[0], at[1]], [at[0], at[1] - m * 0.16], [at[0] + m * 0.03, at[1] - m * 0.32]],
        [[at[0], at[1]], [at[0] + m * 0.1, at[1] - m * 0.1], [at[0] + m * 0.24, at[1] - m * 0.15]],
      )
  }
  for (const [color, { big, small }] of Object.entries(petals)) {
    sheet.lines(small, 1.9, color)
    sheet.lines(big, 3.6, color)
  }
  sheet.lines(tufts, 0.95)
}
