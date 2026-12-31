import { PAINT } from '@/engine/kit/paint'
import { turned } from '@/engine/kit/shapes'
import { collar, dropLamp, eyeWindow } from './fittings'
import { blend, limb, polar, revolve, smoothProfile, TAU, type Point } from './forms'
import { FINISH, underside, type Mason } from './Mason'
import { green, shrub, tree, vine } from './planting'

/**
 * The five building languages. A shell place is wound and fanned, a spire place stands on
 * needles, a garden place grows on lily pads, a dock place is made of boats, a cluster
 * place is a heap of earth pods.
 */
export type BuildingStyle = 'shell' | 'spire' | 'garden' | 'dock' | 'cluster'

/** All five building languages, for choosing one by number. */
export const BUILDING_STYLES: readonly BuildingStyle[] = ['shell', 'spire', 'garden', 'dock', 'cluster']

/** The colours a building language works with. */
export interface StyleColors {
  main: string
  second: string
  accent: string
}

/** Colours a language wears when nobody chooses others. */
export const STYLE_COLORS: Record<BuildingStyle, StyleColors> = {
  shell: { main: PAINT.cream, second: PAINT.coral, accent: PAINT.gold },
  spire: { main: PAINT.lavender, second: PAINT.navy, accent: PAINT.gold },
  garden: { main: PAINT.sand, second: PAINT.terracotta, accent: PAINT.crimson },
  dock: { main: PAINT.wood, second: PAINT.turquoise, accent: PAINT.coral },
  cluster: { main: PAINT.clay, second: PAINT.cream, accent: PAINT.turquoise },
}

/** A fluted needle with a light at its tip; returns the height of the tip. */
export function needle(m: Mason, at: Point, height: number, radius: number, { main, second, accent }: StyleColors, rings: readonly number[] = [0.3, 0.62]): number {
  const keys = [[1.7, -0.06], [1.45, 0], [1.02, 0.07], [0.84, 0.2], [0.8, 0.4], [0.7, 0.58], [0.48, 0.76], [0.24, 0.9], [0.07, 1]] as const
  const flutes = 8
  m.set(
    revolve(
      keys.map(([r, y]) => [r * radius, y * height]),
      { sides: flutes * 3, gores: flutes, shape: (a, t) => 1 - 0.1 * (1 - t) * Math.pow(Math.abs(Math.cos((a * flutes) / 2)), 3), tints: [main, blend(main, PAINT.bone, 0.45)], angle: 0.7 },
    ),
    '#ffffff',
    FINISH.plain,
    { at },
  )
  const width = (t: number): number => {
    let i = 0
    while (i < keys.length - 2 && t > (keys[i + 1] as readonly [number, number])[1]) i++
    const [r0, y0] = keys[i] as readonly [number, number]
    const [r1, y1] = keys[i + 1] as readonly [number, number]
    return radius * (r0 + ((r1 - r0) * (t - y0)) / (y1 - y0))
  }
  for (const t of rings) m.set(collar(width(t) * 0.96, radius * 0.16, radius * 0.42, 20), second, FINISH.plain, { at: [at[0], at[1] + t * height, at[2]] })
  dropLamp(m, [at[0], at[1] + height - radius * 0.05, at[2]], Math.max(0.3, radius * 0.34), accent)
  return at[1] + height + radius * 0.45
}

interface LilyOptions {
  seed?: number
  /** Height of the tree in the bowl, 0 for shrubs only. */
  tree?: number
  vines?: number
}

