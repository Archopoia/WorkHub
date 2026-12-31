import type { Rng } from '@/core/rng'
import type { Light } from './hours'
import { mix } from './hours'
import { join, wobble, type Point, type Sheet } from './ink'

const WIDTH = 1600

/** Flat steps of colour from the top of the picture to the horizon at 0. Their edges sway a little, like cut paper. */
export function drawSky(sheet: Sheet, light: Light, top: number, rng: Rng): void {
  const steps = light.sky.length
  sheet.block([[0, top], [WIDTH, top], [WIDTH, 2], [0, 2]], light.sky[0] ?? '#ffffff')
  for (const [i, color] of light.sky.entries()) {
    if (i === 0) continue
    // Steps get narrower towards the horizon, as in a real sky, and all the more the higher it is.
    const y = top * (1 - i / steps) ** (top < -300 ? 1.7 : 1.15)
    const sway = wobble(rng, 1500)
    const edge = Array.from({ length: 17 }, (_, k): Point => [(WIDTH * k) / 16, y + sway((WIDTH * k) / 16) * Math.min(7, -y * 0.05)])
    sheet.area(join(edge, [[WIDTH, 2]], [[0, 2]]), color)
  }
}

/** Small lights of different size, more of them higher up. */
export function drawStars(sheet: Sheet, light: Light, top: number, rng: Rng): void {
  for (const [width, count] of [[1.5, 70], [2.6, 22]] as const) {
    const dots = Array.from({ length: Math.round((count * -top) / 300) + count }, (): Point[] => {
      const x = rng.range(0, WIDTH)
      const y = top * rng.next() ** 0.6 * 0.96 - 6
      return [[x, y], [x + 0.1, y]]
    })
    sheet.lines(dots, width, light.moon)
  }
}

/** The great pale moon of the desert: one side a little darker, striped, with a few craters. */
export function drawMoon(sheet: Sheet, light: Light, x: number, y: number, r: number, rng: Rng): void {
  const around = (cx: number, cy: number, radius: number, from: number, to: number, n: number): Point[] =>
    Array.from({ length: n + 1 }, (_, i): Point => {
      const a = from + ((to - from) * i) / n
      return [cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]
    })
  const face = around(x, y, r, 0, Math.PI * 2, 40).slice(0, -1)
  sheet.area(face, light.moon)
  // The dark side: what is left of the face when a second, shifted face covers it.
  const shift = r * 0.42
  const open = Math.acos(shift / (2 * r))
  sheet.area(join(around(x, y, r, open - Math.PI, Math.PI - open, 26), around(x - shift, y, r, open, -open, 22)), light.moonShade)
  const ink = mix(light.farInk, light.moonShade, 0.25)
  const lines: Point[][] = []
  const sway = wobble(rng, r * 1.6)
  const gap = r / 11
  for (let dy = -r + gap * 1.2; dy < r - gap * 0.6; dy += gap * rng.range(0.85, 1.15)) {
    const half = Math.sqrt(r * r - dy * dy) - 1.5
    let from = -half
    while (from < half) {
      const to = Math.min(half, from + r * rng.range(0.35, 1.5))
      if (to - from > r * 0.1) {
        const n = Math.max(3, Math.round((to - from) / (r * 0.09)))
        lines.push(Array.from({ length: n + 1 }, (_, i): Point => {
          const dx = from + ((to - from) * i) / n
          return [x + dx, y + dy + sway(dx + dy * 3) * r * 0.012]
        }))
      }
      from = to + r * rng.range(0.03, 0.16)
    }
  }
  sheet.lines(lines, 0.55 + r * 0.0022, ink)
  for (let i = 0; i < 5; i++) {
    const a = rng.range(0, 6.3)
    const d = r * rng.range(0.2, 0.75)
    const size = r * rng.range(0.03, 0.07)
    const ring = around(0, 0, 1, 0, Math.PI * 2, 12).slice(0, -1).map(([cx, cy]): Point => [x + Math.cos(a) * d + cx * size, y + Math.sin(a) * d + cy * size * 0.82])
    sheet.area(ring, light.moonShade)
    sheet.pen([...ring, ring[0] ?? [x, y]], 1.1, rng, ink)
  }
  sheet.pen([...face, face[0] ?? [x, y], face[1] ?? [x, y]], 1.5, rng, ink)
}

/** A long flat cloud: heaped on top, straight below, its shaded belly hatched with level strokes. */
export function drawCloud(sheet: Sheet, light: Light, x: number, y: number, width: number, high: number, rng: Rng): void {
  const count = Math.max(5, Math.round(width / (high * 1.5)))
  // One or two places where the cloud piles up; the rest stays low and long.
  const peaks = [rng.range(0.2, 0.5), rng.range(0.5, 0.82)]
  const swell = (u: number): number => Math.max(...peaks.map((p, i) => (i ? 0.7 : 1) * Math.exp(-(((u - p) / 0.2) ** 4))))
  const heaps = Array.from({ length: count }, (_, i) => {
    const place = 0.04 + (0.92 * (i + rng.range(0.25, 0.75))) / count
    return { place, half: rng.range(0.6, 1.1) / count, high: (0.2 + 0.7 * swell(place)) * rng.range(0.6, 1) }
  })
  const topAt = (u: number): number => {
    if (u <= 0 || u >= 1) return 0
    const heap = Math.max(...heaps.map((h) => (Math.abs(u - h.place) < h.half ? h.high * (1 - ((u - h.place) / h.half) ** 2) ** 0.5 : 0)))
    return high * Math.min(1, u / 0.1, (1 - u) / 0.1) ** 0.7 * Math.max(heap, 0.14 + 0.36 * swell(u))
  }
  const sway = wobble(rng, width * 0.6)
  const n = Math.max(30, Math.round(width / 5))
  const over = Array.from({ length: n + 1 }, (_, i): Point => [x - width / 2 + (width * i) / n, y - topAt(i / n)])
  const below = Array.from({ length: 15 }, (_, i): Point => {
    const u = 1 - i / 14
    return [x - width / 2 + width * u, y + (0.5 + 0.5 * sway(u * width)) * high * 0.14 * Math.sin(Math.PI * u) ** 0.7]
  })
  const outline = [...over, ...below]
  sheet.area(outline, light.cloud)
  const belly = over.map(([px], i): Point => [px, y - topAt(i / n) * (0.34 + 0.14 * sway(px * 2.7))])
  sheet.area([...belly, ...below], light.cloudShade)
  const lines: Point[][] = []
  for (let level = 0; level < 5; level++) {
    const ly = y - high * (0.02 + level * 0.075)
    let start: number | null = null
    for (let i = 0; i <= n; i++) {
      const u = i / n
      const px = x - width / 2 + width * u
      const inside = topAt(u) * 0.36 > y - ly + 0.8 && u > 0.04 && u < 0.96
      if (inside && start === null && rng.chance(0.3)) start = px
      if (start !== null && (!inside || i === n || rng.chance(0.06))) {
        if (px - start > 9) lines.push([[start, ly], [(start + px) / 2, ly + rng.range(-0.4, 0.4)], [px, ly]])
        start = null
      }
    }
  }
  sheet.lines(lines, 0.6, light.farInk)
  sheet.pen(below, 0.9, rng, light.farInk)
  sheet.pen(over, 1.3, rng, light.farInk)
}
