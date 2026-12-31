import { createRng, type Rng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { arcade, beam } from './arches'
import { looseStone } from './fittings'
import { blend, limb, lump, revolve, type Point } from './forms'
import { jar, jarEnd, type JarEnd } from './jars'
import { FINISH, Mason } from './Mason'

/** What runs along the top of a wall: nothing, a row of jars, a wave, or water. */
export type WallCrown = 'plain' | 'teeth' | 'wave' | 'channel'

/** Size, crown and state of a stretch of wall. */
export interface WallRunOptions {
  length?: number
  height?: number
  thickness?: number
  crown?: WallCrown
  body?: string
  trim?: string
  /** Has a breach that people can climb through. */
  broken?: boolean
  seed?: number
}

/** Extra thickness of the wall at the ground. */
const BATTER = 0.7

/**
 * A stretch of town wall along x, front to +z, built from all the jars that did not survive the
 * way to the well: their mouths and bottoms look out on both sides, and some of them have found
 * tenants. A round pier closes each end, and where runs meet, also at an angle, their piers melt
 * into one. A `channel` wall carries water in its coping.
 */
export function wallRun(options: WallRunOptions = {}): Prop {
  const { length = 16, height = 4.2, thickness = 1.1, crown = 'teeth', body = PAINT.sand, trim = PAINT.clay, broken = false, seed = 1 } = options
  const rng = createRng(seed)
  const m = new Mason()
  const pale = blend(body, PAINT.bone, 0.6)
  const clays = [trim, blend(trim, PAINT.bone, 0.45), blend(trim, PAINT.terracotta, 0.6), pale]
  const clay = (i: number): string => clays[i % clays.length] as string
  const middle = broken ? rng.range(-0.12, 0.12) * length : 0
  const gap = broken ? Math.min(5.2, length * 0.42) : 0
  const crest = (u: number): number => height + (crown === 'wave' ? 0.42 * Math.cos((u / length) * Math.PI * 2 * Math.max(1, Math.round(length / 8))) : 0)
  const breach = (u: number): number => {
    const d = Math.abs(u - middle) / (gap / 2)
    if (d >= 1) return crest(u)
    const jag = 0.5 + 0.5 * Math.sin(Math.floor(u * 2.3) * 12.9898)
    return Math.min(crest(u), 0.28 + (height - 0.45) * Math.pow(d, 1.9) + jag * 0.55 * Math.min(1, d * 2))
  }
  const whole = (u: number, room: number): boolean => !broken || Math.abs(u - middle) > gap / 2 + room
  const runs: Array<readonly [number, number]> = broken ? [[-length / 2, middle - gap / 2], [middle + gap / 2, length / 2]] : [[-length / 2, length / 2]]
  const course = 0.43
  const step = broken ? course : crown === 'wave' ? 0.6 : length
  m.set(arcade({ length, height: broken ? breach : crown === 'wave' ? crest : height, foot: -2.5, thickness, batter: BATTER, step }), body, FINISH.earth)

  const pierRadius = thickness * 0.95
  for (const [a, b] of runs) {
    const span = b - a
    if (span < 0.6) continue
    m.crate((a + b) / 2, 0, [span / 2, thickness / 2 + 0.24], height + (crown === 'plain' ? 0.2 : 0.3), { walkable: crown !== 'teeth' })
    // The part of the top between the piers.
    const from = a === -length / 2 ? a + pierRadius : a
    const to = b === length / 2 ? b - pierRadius : b
    if (crown === 'channel') {
      channel(m, from, to, height, thickness, pale, trim)
      continue
    }
    coping(m, a, b, thickness, crest, crown === 'wave', trim)
    if (crown !== 'teeth') continue
    // Jars on parade; now and then one has had enough and lies down.
    const count = Math.max(1, Math.round((to - from) / 1.35))
    const tired = count > 5 ? rng.int(2, count - 3) : -1
    for (let i = 0; i < count; i++) {
      const u = from + ((to - from) * (i + 0.5)) / count
      const tall = i % 2 ? 1.05 : 1.62
      const look = { shape: i % 2 ? 1 : i % 4 ? 2 : 0, color: clay(i + seed), glaze: i % 5 === 3 ? PAINT.turquoise : clay(i + seed + 1), yaw: i }
      if (i === tired) jar(m, [u - 0.45, height + 0.2 + 0.4 * 1.05, 0.1], 1.05, { ...look, shape: 1, yaw: 0.2, tilt: [0, -Math.PI / 2] })
      else jar(m, [u, height + 0.18, 0], tall, look)
    }
  }
  if (broken) {
    const pieces = Math.ceil(length / course)
    const long = length / pieces
    for (let k = 0; k < pieces; k++) {
      const a = -length / 2 + long * k
      if (Math.abs(a + long / 2 - middle) > gap / 2) continue
      m.crate(a + long / 2, 0, [long / 2, thickness / 2 + 0.25], (breach(a) + breach(a + long)) / 2, { walkable: true })
    }
    for (let i = 0; i < 9; i++) looseStone(m, rng, middle + rng.range(-0.55, 0.55) * gap, (i % 2 ? 1 : -1) * (thickness / 2 + rng.range(0.6, 2.2)), rng.range(0.26, 0.62), i % 3 ? body : pale)
    fallenJars(m, rng, middle, gap, thickness, clay)
  }

  const mounds = Math.max(1, Math.round(length / 6))
  const moundAt = Array.from({ length: mounds }, (_, i) => -length / 2 + (length * (i + 0.5)) / mounds).filter((x) => whole(x, 0.8))
  for (const x of moundAt) {
    for (const s of [1, -1]) {
      const z = s * (thickness / 2 + 0.2)
      m.set(limb([[x, -1.6, z * 1.1], [x, 0.1, z * 1.1], [x, height * 0.26, z], [x, height * 0.5, z * 0.72], [x, height * 0.6, z * 0.4]], [1, 0.92, 0.74, 0.56, 0.3], { sides: 12, steps: 9, side: [1, 0, 0], flat: 1.1 }), pale)
      m.post(x, z, 0.78, height * 0.3)
    }
  }

  // Two rows of jars in the wall, on both faces.
  const top = crown === 'wave' ? height + 0.42 : height
  const slope = Math.atan(BATTER / 2 / top)
  const upper = Math.max(2, Math.round(length / 1.3))
  const ends: readonly JarEnd[] = ['bottom', 'mouth', 'bottom', 'lid', 'bottom', 'mouth', 'plant', 'bottom']
  const guest = Math.floor(upper * rng.range(0.3, 0.7))
  for (const face of [1, -1] as const) {
    const bed = (u: number, y: number, r: number, end: JarEnd, k: number): void =>
      jarEnd(m, [u, y, face * (thickness / 2 + (BATTER / 2) * Math.max(0, 1 - y / top))], r, end, clay(k), { yaw: face === 1 ? 0 : Math.PI, slope })
    for (let i = 0; i < upper; i++) {
      const u = -length / 2 + (length * (i + 0.5)) / upper
      if (Math.abs(u) > length / 2 - 1 || !whole(u, 0.5)) continue
      const y = crest(u) - height * 0.27
      const home = face === 1 && i === guest
      bed(u, y, 0.44, home ? 'mouth' : rng.pick(ends), i + seed)
      if (home) owl(m, [u, y - 0.34, thickness / 2 + 0.2])
    }
    for (let i = 1; i < upper; i++) {
      const u = -length / 2 + (length * i) / upper
      if (height < 3 || Math.abs(u) > length / 2 - 1 || !whole(u, 0.4) || moundAt.some((x) => Math.abs(x - u) < 0.85) || rng.next() < 0.25) continue
      bed(u, height * 0.5, 0.29, rng.next() < 0.6 ? 'bottom' : 'mouth', i + seed + 2)
    }
  }

  // The pier on the left is a little larger, so that it swallows the right one of the run beside it.
  for (const s of [-1, 1]) pier(m, (s * length) / 2, pierRadius + (s < 0 ? 0.06 : 0), height + (s < 0 ? 0.06 : 0), { color: pale, trim, pool: crown === 'channel' })
  return { object: m.raise('wallRun'), solids: m.solids }
}

/** A round pier with a cap that carries a great jar with a glazed shoulder, or a brimming basin in the course of a channel. */
function pier(m: Mason, x: number, r: number, top: number, { color, trim, pool }: { color: string; trim: string; pool: boolean }): void {
  const at: Point = [x, 0, 0]
  const cap = top + (pool ? 0.22 : 0.44)
  m.set(revolve([[r * 1.35, -2.5], [r * 1.24, 0], [r * 1.02, top * 0.45], [r * 0.96, cap - 0.3], [r * 0.6, cap - 0.3]], { sides: 20, angle: 0.8 }), color, FINISH.earth, { at })
  m.post(x, 0, r * 1.14, cap, { walkable: pool })
  if (pool) {
    m.set(revolve([[r * 0.8, top - 0.3], [r * 1.12, top - 0.02], [r * 1.24, top + 0.16], [r * 1.24, top + 0.22], [r * 1.08, top + 0.24]], { sides: 24 }), trim, FINISH.plain, { at })
    m.set(revolve([[r * 1.1, top + 0.23], [0, top + 0.23]], { sides: 24 }), PAINT.turquoise, FINISH.water, { at, flat: true })
    return
  }
  m.set(revolve([[r * 0.8, cap - 0.32], [r * 1.12, cap - 0.28], [r * 1.12, cap - 0.06], [r * 0.9, cap], [0, cap]], { sides: 20 }), trim, FINISH.plain, { at })
  jar(m, [x, cap, 0], r * 1.75, { shape: 1, color: blend(trim, PAINT.terracotta, 0.45), glaze: PAINT.turquoise })
}

/** A trough along the top with running water in it. */
function channel(m: Mason, a: number, b: number, top: number, thickness: number, pale: string, trim: string): void {
  const length = b - a
  const at: Point = [(a + b) / 2, 0, 0]
  for (const s of [1, -1]) m.set(arcade({ length, height: top + 0.42, foot: top, thickness: 0.24 }), pale, FINISH.plain, { at: [at[0], 0, s * (thickness / 2 + 0.02)] })
  m.set(arcade({ length: length + 0.02, height: top + 0.06, foot: top - 0.24, thickness: thickness + 0.36 }), trim, FINISH.plain, { at })
  m.set(arcade({ length: length + 0.3, height: top + 0.24, foot: top, thickness: thickness - 0.2 }), PAINT.turquoise, FINISH.water, { at, flat: true })
}

/** Stones that shed the rain from the top. */
function coping(m: Mason, a: number, b: number, thickness: number, crest: (u: number) => number, wavy: boolean, trim: string): void {
  const span = b - a
  const centre = (a + b) / 2
  const over = thickness / 2 + 0.18
  const half = thickness / 2
  const section = [[half - 0.02, -0.12], [over, -0.06], [over, 0.1], [half * 0.6, 0.22], [-half * 0.6, 0.22], [-over, 0.1], [-over, -0.06], [-half + 0.02, -0.12]] as const
  // A hair longer than the wall, or both ends would flicker.
  m.set(beam(section, { length: span + 0.02, step: wavy ? 0.6 : span + 0.02, lift: (u) => crest(centre + u) }), trim, FINISH.plain, { at: [centre, 0, 0] })
}

/** What rolled out of the breach. */
function fallenJars(m: Mason, rng: Rng, middle: number, gap: number, thickness: number, clay: (i: number) => string): void {
  for (let i = 0; i < 4; i++) {
    const s = i % 2 ? 1 : -1
    const x = middle + rng.range(-0.45, 0.45) * gap
    const z = s * (thickness / 2 + rng.range(1.4, 3))
    const size = rng.range(0.8, 1.3)
    const yaw = rng.range(0, Math.PI * 2)
    jar(m, [x, size * 0.2, z], size, { shape: i, color: clay(i), glaze: clay(i + 1), yaw, tilt: [Math.PI / 2 - 0.16, 0] })
    const reach = size * 0.45
    m.post(x + Math.sin(yaw) * reach, z + Math.cos(yaw) * reach, size * 0.36, size * 0.5, { walkable: true })
  }
}

/** A small owl that has moved into a jar and watches the road. */
function owl(m: Mason, at: Point): void {
  const feathers = blend(PAINT.wood, PAINT.bone, 0.3)
  const put = (size: Point, spot: Point, color: string, sides = 9): void => m.set(lump(size, 1, { sides, rows: 5, bumps: 0 }), color, FINISH.plain, { at: [at[0] + spot[0], at[1] + spot[1], at[2] + spot[2]] })
  put([0.19, 0.26, 0.16], [0, 0.2, 0], feathers)
  put([0.2, 0.16, 0.16], [0, 0.46, 0.02], feathers)
  put([0.12, 0.18, 0.05], [0, 0.18, 0.14], PAINT.bone)
  for (const s of [1, -1]) {
    put([0.09, 0.09, 0.04], [s * 0.085, 0.47, 0.155], PAINT.bone, 8)
    put([0.045, 0.045, 0.03], [s * 0.085, 0.47, 0.19], PAINT.night, 7)
    put([0.04, 0.08, 0.03], [s * 0.15, 0.61, 0.03], feathers, 5)
  }
  put([0.025, 0.05, 0.04], [0, 0.41, 0.18], PAINT.gold, 5)
}
