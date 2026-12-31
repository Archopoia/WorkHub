import { mix } from '@/ui/kit/landscape/hours'
import type { Point } from '@/ui/kit/landscape/ink'
import { curve, INK, oval, type Brush, type Lit } from '../brush'
import { PAINT as P, type Region } from '../palette'

/**
 * What grows where water runs. Every direction of the land has crowns and leaves of its own colour.
 * There are hundreds of them and each is as tall as a letter, so they are mostly colour: their
 * contour is thin and has taken on the green, otherwise a wood would turn into a black stain.
 */
type PlantDrawing = (b: Brush, region: Region) => void

const leafy = (color: string, side = 1.4, under = 1): Lit => ({ side, under, deep: 0.34, hatch: 0, line: 0.5, ink: mix(color, INK, 0.66) })

/** The shadow, flat on the ground to the lower right. */
function shade(b: Brush, high: number, wide: number): void {
  b.flat([[-1, 0.3], [high * 0.24, 0.5], [high * 0.42, wide * 0.24], [high * 0.68, -high * 0.1], [high * 0.42, -high * 0.22], [high * 0.18, -high * 0.12]], 'rgba(125, 74, 104, 0.32)')
}

const palm: PlantDrawing = (b, { palm: leaf }) => {
  const lean = b.rng.range(-3.4, 3.8)
  const top: Point = [lean, b.rng.range(12, 16)]
  shade(b, top[1] * 1.2, 8)
  b.bar([[0, -0.5], [lean * 0.1, top[1] * 0.5], top], (t) => 1.7 - 0.7 * t, P.wood, { side: 0.6, line: 0.45, ink: P.bark })
  const frond = (turn: number, long: number, color: string): void => {
    const [x, y] = [Math.cos(turn) * long, Math.sin(turn) * long * 0.8]
    b.form([top, top, [top[0] + x * 0.45, top[1] + y * 0.6 + 3.4], [top[0] + x, top[1] + y - 1.8], [top[0] + x, top[1] + y - 1.8], [top[0] + x * 0.5, top[1] + y * 0.5 - 0.5]], color, leafy(color, 0, 0))
  }
  const deep = mix(leaf, P.navy, 0.24)
  for (const a of [2.5, 0.6, 1.55]) frond(a + b.rng.range(-0.2, 0.2), 6.6, deep)
  const lit = mix(leaf, P.lemon, 0.16)
  for (const a of [3.35, -0.2, 2.85, 0.25]) frond(a + b.rng.range(-0.15, 0.15), 7.8, lit)
}

/** The flat crowns that throw the widest shade. */
const umbrella: PlantDrawing = (b, { crown }) => {
  const high = b.rng.range(9, 12)
  shade(b, high * 1.3, 12)
  b.line([[0, 0], [0.4, high * 0.5], [-3, high]], 1.2, P.bark)
  b.line([[0.3, high * 0.4], [2.4, high * 0.8], [3.6, high]], 1, P.bark)
  for (const [x, y, rx, ry] of [[-3.6, high, 5.8, 2.5], [3.8, high + 0.8, 5.6, 2.4], [0, high + 2.8, 5.8, 2.7]] as const) b.form(oval(x, y, rx, ry, 0, 360, 11).map(([px, py], i): Point => [px, py + (i % 2 ? 0.5 : -0.25)]), crown, leafy(crown, 1.6, 1.4))
}

/** Trunks that keep water for later. */
const bottle: PlantDrawing = (b, { crown, flower }) => {
  const high = b.rng.range(7.5, 9.5)
  shade(b, high * 1.3, 9)
  b.form([[-2, 0], [-2, 0], [-3.5, high * 0.4], [-1.2, high], [-1.2, high], [1.2, high], [1.2, high], [3.5, high * 0.4], [2, 0], [2, 0]], mix(P.clay, P.cream, 0.5), { side: 1.7, under: 0, hatch: 0, line: 0.55, ink: mix(P.bark, INK, 0.4) })
  for (const a of [150, 95, 40]) {
    const r = (a * Math.PI) / 180
    const tip: Point = [Math.cos(r) * 4.4, high + 0.6 + Math.sin(r) * 3.4]
    b.line([[0, high - 0.4], tip], 0.7, P.bark)
    b.form(oval(tip[0], tip[1], 2.8, 2.1), crown, leafy(crown, 0.8, 0.6))
  }
  b.dots([[-4, high + 3.2], [0.4, high + 5.2], [3.6, high + 3.6]], 0.9, flower)
}

