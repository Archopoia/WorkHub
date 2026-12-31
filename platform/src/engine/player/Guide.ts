import { clamp } from '@/world/noise'

export interface Waypoint {
  x: number
  z: number
}

export interface GuideStep {
  /** Direction to walk, world space, length 0..1. */
  x: number
  z: number
  done: boolean
  /** Metres left along the path. */
  left: number
}

/**
 * Walks a path for the player: used when somebody clicks on the ground, asks to follow
 * the road, or when an automated player explores. It steers the same body with the same
 * inputs a person has, never faster.
 */
export class Guide {
  private readonly points: Waypoint[]
  private at = 0
  private stuckTime = 0
  private lastX = Number.NaN
  private lastZ = Number.NaN
  private detour = 0
  private detourSide = 1
  /** How often it came to a stop around the same spot, and where that is. */
  private stops = 0
  private stopX = Number.NaN
  private stopZ = Number.NaN

  constructor(
    points: readonly Waypoint[],
    /** Stops this close to the end, metres. */
    private readonly arrive = 1.2,
  ) {
    this.points = points.slice()
  }

  /** Out of a corner one first has to step back: every second try turns further away. */
  private get wide(): number {
    return Math.min(2, this.stops >> 1)
  }

  get end(): Waypoint {
    return this.points[this.points.length - 1] as Waypoint
  }

  step(x: number, z: number, speed: number, dt: number): GuideStep {
    const pts = this.points
    if (pts.length === 0) return { x: 0, z: 0, done: true, left: 0 }
    const ahead = clamp(speed * 0.45, 1.4, 9)
    while (this.at < pts.length - 1) {
      const p = pts[this.at] as Waypoint
      if (Math.hypot(p.x - x, p.z - z) > ahead) break
      this.at++
    }
    const goal = pts[this.at] as Waypoint
    let left = Math.hypot(goal.x - x, goal.z - z)
    for (let i = this.at + 1; i < pts.length; i++) {
      const a = pts[i - 1] as Waypoint
      const b = pts[i] as Waypoint
      left += Math.hypot(b.x - a.x, b.z - a.z)
    }
    if (left <= this.arrive) return { x: 0, z: 0, done: true, left }

    let dx = goal.x - x
    let dz = goal.z - z
    const d = Math.hypot(dx, dz) || 1
    dx /= d
    dz /= d
    // When something stands in the way, slide around it for a moment.
    const moved = Number.isNaN(this.lastX) ? 1 : Math.hypot(x - this.lastX, z - this.lastZ) / dt
    this.lastX = x
    this.lastZ = z
    this.stuckTime = moved < 0.7 ? this.stuckTime + dt : Math.max(0, this.stuckTime - dt * 2)
    if (this.stuckTime > 0.45) {
      this.stuckTime = 0
      this.stops = Math.hypot(x - this.stopX, z - this.stopZ) < 2.5 ? this.stops + 1 : 0
      if (this.stops === 0) [this.stopX, this.stopZ] = [x, z]
      this.detour = 0.9 + this.wide * 0.5
      this.detourSide = -this.detourSide
    }
    if (this.detour > 0) {
      this.detour -= dt
      const a = this.detourSide * (1.25 + this.wide * 0.6)
      const c = Math.cos(a)
      const s = Math.sin(a)
      const rx = dx * c - dz * s
      dz = dx * s + dz * c
      dx = rx
    }
    const ease = this.at === pts.length - 1 ? clamp(left / Math.max(1.5, speed * 0.55), 0.35, 1) : 1
    return { x: dx * ease, z: dz * ease, done: false, left }
  }
}
