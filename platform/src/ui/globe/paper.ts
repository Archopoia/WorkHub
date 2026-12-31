import type { View } from './ball'
import type { Trail } from './scene'

/**
 * The land as it lies on the paper at this moment, and ways to trace it with the pen. Areas are left
 * open: filling closes them anyway, and `closePath` measures the whole path again each time it is called.
 */
export class Paper {
  constructor(
    readonly c: CanvasRenderingContext2D,
    /** Three numbers for each point of the ground: `Ground.seen`. */
    readonly seen: Float32Array,
    readonly view: View,
    /** Pixels for what is one pixel wide on a ball of radius 400. Lines stay visible on small ones. */
    readonly u: number,
  ) {}

  x(i: number): number {
    return this.seen[i * 3] ?? 0
  }

  y(i: number): number {
    return this.seen[i * 3 + 1] ?? 0
  }

  /** How far a point leans towards us: 1 in the middle of the ball, 0 on its rim, less behind it. */
  z(i: number): number {
    return this.seen[i * 3 + 2] ?? 0
  }

  /** Whether a point is on our side, or stands high enough behind the rim to be seen above it. */
  shows(i: number): boolean {
    if (this.z(i) > 0) return true
    const { x, y, r } = this.view
    return Math.hypot(this.x(i) - x, this.y(i) - y) > r
  }

  /** The place where a point is drawn when it belongs to an area. What the ball hides moves to its rim. */
  private rimmed(i: number): readonly [number, number] {
    const [x, y] = [this.x(i), this.y(i)]
    if (this.shows(i)) return [x, y]
    const { x: cx, y: cy, r } = this.view
    const f = r / (Math.hypot(x - cx, y - cy) || 1)
    return [cx + (x - cx) * f, cy + (y - cy) * f]
  }

  /** Adds an area with soft corners. */
  area(trail: Trail): void {
    const { c } = this
    if (!trail.some((i) => this.z(i) > 0)) return
    const n = trail.length
    let [ax, ay] = this.rimmed(trail[n - 1] ?? 0)
    let [bx, by] = this.rimmed(trail[0] ?? 0)
    c.moveTo((ax + bx) / 2, (ay + by) / 2)
    for (let k = 0; k < n; k++) {
      ;[ax, ay] = [bx, by]
      ;[bx, by] = this.rimmed(trail[(k + 1) % n] ?? 0)
      c.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2)
    }
  }

  /** Adds an area between two lines that run side by side, corners as they are. */
  between(one: Trail, other: Trail, from: number, to: number): void {
    const { c } = this
    for (let k = from; k <= to; k++) {
      const [x, y] = this.rimmed(one[k] ?? 0)
      if (k === from) c.moveTo(x, y)
      else c.lineTo(x, y)
    }
    for (let k = to; k >= from; k--) c.lineTo(...this.rimmed(other[k] ?? 0))
  }

  /** Adds a line, as far as it can be seen. */
  line(trail: Trail, from = 0, to = trail.length - 1): void {
    const { c } = this
    let down = false
    for (let k = from; k <= to; k++) {
      const i = trail[k] ?? 0
      if (!this.shows(i)) {
        down = false
        continue
      }
      if (down) c.lineTo(this.x(i), this.y(i))
      else c.moveTo(this.x(i), this.y(i))
      down = true
    }
  }

  /** Adds a short piece of a line with even steps, from one place on it to another. Places between two points count, those beyond its ends do not. */
  stitch(trail: Trail, from: number, to: number): void {
    const { c, seen } = this
    const [a, b] = [Math.max(0, from), Math.min(trail.length - 1, to)]
    if (b <= a || this.z(trail[Math.floor(a)] ?? 0) < 0.015 || this.z(trail[Math.ceil(b)] ?? 0) < 0.015) return
    const spot = (at: number): readonly [number, number] => {
      const [i, j, t] = [(trail[Math.floor(at)] ?? 0) * 3, (trail[Math.ceil(at)] ?? 0) * 3, at % 1]
      return [(seen[i] ?? 0) * (1 - t) + (seen[j] ?? 0) * t, (seen[i + 1] ?? 0) * (1 - t) + (seen[j + 1] ?? 0) * t]
    }
    c.moveTo(...spot(a))
    for (let k = Math.floor(a) + 1; k < b; k++) c.lineTo(...spot(k))
    c.lineTo(...spot(b))
  }

  /** Adds a line that swings through its points. */
  swing(trail: Trail, from = 0, to = trail.length - 1): void {
    const { c, seen } = this
    let down = false
    for (let k = from; k <= to; k++) {
      const i = (trail[k] ?? 0) * 3
      const x = seen[i] ?? 0
      const y = seen[i + 1] ?? 0
      if ((seen[i + 2] ?? 0) < 0.015) {
        down = false
        continue
      }
      if (!down) c.moveTo(x, y)
      else if (k === to) c.lineTo(x, y)
      else {
        const j = (trail[k + 1] ?? 0) * 3
        c.quadraticCurveTo(x, y, (x + (seen[j] ?? 0)) / 2, (y + (seen[j + 1] ?? 0)) / 2)
      }
      down = true
    }
  }
}
