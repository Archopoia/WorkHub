import type { Rng } from '@/core/rng'
import type { Light } from './hours'
import { mix } from './hours'
import { bend, join, wobble, type Point, type Sheet } from './ink'
import { metre } from './plain'

export type PlantKind = 'palm' | 'umbrella' | 'reeds' | 'thorn'

/** Draws a plant that stands at a point of the plain. `grown` runs from 0, not there yet, to 1. */
export function drawPlant(sheet: Sheet, light: Light, kind: PlantKind, foot: Point, grown: number, rng: Rng): void {
  if (grown <= 0.04) return
  const m = metre(foot[1])
  if (kind === 'palm') palm(sheet, light, foot, m * grown, rng)
  else if (kind === 'umbrella') umbrella(sheet, light, foot, m * grown, rng)
  else if (kind === 'reeds') reeds(sheet, light, foot, m * grown, rng)
  else thorn(sheet, foot, m * grown, rng)
}

function palm(sheet: Sheet, light: Light, [x, y]: Point, m: number, rng: Rng): void {
  const tall = m * rng.range(4.4, 6.2)
  const lean = tall * rng.range(0.12, 0.3) * (rng.chance(0.5) ? 1 : -1)
  const trunk = bend([[x, y], [x + lean * 0.05, y - tall * 0.5], [x + lean, y - tall]], 14)
  const half = (i: number): number => m * (0.2 - 0.1 * (i / 14) ** 0.5)
  const bark = mix('#a8785a', light.veil[0], light.veil[1])
  const sideways = (sign: 1 | -1): Point[] => trunk.map(([px, py], i): Point => [px + sign * half(i) * (i % 2 ? 1 : 0.8), py])
  const outline = join(sideways(-1), sideways(1).reverse())
  const thin = Math.min(1.1, 0.3 + m * 0.028)
  sheet.piece(outline, bark, thin)
  const rings = trunk.slice(1, -1).map(([px, py], i): Point[] => [[px - half(i + 1), py - m * 0.03], [px, py + m * 0.05], [px + half(i + 1), py - m * 0.03]])
  if (m > 6) sheet.lines(rings, thin)
  const top = trunk[14] ?? [x, y]
  // Leaves all round the crown: the ones behind first, the ones that hang in front last.
  const leaves = Array.from({ length: 10 }, (_, i) => ({ turn: (Math.PI * 2 * (i + rng.range(-0.25, 0.25))) / 10 + 0.3, long: m * rng.range(2.1, 2.8) })).sort((a, b) => Math.sin(b.turn) - Math.sin(a.turn))
  for (const { turn, long } of leaves) {
    // A leaf that points straight at us or away from us still shows some of its side.
    const side = Math.sign(Math.cos(turn)) * Math.max(0.3, Math.abs(Math.cos(turn)))
    const up = Math.sin(turn)
    const rib = bend([top, [top[0] + side * long * 0.5, top[1] - long * (0.36 + 0.34 * up)], [top[0] + side * long * 1.02, top[1] - long * (0.3 * up + 0.02)], [top[0] + side * long * 1.12, top[1] + long * (0.34 - 0.3 * up)]], 10)
    const wide = (i: number): number => long * 0.1 * Math.sin((Math.PI * (i + 1)) / 11.6) ** 0.7
    const upper = rib.map(([px, py], i): Point => [px + side * wide(i) * 0.25, py - wide(i) * 0.55])
    // The lower edge hangs in fringes.
    const lower = rib.map(([px, py], i): Point => [px - side * wide(i) * 0.4, py + wide(i) * (i % 2 ? 1.5 : 0.75)])
    const leaf = [...upper, ...lower.reverse()]
    sheet.piece(leaf, up > 0.25 ? light.grassDeep : mix(light.grass, light.grassDeep, side > 0 ? 0.55 : 0.1), thin)
    if (m > 7) sheet.lines([rib], thin)
  }
}

