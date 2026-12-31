import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { blend, limb, lump, Skin, type Point } from './forms'
import type { Finish, Mason } from './Mason'

/** Green things that belong to a building: shrubs in bowls, trees on terraces, hanging vines. */

const LEAVES: Finish = { pattern: 'leaf', scale: 0.55, hatch: 0.7, line: 0.55 }

/** Greens for one garden, picked by a number. */
export function green(k: number): string {
  const pots = [PAINT.moss, PAINT.leaf, PAINT.jade, PAINT.olive]
  return pots[((k % pots.length) + pots.length) % pots.length] as string
}

/** A round shrub sitting on its foot. */
export function shrub(m: Mason, at: Point, size: number, color: string, seed: number): void {
  m.set(lump([size, size * 0.86, size], seed, { sides: 14, rows: 7, bumps: 0.05, flatFoot: true, puffs: 6 }), color, LEAVES, { at: [at[0], at[1] + size * 0.3, at[2]], yaw: seed })
}

/** A leaning tree whose crown floats in flat cushions. */
export function tree(m: Mason, at: Point, height: number, color: string, seed: number): void {
  const rng = createRng(seed)
  const lean = rng.range(0, Math.PI * 2)
  const off = (t: number, d: number): Point => [at[0] + Math.sin(lean + t) * d, at[1] + height * t, at[2] + Math.cos(lean + t) * d]
  const thick = 0.045 * height + 0.04
  m.set(limb([off(-0.06, 0), off(0.3, height * 0.1), off(0.62, height * 0.05), off(0.92, height * 0.14)], [thick * 1.5, thick, thick * 0.8, thick * 0.5], { sides: 7, steps: 10 }), PAINT.bark)
  const crowns = [[0.96, 0.4, 0], [0.74, 0.32, 2.2], [0.62, 0.26, 4.4]] as const
  for (const [i, [t, r, turn]] of crowns.entries()) {
    const [x, y, z] = off(t, height * 0.12)
    const d = i ? height * 0.24 : 0
    const at2: Point = [x + Math.sin(turn + seed) * d, y, z + Math.cos(turn + seed) * d]
    if (i) m.set(limb([off(t - 0.2, height * 0.07), at2], [thick * 0.6, thick * 0.4], { sides: 5, steps: 4 }), PAINT.bark)
    m.set(lump([r * height, r * height * 0.42, r * height], seed + i, { sides: 18, rows: 7, bumps: 0.05, puffs: 6 }), i === 1 ? blend(color, PAINT.leaf, 0.5) : color, LEAVES, { at: at2, yaw: seed + i })
    // People pass under a crown, the view goes around it.
    const [low, top] = [Math.max(y - r * height * 0.36, at[1] + 2.95), y + r * height * 0.36]
    if (top - low > 0.25) m.post(at2[0], at2[2], r * height * 0.88, top, { bottom: low })
  }
}

/** A stem with folded leaves hanging over an edge. */
export function vine(m: Mason, at: Point, length: number, color: string, seed: number): void {
  const [x, y, z] = at
  const s = Math.sin(seed * 2.7)
  const sway = (t: number): Point => [x + 0.14 * s * Math.sin(t * 4), y + 0.08 - (length + 0.08) * t, z + 0.08 * Math.sin(t * 3 + seed)]
  m.set(limb([sway(0), sway(0.5), sway(1)], [0.05, 0.03], { sides: 5, steps: 5 }), color, LEAVES)
  const skin = new Skin()
  const leaves = Math.max(3, Math.round(length / 0.2))
  for (let k = 0; k < leaves; k++) {
    const t = (k + 0.4) / leaves
    const [lx, ly, lz] = sway(t)
    const turn = seed + k * 2.4
    const size = 0.25 * (1 - 0.4 * t)
    const put = (out: number, up: number, off: number): Point => [lx + (Math.sin(turn) * out + Math.cos(turn) * off) * size, ly + up * size, lz + (Math.cos(turn) * out - Math.sin(turn) * off) * size]
    const [root, tip, left, right] = [put(0, 0, 0), put(1.5, -1.5, 0), put(0.75, -0.5, -0.5), put(0.75, -0.5, 0.5)]
    skin.part = k
    skin.tint(k % 3 ? '#ffffff' : blend('#ffffff', PAINT.lemon, 0.35))
    skin.quad(root, right, tip, left)
    skin.quad(left, tip, right, root)
  }
  m.set(skin.build(0.2), color, LEAVES)
}
