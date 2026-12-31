import { clamp, smoothstep } from './noise'

/**
 * How alive the land is, texel by texel. Recruiters' springs raise the goal; the land
 * then grows towards it in front of the player's eyes.
 */
export const LIFE_SIZE = 512
/** Metres covered by the field, centred on the hub. */
export const LIFE_EXTENT = 2048

export type LifeChannel = 0 | 1 | 2 | 3
export const GRASS: LifeChannel = 0
export const DAMP: LifeChannel = 1
export const BLOOM: LifeChannel = 2
export const PAVED: LifeChannel = 3

export class LifeField {
  readonly now = new Uint8Array(LIFE_SIZE * LIFE_SIZE * 4)
  private readonly goal = new Uint8Array(LIFE_SIZE * LIFE_SIZE * 4)
  private readonly exact = new Float32Array(LIFE_SIZE * LIFE_SIZE * 4)
  /** Texel box still growing: x0, z0, x1, z1. */
  private box: [number, number, number, number] | null = null

  /** Value in 0..1 at a world position. */
  at(x: number, z: number, channel: LifeChannel = GRASS): number {
    const u = clamp((x / LIFE_EXTENT + 0.5) * LIFE_SIZE - 0.5, 0, LIFE_SIZE - 1.001)
    const v = clamp((z / LIFE_EXTENT + 0.5) * LIFE_SIZE - 0.5, 0, LIFE_SIZE - 1.001)
    const i = u | 0
    const j = v | 0
    const fx = u - i
    const fz = v - j
    const k = (j * LIFE_SIZE + i) * 4 + channel
    const n = this.now
    const a = n[k] as number
    const b = n[k + 4] as number
    const c = n[k + LIFE_SIZE * 4] as number
    const d = n[k + LIFE_SIZE * 4 + 4] as number
    return (a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz) / 255
  }

  /** Raises the goal around a point; the edge is soft over `falloff` metres. */
  bloomAt(x: number, z: number, radius: number, falloff: number, levels: Partial<Record<LifeChannel, number>>): void {
    this.brush(x - radius - falloff, z - radius - falloff, x + radius + falloff, z + radius + falloff, (px, pz) => 1 - smoothstep(radius, radius + falloff, Math.hypot(px - x, pz - z)), levels)
  }

  /** Raises the goal along a path. */
  bloomAlong(points: ReadonlyArray<readonly [number, number]>, width: number, falloff: number, levels: Partial<Record<LifeChannel, number>>): void {
    const reach = width + falloff
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1] as readonly [number, number]
      const [bx, bz] = points[i] as readonly [number, number]
      const dx = bx - ax
      const dz = bz - az
      const l2 = dx * dx + dz * dz || 1
      this.brush(
        Math.min(ax, bx) - reach,
        Math.min(az, bz) - reach,
        Math.max(ax, bx) + reach,
        Math.max(az, bz) + reach,
        (px, pz) => {
          const t = clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1)
          return 1 - smoothstep(width, reach, Math.hypot(px - ax - dx * t, pz - az - dz * t))
        },
        levels,
      )
    }
  }

  /** Grows towards the goal. Returns true while something changed. */
  advance(dt: number, perSecond = 0.35): boolean {
    if (!this.box) return false
    const [x0, z0, x1, z1] = this.box
    const step = perSecond * 255 * dt
    let busy = false
    for (let j = z0; j <= z1; j++) {
      let k = (j * LIFE_SIZE + x0) * 4
      for (let i = x0; i <= x1; i++) {
        for (let c = 0; c < 4; c++, k++) {
          const g = this.goal[k] as number
          const e = this.exact[k] as number
          if (e === g) continue
          const n = g > e ? Math.min(g, e + step) : Math.max(g, e - step)
          this.exact[k] = n
          this.now[k] = Math.round(n)
          busy = true
        }
      }
    }
    if (!busy) this.box = null
    return true
  }

  /** Jumps to the goal, for loading a world that already grew. */
  settle(): void {
    this.now.set(this.goal)
    this.exact.set(this.goal)
    this.box = null
  }

  private brush(x0: number, z0: number, x1: number, z1: number, shape: (x: number, z: number) => number, levels: Partial<Record<LifeChannel, number>>): void {
    const cell = LIFE_EXTENT / LIFE_SIZE
    const toIndex = (v: number): number => Math.round((v / LIFE_EXTENT + 0.5) * LIFE_SIZE - 0.5)
    const i0 = clamp(toIndex(x0), 0, LIFE_SIZE - 1)
    const i1 = clamp(toIndex(x1), 0, LIFE_SIZE - 1)
    const j0 = clamp(toIndex(z0), 0, LIFE_SIZE - 1)
    const j1 = clamp(toIndex(z1), 0, LIFE_SIZE - 1)
    const entries = Object.entries(levels).map(([c, v]) => [Number(c), v as number] as const)
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const w = shape((i + 0.5 - LIFE_SIZE / 2) * cell, (j + 0.5 - LIFE_SIZE / 2) * cell)
        if (w <= 0) continue
        for (const [c, v] of entries) {
          const k = (j * LIFE_SIZE + i) * 4 + c
          this.goal[k] = Math.max(this.goal[k] as number, Math.round(clamp(w * v, 0, 1) * 255))
        }
      }
    }
    const b = this.box
    this.box = b ? [Math.min(b[0], i0), Math.min(b[1], j0), Math.max(b[2], i1), Math.max(b[3], j1)] : [i0, j0, i1, j1]
  }
}
