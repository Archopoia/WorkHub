import { createRng, type Rng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { arcade, dropSlab } from './arches'
import { blend, block, limb, Skin, type Point } from './forms'
import { FINISH, Mason } from './Mason'

export type WallCrown = 'plain' | 'teeth' | 'wave' | 'channel'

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

/**
 * A stretch of town wall along x, front to +z, flat at both ends so that runs can be
 * joined. A `channel` wall carries water in its coping.
 */
export function wallRun(options: WallRunOptions = {}): Prop {
  const { length = 16, height = 4.2, thickness = 1.1, crown = 'teeth', body = PAINT.sand, trim = PAINT.clay, broken = false, seed = 1 } = options
  const rng = createRng(seed)
  const m = new Mason()
  const pale = blend(body, PAINT.bone, 0.6)
  const middle = broken ? rng.range(-0.12, 0.12) * length : 0
  const gap = broken ? Math.min(5.2, length * 0.42) : 0
  const crest = (u: number): number => height + (crown === 'wave' ? 0.42 * Math.cos((u / length) * Math.PI * 2 * Math.max(1, Math.round(length / 8))) : 0)
  const breach = (u: number): number => {
    const d = Math.abs(u - middle) / (gap / 2)
    if (d >= 1) return crest(u)
    const jag = 0.5 + 0.5 * Math.sin(Math.floor(u * 2.3) * 12.9898)
    return Math.min(crest(u), 0.35 + (height - 0.5) * Math.pow(d, 1.7) + jag * 0.5)
  }
  const runs: Array<readonly [number, number]> = broken ? [[-length / 2, middle - gap / 2], [middle + gap / 2, length / 2]] : [[-length / 2, length / 2]]
  if (broken) m.set(arcade({ length, height: breach, foot: -2.5, thickness, batter: 0.7, step: 0.43 }), body, FINISH.ashlar)
  else m.set(arcade({ length, height: crown === 'wave' ? crest : height, foot: -2.5, thickness, batter: 0.7, step: crown === 'wave' ? 0.6 : length }), body, FINISH.ashlar)

  for (const [a, b] of runs) {
    const span = b - a
    if (span < 0.6) continue
    const centre = (a + b) / 2
    m.crate(centre, 0, [span / 2, thickness / 2 + 0.24], height + (crown === 'plain' ? 0.2 : 0.3), { walkable: crown !== 'teeth' })
    coping(m, crown, a, b, thickness, crest, pale, trim)
  }
  if (broken) {
    const steps = Math.ceil(gap / 0.7)
    for (let k = 0; k < steps; k++) {
      const u = middle - gap / 2 + ((k + 0.5) * gap) / steps
      m.crate(u, 0, [gap / steps / 2, thickness / 2 + 0.25], breach(u), { walkable: true })
    }
    rubble(m, rng, middle, gap, thickness, body)
  }
  const fins = Math.max(1, Math.round(length / 5.5))
  for (let i = 0; i < fins; i++) {
    const x = -length / 2 + (length * (i + 0.5)) / fins
    if (broken && Math.abs(x - middle) < gap / 2 + 0.4) continue
    for (const s of [1, -1]) {
      const z = (y: number): number => s * (thickness / 2 + 0.05 + 0.95 * Math.pow(Math.max(0, 1 - y / (height * 0.82)), 1.6))
      m.set(limb([[x, -1.6, z(-0.4) + s * 0.3], [x, 0.1, z(0.1)], [x, height * 0.32, z(height * 0.32)], [x, height * 0.6, z(height * 0.6)], [x, height * 0.84, s * (thickness / 2 - 0.1)]], [0.5, 0.42, 0.33, 0.27, 0.2], { sides: 10, steps: 12, side: [1, 0, 0], flat: 0.8 }), pale, FINISH.plain)
      m.crate(x, s * (thickness / 2 + 0.55), [0.36, 0.45], height * 0.3, {})
    }
  }
  return { object: m.raise('wallRun'), solids: m.solids }
}

function coping(m: Mason, crown: WallCrown, a: number, b: number, thickness: number, crest: (u: number) => number, pale: string, trim: string): void {
  const span = b - a
  const centre = (a + b) / 2
  const over = thickness + 0.36
  if (crown === 'channel') {
    const top = crest(0)
    for (const s of [1, -1]) m.set(arcade({ length: span, height: top + 0.42, foot: top - 0.05, thickness: 0.24 }), pale, FINISH.plain, { at: [centre, 0, s * (thickness / 2 + 0.02)] })
    m.set(arcade({ length: span, height: top + 0.06, foot: top - 0.24, thickness: over }), trim, FINISH.plain, { at: [centre, 0, 0] })
    m.set(arcade({ length: span, height: top + 0.24, foot: top, thickness: thickness - 0.2 }), PAINT.turquoise, FINISH.water, { at: [centre, 0, 0], flat: true })
    return
  }
  const strip = new Skin()
  const n = crown === 'wave' ? Math.ceil(span / 0.6) : 1
  const section: ReadonlyArray<readonly [number, number]> = [
    [thickness / 2 - 0.02, -0.12],
    [over / 2, -0.06],
    [over / 2, 0.1],
    [thickness * 0.3, 0.22],
    [-thickness * 0.3, 0.22],
    [-over / 2, 0.1],
    [-over / 2, -0.06],
    [-thickness / 2 + 0.02, -0.12],
  ]
  const rows = section.map(([z, y]) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const u = a + (span * i) / n
      return [u, crest(u) + y, z] as Point
    }),
  )
  strip.loft(rows)
  for (const [i, facing] of [[0, -1], [n, 1]] as const) {
    const outline = rows.map((r) => r[i] as Point)
    strip.fan(facing === 1 ? outline : outline.slice().reverse())
  }
  m.set(strip.build(0.35), trim)
  if (crown === 'teeth') {
    // Plates like those along the back of some old animal, large and small in turn.
    const count = Math.max(1, Math.round(span / 1.55))
    for (let i = 0; i < count; i++) {
      const u = a + (span * (i + 0.5)) / count
      const big = i % 2 === 0
      m.set(dropSlab((span / count) * (big ? 0.84 : 0.6), big ? 1.95 : 1.15, 0.32), pale, FINISH.plain, { at: [u, crest(u) + 0.05, 0] })
    }
  }
}

/** Blocks that fell out of a breach, on both sides of the wall. */
function rubble(m: Mason, rng: Rng, middle: number, gap: number, thickness: number, body: string): void {
  for (let i = 0; i < 11; i++) {
    const s = i % 2 ? 1 : -1
    const size = rng.range(0.45, 1.05)
    const x = middle + rng.range(-0.55, 0.55) * gap
    const z = s * (thickness / 2 + rng.range(0.5, 2.4))
    const jitter = (range: number): number => rng.range(-range, range)
    m.set(block(size * 1.35, size * 0.8, size, jitter), i % 3 ? body : blend(body, PAINT.bone, 0.4), FINISH.ashlar, { at: [x, -size * 0.3, z], yaw: rng.range(0, 6), pitch: rng.range(-0.3, 0.3), roll: rng.range(-0.3, 0.3) })
    if (size > 0.7) m.post(x, z, size * 0.55, size * 0.45, { walkable: true })
  }
}
