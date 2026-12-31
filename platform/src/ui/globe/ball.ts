import type { Turn } from './turn'
import { rows } from './turn'

/** Angle on the ball for one metre of land. The springs, some 745 m out, come to lie 62 degrees from the hub. */
export const PER_METRE = (62 * Math.PI) / 180 / 745

/** Pixels for what is one pixel wide on a ball of radius 400. On small balls lines and things stay large enough to be seen. */
export const unit = (r: number): number => Math.max(0.6, r / 400)

/** How much higher things of the ground stand than they would on a ball of that size. Dunes are seen from far away and must still throw a line against the sky. */
const RELIEF = 0.28

/** The ball on the paper: its middle, its radius in pixels, and how it lies. */
export interface View {
  x: number
  y: number
  r: number
  turn: Turn
}

/** Where a place of the land lies on a ball of radius 1; `up` is its height in metres. */
export function onBall(x: number, z: number, up = 0): [number, number, number] {
  const far = Math.hypot(x, z)
  const angle = far * PER_METRE
  const s = (far > 1e-6 ? Math.sin(angle) / far : PER_METRE) * (1 + up * PER_METRE * RELIEF)
  return [x * s, -z * s, Math.cos(angle) * (1 + up * PER_METRE * RELIEF)]
}

/**
 * Thousands of points of the land, and where they are on the paper right now.
 * Everything that is drawn on the ground is a stretch of this row, so one short loop turns the whole land.
 */
export class Ground {
  private readonly built: number[] = []
  private readonly plots = new Map<string, number>()
  private land = new Float32Array(0)
  /** x and y on the paper and how far the point leans towards us (-1 to 1), three numbers for each point. */
  seen = new Float32Array(0)

  /** Sets a point; returns its number. */
  add(x: number, z: number, up = 0): number {
    this.built.push(...onBall(x, z, up))
    return this.built.length / 3 - 1
  }

  /** The number of a place where a House stands. The same place has the same number every time it is asked for. */
  plot(x: number, z: number): number {
    const name = `${x} ${z}`
    const point = this.plots.get(name) ?? this.add(x, z)
    this.plots.set(name, point)
    return point
  }

  get size(): number {
    return this.built.length / 3
  }

  look({ x, y, r, turn }: View): void {
    if (this.land.length !== this.built.length) {
      this.land = Float32Array.from(this.built)
      this.seen = new Float32Array(this.built.length)
    }
    const { land, seen } = this
    const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0, i = 0] = rows(turn)
    for (let k = 0; k < land.length; k += 3) {
      const px = land[k] ?? 0
      const py = land[k + 1] ?? 0
      const pz = land[k + 2] ?? 0
      seen[k] = x + r * (a * px + b * py + c * pz)
      seen[k + 1] = y - r * (d * px + e * py + f * pz)
      seen[k + 2] = g * px + h * py + i * pz
    }
  }
}
