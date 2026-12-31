import type { Rng } from '@/core/rng'
import type { Light } from './hours'
import { mix } from './hours'
import { bend, between, join, type Point, type Sheet } from './ink'

/** One hump of a dune: where its top is, how high, and how far it reaches to both sides. */
export interface Hump {
  x: number
  height: number
  left: number
  right: number
}

export interface Dune {
  /** The line where it stands on the plain. */
  base: number
  humps: readonly Hump[]
  /** 0 at the horizon, 1 next to us. Far dunes are paler and carry fewer lines. */
  near: number
}

function rise(hump: Hump, x: number): number {
  const t = (x - hump.x) / (x < hump.x ? hump.left : hump.right)
  if (t <= -1 || t >= 1) return 0
  return hump.height * (0.5 + 0.5 * Math.cos(Math.PI * Math.abs(t) ** (t < 0 ? 0.92 : 0.8)))
}

/** The height of the crest at x, as a line on the paper. */
export function crestOf(dune: Dune): (x: number) => number {
  return (x) => {
    // Humps melt into one another where they meet, sand has no sharp valleys.
    let sum = 0
    for (const hump of dune.humps) sum += rise(hump, x) ** 4
    return dune.base - sum ** 0.25
  }
}

/** Draws a dune: a lit side, a shaded side cut by an S, and strokes that follow the slope. */
export function drawDune(sheet: Sheet, light: Light, dune: Dune, rng: Rng): void {
  const { base, humps, near } = dune
  const crest = crestOf(dune)
  const from = Math.min(...humps.map((h) => h.x - h.left))
  const to = Math.max(...humps.map((h) => h.x + h.right))
  const tallest = Math.max(...humps.map((h) => h.height))
  const step = 9 + near * 5
  const along = (a: number, b: number): Point[] => {
    const n = Math.max(3, Math.round((b - a) / step))
    return Array.from({ length: n + 1 }, (_, i) => {
      const x = a + ((b - a) * i) / n
      return [x, crest(x)]
    })
  }
  const foot = (x: number): number => base + tallest * 0.13 * Math.sin((Math.PI * (x - from)) / (to - from))
  const front = Array.from({ length: 13 }, (_, i): Point => {
    const x = to - ((to - from) * i) / 12
    return [x, foot(x)]
  })
  const haze = 1 - Math.min(1, near * 1.6)
  const ink = mix(sheet.ink, light.farInk, haze)
  sheet.area(join(along(from, to), front), mix(light.sand, light.ground[0], haze * 0.75))

  const hatch: Point[][] = []
  const ridges: Point[][] = []
  for (const [i, hump] of humps.entries()) {
    const next = humps[i + 1]
    const end = next ? valley(crest, hump.x, next.x) : hump.x + hump.right
    const top: Point = [hump.x, crest(hump.x)]
    const reach = end - hump.x
    const footX = hump.x + reach * rng.range(0.02, 0.3)
    const low: Point = [footX, foot(footX) - (next ? hump.height * rng.range(0.02, 0.16) : 0)]
    const down = low[1] - top[1]
    const ridge = bend([top, [top[0] - reach * rng.range(0.1, 0.2), top[1] + down * 0.36], [low[0] + reach * rng.range(0.2, 0.32), low[1] - down * 0.42], low], 14)
    const last: Point = [end, crest(end)]
    const under = next ? bend([low, [low[0] + reach * 0.42, low[1] - down * 0.04], last], 12) : join([low], front.filter(([x]) => x > low[0] && x < end).reverse(), [last]).slice(1, -1)
    sheet.area(join(ridge, under, along(hump.x, end).reverse()), mix(light.sandShade, light.ground[0], haze * 0.55))
    ridges.push(ridge)

    const count = Math.max(4, Math.round(reach / (4.6 + near * 2.4)))
    for (let k = 1; k < count; k++) {
      const t = (k + rng.range(-0.25, 0.25)) / count
      const x = hump.x + reach * t
      const a: Point = [x, crest(x)]
      const b = pointAt(under, t)
      const start = rng.range(0, 0.08)
      const stop = rng.chance(0.22) ? rng.range(0.25, 0.6) : rng.range(0.7, 0.98)
      hatch.push(
        Array.from({ length: 6 }, (_, s): Point => {
          const share = start + ((stop - start) * s) / 5
          const p = between(a, b, share)
          const r = pointAt(ridge, share)
          const straightRidge = between(top, low, share)
          return [p[0] + (r[0] - straightRidge[0]) * (1 - t), p[1] + (r[1] - straightRidge[1]) * (1 - t)]
        }),
      )
    }
  }
  sheet.lines(hatch, 0.55 + near * 0.35, mix(ink, light.sandShade, 0.15 + haze * 0.3))

  // On the lit side only a few long lines, and dashes where the sand is rough.
  const first = humps[0]
  if (first && near > 0.15) {
    const quiet: Point[][] = []
    const lit = first.left * 0.9
    for (let k = 0; k < 3 + near * 4; k++) {
      const deep = rng.range(0.16, 0.9)
      const a = first.x - lit * rng.range(0.25, 0.95)
      const b = a + lit * rng.range(0.08, 0.42)
      quiet.push(
        Array.from({ length: 6 }, (_, s): Point => {
          const x = Math.min(first.x - 4, a + ((b - a) * s) / 5)
          return [x, crest(x) + (foot(x) - crest(x)) * deep]
        }),
      )
    }
    sheet.lines(quiet, 0.5 + near * 0.35, mix(ink, light.sand, 0.25))
  }
  for (const ridge of ridges) sheet.pen(ridge, 0.7 + near * 0.9, rng, ink)
  sheet.pen(along(from, to), 0.9 + near * 1.6, rng, ink)
}

function valley(crest: (x: number) => number, from: number, to: number): number {
  let lowest = from
  for (let i = 1; i <= 24; i++) {
    const x = from + ((to - from) * i) / 24
    if (crest(x) > crest(lowest)) lowest = x
  }
  return lowest
}

function pointAt(points: readonly Point[], share: number): Point {
  const place = Math.max(0, Math.min(1, share)) * (points.length - 1)
  const i = Math.min(points.length - 2, Math.floor(place))
  const a = points[i]
  const b = points[i + 1]
  return a && b ? between(a, b, place - i) : [0, 0]
}