/** A wide planted bowl on one slim trunk, like a lily pad out of the water. */
export function lily(m: Mason, at: Point, height: number, radius: number, { main, second, accent }: StyleColors, options: LilyOptions = {}): void {
  const { seed = 1, tree: grown = 0, vines = 4 } = options
  const [x, y, z] = at
  const stem = 0.2 + radius * 0.1
  const gores = 12
  const trunk = smoothProfile([[stem * 2.7, -1], [stem * 2, 0], [stem * 1.22, height * 0.14], [stem * 0.86, height * 0.42], [stem * 1.1, height * 0.7]], 8)
  m.set(revolve(trunk, { sides: 20, shape: (a, t) => 1 + 0.42 * Math.pow(Math.max(0, 1 - t * 1.25), 2) * Math.cos(a * 5 + seed), angle: 0.9 }), main, FINISH.earth, { at })
  m.set(
    revolve(
      [
        [stem * 1.08, height * 0.68],
        [stem * 1.7, height * 0.8],
        [radius * 0.52, height * 0.905],
        [radius * 0.98, height],
        [radius * 1.03, height + 0.16],
        [radius * 0.93, height + 0.3],
        [radius * 0.86, height + 0.12],
      ],
      { sides: 36, gores, tints: [main, blend(main, second, 0.35)], angle: 0.7 },
    ),
    '#ffffff',
    FINISH.plain,
    { at },
  )
  m.set(collar(stem * 1.05, stem * 0.3, stem * 0.9, 16), second, FINISH.plain, { at: [x, y + height * 0.68, z] })
  m.set(revolve([[radius * 0.9, height + 0.16], [radius * 0.6, height + 0.3], [0, height + 0.36]], { sides: 24 }), PAINT.leaf, FINISH.plain, { at })
  const count = Math.max(3, Math.round(radius))
  for (let k = 0; k < count; k++) {
    const a = (k / count) * TAU + seed
    const size = Math.min(1.1, radius * (0.25 + 0.09 * Math.sin(k * 2.4 + seed)))
    const p = polar(radius * (0.56 + 0.12 * Math.sin(k * 1.7)), a)
    shrub(m, [x + p[0], y + height + 0.22, z + p[2]], size, k % 4 === 3 ? accent : green(k + seed), k + seed)
  }
  if (grown) tree(m, [x, y + height + 0.2, z], grown, green(seed), seed)
  for (let k = 0; k < vines; k++) {
    const a = seed * 1.3 + k * 2.4
    const p = polar(radius * 0.99, a)
    vine(m, [x + p[0], y + height + 0.22, z + p[2]], height * (0.18 + 0.12 * Math.abs(Math.sin(k * 1.9 + seed))), green(k + 1), k + seed)
  }
  m.post(x, z, stem * 1.5, y + height * 0.8)
  m.post(x, z, radius * 0.55, y + height * 0.96, { bottom: underside(y + height * 0.86) })
  m.post(x, z, radius * 0.97, y + height + 0.3, { bottom: underside(y + height * 0.95) })
}

interface PodOptions {
  body: string
  cap: string
  trim: string
  /** Direction of its round window; none when left out. */
  window?: number
  lit?: boolean
  chimney?: boolean
  seed?: number
}

/** A room of raised earth with a glazed cap, as swallows would build it; above the ground it hangs on like a nest. */
export function pod(m: Mason, at: Point, radius: number, height: number, options: PodOptions): void {
  const { body, cap, trim, window, lit = false, chimney = false, seed = 1 } = options
  const [x, y, z] = at
  const wobble = (a: number): number => 1 + 0.035 * Math.sin(a * 2 + seed) + 0.03 * Math.sin(a * 3 - seed * 2)
  const foot = y > 0 ? ([[0.12, -0.95], [0.6, -0.72], [0.94, -0.3]] as const).map(([r, t]) => [r * radius, t * radius] as const) : [[0.98 * radius, -1.6] as const]
  const wall = [[1.05, 0], [1.03, 0.3], [0.93, 0.56], [0.74, 0.78], [0.5, 0.92]] as const
  m.set(revolve([...foot, ...wall.map(([r, t]) => [r * radius, t * height] as const)], { sides: 22, shape: wobble, angle: 0.9 }), body, FINISH.earth, { at })
  m.set(revolve([[0.58, 0.87], [0.56, 0.93], [0.4, 0.99], [0.16, 1.04], [0, 1.05]].map(([r, t]) => [(r as number) * radius, (t as number) * height] as const), { sides: 18, gores: 6, shape: wobble, angle: 0.8 }), cap, FINISH.plain, { at })
  if (window !== undefined) {
    const [wx, , wz] = polar(radius * 0.955 * wobble(window), window)
    eyeWindow(m, [x + wx, y + height * 0.5, z + wz], window, { radius: Math.min(0.55, radius * 0.24), trim, lit, depth: 0.36, pitch: -Math.atan((0.38 * radius) / height) })
  }
  if (chimney) {
    const h = height * 0.42
    m.set(limb([[x, y + height * 0.9, z], [x, y + height + h * 0.6, z], [x + 0.05, y + height + h, z]], [radius * 0.2, radius * 0.13, radius * 0.16], { sides: 10, steps: 6 }), trim)
    m.set(turned([[0, -0.02], [radius * 0.3, 0.1], [radius * 0.12, 0.42], [0, 0.6]], 12), cap, FINISH.plain, { at: [x + 0.05, y + height + h + 0.12, z] })
  }
}