const bush: PlantDrawing = (b, { deep, flower }) => {
  shade(b, 7, 5)
  for (const [x, y, r] of [[-2.2, 1.9, 2.9], [2, 1.7, 2.7], [0, 3.2, 2.8]] as const) b.form(oval(x, y, r, r * 0.76, 0, 360, 9).map(([px, py], i): Point => [px, Math.max(0, py + (i % 2 ? 0.5 : -0.2))]), deep, leafy(deep, 1, 0.8))
  b.dots([[-2.4, 2.8], [0.5, 4.2], [2.4, 2.4]], 0.85, flower)
}

const reeds: PlantDrawing = (b, { palm: leaf }) => {
  const [dark, light] = [mix(leaf, P.navy, 0.28), mix(leaf, P.lemon, 0.2)]
  for (const [x, dx, y] of [[-1.9, -2, 5.6], [-0.6, -0.4, 8.2], [0.9, 1.5, 7], [2.2, 3.4, 5]] as const) b.line([[x, 0], [x + dx * 0.3, y * 0.6], [x + dx, y]], 1.5, dark)
  b.line([[-1.4, 0], [-1.6, 4], [-2.8, 6.6]], 0.9, light)
  b.line([[0.3, 0], [0.6, 5], [0.3, 8.6]], 0.9, light)
}

const blooms: PlantDrawing = (b, { flower, deep }) => {
  const heads: Point[] = [[-3.4, 2.4], [-1.4, 4], [0.8, 2.8], [2.8, 4.2], [4, 2]]
  b.hairs(heads.map(([x, y]): Point[] => [[x * 0.6, 0], [x, y]]), 0.8, mix(deep, INK, 0.25))
  b.dots(heads, 1.5, mix(flower, INK, 0.5))
  b.dots(heads, 1.15, flower)
}

/** Three trees that stand together. Further from the water there are only these: one picture instead of three to be copied. */
const grove: PlantDrawing = (b, region) => {
  const trees = b.rng.shuffle([umbrella, b.rng.chance(0.5) ? umbrella : palm, b.rng.chance(0.5) ? bottle : palm])
  for (const [i, [x, y]] of ([[7, 4.5], [-8, 2.6], [2, -3]] as const).entries()) b.at(x + b.rng.range(-1.5, 1.5), y, () => trees[i]?.(b, region))
}

/** Everything that grows on the banks. */
export const PLANT_DRAWINGS = { palm, umbrella, bottle, bush, reeds, blooms, grove } as const
/** The name of one of them. */
export type PlantKind = keyof typeof PLANT_DRAWINGS

/** A spring that nobody has opened yet: a ring of stones round cracked ground, and the gate that is still shut. */
export const dryBasin = (b: Brush): void => {
  b.pool(0, 0, 12, 4.8, false, mix(P.sand, P.clay, 0.35))
  b.form([[-3, 3], [-3, 9], [3, 9], [3, 3]], mix(P.wood, P.sand, 0.45), { side: 1.4, under: 0, hatch: 0, line: 0.75, sharp: true }, () => b.hairs([[[-3, 6], [3, 6]]], 0.5))
  b.line([[-4, 2.6], [-4, 11]], 1.1)
  b.line([[4, 2.6], [4, 11]], 1.1)
  b.line([[-5, 10.4], [5, 10.8]], 1.1)
  b.hairs([curve([[-15, -2], [-13, -3], [-10.6, -2.6]], false), curve([[10, -3], [13, -3.4], [16, -2]], false)], 0.6)
}
