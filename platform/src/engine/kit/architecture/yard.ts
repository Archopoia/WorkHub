import { PAINT } from '@/engine/kit/paint'
import { basin, lampPost, pool } from './fittings'
import { blend, polar, revolve, ring, type Point } from './forms'
import { FINISH, type Finish, type Mason } from './Mason'
import type { BuildingStyle, StyleColors } from './motifs'

/** Middle of every forecourt, and how far it reaches. */
export const YARD = { z: 7.4, radius: 7.6, level: 0.16 } as const

/** A point of the forecourt: 0 is where visitors come in, pi is at the door. */
function inYard(radius: number, angle: number, y: number = YARD.level): Point {
  const [x, , z] = polar(radius, angle)
  return [x, y, YARD.z + z]
}

interface Floor {
  /** Outline: factor of the radius by direction. */
  shape?: (angle: number) => number
  /** Colour of a round floor that fills the notches of a deeply cut outline. */
  ground?: string
  gores?: number
  tints: readonly string[]
  finish: Finish
  lobes?: number
}

const FLOORS: Record<BuildingStyle, (colors: StyleColors) => Floor> = {
  shell: ({ main, second }) => ({
    shape: (a) => 0.95 + 0.08 * Math.pow(Math.abs(Math.sin(a * 9)), 0.6),
    gores: 18,
    tints: [blend(main, PAINT.bone, 0.5), blend(main, second, 0.45)],
    finish: FINISH.inlay,
    lobes: 9,
  }),
  spire: ({ main, second }) => ({
    shape: (a) => 0.86 + 0.24 * Math.pow(Math.abs(Math.cos(a * 4)), 4),
    ground: blend(main, second, 0.42),
    gores: 16,
    tints: [blend(main, PAINT.bone, 0.5), blend(main, second, 0.18)],
    finish: FINISH.inlay,
  }),
  garden: ({ main }) => ({ tints: [blend(main, PAINT.bone, 0.35)], finish: FINISH.paving, lobes: 6 }),
  dock: ({ main }) => ({ tints: [blend(main, PAINT.sand, 0.4)], finish: { ...FINISH.planks, hatch: 0.6 } }),
  cluster: ({ main }) => ({ shape: (a) => 0.98 + 0.045 * Math.sin(a * 5 + 1) + 0.03 * Math.sin(a * 3), tints: [blend(main, PAINT.cream, 0.62)], finish: FINISH.paving, lobes: 5 }),
}

interface Yard {
  spring: Point
  banner: Point[]
  stand: Point[]
}

/** The forecourt of a House: a low floor, the basin of its spring, seats, lamps and marked places for banners. */
export function yard(m: Mason, water: Mason, style: BuildingStyle, colors: StyleColors): Yard {
  const { main, second, accent } = colors
  const { radius, level, z } = YARD
  const { shape, ground, gores, tints, finish, lobes = 0 } = FLOORS[style](colors)
  const at: Point = [0, 0, z]
  const pale = blend(main, PAINT.bone, 0.55)
  const kerb = blend(main, second, 0.55)
  m.set(revolve([[radius, level], [0, level]], { sides: 72, shape, gores, tints }), '#ffffff', finish, { at, flat: true })
  m.set(revolve([[radius + 0.3, -1.4], [radius + 0.26, level - 0.05], [radius + 0.2, level + 0.012], [radius - 0.12, level + 0.012]], { sides: 72, shape }), kerb, FINISH.inlay, { at, flat: true })
  if (ground) m.set(revolve([[radius + 0.2, -1.4], [radius + 0.15, level - 0.04], [radius * 0.8, level - 0.04]], { sides: 64 }), ground, FINISH.inlay, { at, flat: true })
  m.post(0, z, radius * (shape && !ground ? 0.98 : 1), level, { walkable: true })

  const pit = 2.75
  const rim = 0.36
  basin(m, [0, level, z], { radius: pit, height: rim, depth: -0.03, body: pale, trim: blend(PAINT.jade, PAINT.cream, 0.35), lobes, sides: 48 })
  water.set(pool(pit - 0.04, lobes, 48), PAINT.turquoise, FINISH.water, { at: [0, level + rim - 0.12, z], flat: true })

  for (const s of [1, -1]) {
    const [from, to] = s === 1 ? [1.0, 1.95] : [-1.95, -1.0]
    m.set(ring({ inner: 6.25, outer: 6.75, bottom: 0, top: level + 0.36, from, to, sides: 10 }), pale, FINISH.plain, { at })
    m.set(ring({ inner: 6.12, outer: 6.88, bottom: level + 0.35, top: level + 0.47, from: from - 0.01, to: to + 0.01, sides: 10 }), second, FINISH.plain, { at })
    m.curb(6.5, 0.76, from, to, level + 0.47, { at: [0, z], walkable: true })
    lampPost(m, inYard(7.05, s * 0.42), 2.9, accent)
  }
  const banner = [0.72, -0.72, 2.35, -2.35].map((a) => inYard(6.5, a, level + 0.03))
  for (const p of banner) {
    m.set(revolve([[0.58, -0.04], [0.54, 0], [0.13, 0]], { sides: 18 }), kerb, FINISH.inlay, { at: p, flat: true })
    m.set(revolve([[0.14, -0.01], [0, -0.01]], { sides: 10 }), PAINT.night, FINISH.inlay, { at: p, flat: true })
  }
  return { spring: [0, level + 0.03, z], banner, stand: [0.5, -0.5, 1.5, -1.5, 2.5].map((a) => inYard(4.4, a)) }
}