function umbrella(sheet: Sheet, light: Light, [x, y]: Point, m: number, rng: Rng): void {
  const tall = m * rng.range(2.6, 3.6)
  const wide = tall * rng.range(0.85, 1.15)
  const bark = mix('#8c6350', light.veil[0], light.veil[1])
  const thin = Math.min(1.1, 0.35 + m * 0.03)
  const fork: Point = [x + tall * 0.04, y - tall * 0.42]
  const arms = [-0.6, -0.15, 0.3, 0.66].map((s): Point[] => bend([[x, y], fork, [x + wide * s * 0.4, y - tall * 0.6], [x + wide * s, y - tall * 0.86]], 8))
  for (const arm of arms) {
    sheet.pen(arm, m * 0.3, rng)
    sheet.pen(arm, m * 0.18, rng, bark)
  }
  const crowns = [[-0.34, 0.8, 0.62], [0.38, 0.86, 0.6], [0, 1, 0.74]] as const
  for (const [dx, up, size] of crowns) {
    const cx = x + wide * dx
    const cy = y - tall * up
    const rx = wide * size
    const ry = tall * 0.17
    const lumps = rng.int(7, 9)
    const shape = Array.from({ length: 40 }, (_, i): Point => {
      const a = (Math.PI * 2 * i) / 40
      const lump = 1 + 0.09 * Math.abs(Math.sin((a * lumps) / 2))
      return [cx + Math.cos(a) * rx * lump, cy + Math.sin(a) * ry * lump * (Math.sin(a) > 0 ? 0.55 : 1)]
    })
    sheet.area(shape, light.grass)
    sheet.area(shape.map(([px, py]): Point => [px, Math.max(py, cy - ry * 0.12 + (px - cx) * -0.08)]), light.grassDeep)
    const marks = m > 5 ? Array.from({ length: 9 }, (): Point[] => {
      const px = cx + rng.range(-0.75, 0.75) * rx
      const py = cy + rng.range(0.02, 0.34) * ry
      return [[px - m * 0.12, py], [px, py + m * 0.05], [px + m * 0.12, py]]
    }) : []
    sheet.lines([[...shape, ...shape.slice(0, 2)], ...marks], thin)
  }
}

function reeds(sheet: Sheet, light: Light, [x, y]: Point, m: number, rng: Rng): void {
  const blades = Array.from({ length: 7 }, (_, i): Point[] => {
    const lean = ((i - 3) / 3) * rng.range(0.3, 0.8)
    const tall = m * rng.range(0.7, 1.5) * (1 - 0.3 * Math.abs(lean))
    const from = x + (i - 3) * m * 0.11
    const rib = bend([[from, y], [from + lean * tall * 0.15, y - tall * 0.65], [from + lean * tall * 0.7, y - tall * (0.95 - 0.3 * Math.abs(lean))]], 6)
    return join(rib.map(([px, py], k): Point => [px - m * 0.075 * (1 - k / 6), py]), rib.map(([px, py], k): Point => [px + m * 0.075 * (1 - k / 6), py]).reverse())
  })
  for (const [i, blade] of blades.entries()) sheet.piece(blade, i % 2 ? light.grassDeep : light.grass, Math.min(0.9, 0.2 + m * 0.022))
}

function thorn(sheet: Sheet, [x, y]: Point, m: number, rng: Rng): void {
  const sway = wobble(rng, 6)
  const twigs = Array.from({ length: 9 }, (_, i): Point[] => {
    const a = -Math.PI * (0.1 + (0.8 * i) / 8)
    const long = m * rng.range(0.45, 0.95)
    return [[x, y], [x + Math.cos(a) * long * 0.5 + sway(i) * m * 0.06, y + Math.sin(a) * long * 0.55], [x + Math.cos(a) * long, y + Math.sin(a) * long * 0.8]]
  })
  sheet.lines(twigs, Math.min(1.4, 0.45 + m * 0.03))
}
