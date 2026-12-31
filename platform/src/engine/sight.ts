import * as THREE from 'three'
import { clamp, smoothstep } from '@/world/noise'
import { covers, topAt, type Ground, type Solid, type SolidIndex } from './player/Mover'

/** Trunks and posts up to this far from their middle are looked past instead of stopping the eye, metres. */
const THIN = 0.36
/** Things up to this far above the head are looked over, metres. */
const LOW = 0.9
/** Room kept between the eye and a wall, so that no corner of the picture cuts into it; beside the line of sight; and above the sand. */
export const WALL = 0.36
const LINE = 0.1
const SAND = 0.25
/** Room kept beside a trunk, and how long before and after it the eye steps aside. */
const TRUNK = 0.38
const PASSING = 1.2
/** How far to either side things are looked at, metres. */
const BESIDE = 1.6
/** The eye begins to rise this far before it reaches something low, metres. */
const EARLY = 1.2
/** Most it rises for things and for the ground, and most it dips to pass under something, radians. */
const MOST = 0.75
const DUNE = 0.35
const DIP = 0.25

const P = new THREE.Vector3()

/** Shares of a way at which it enters and leaves the solid looked at last. */
const span = { from: 0, to: 1 }

function within(at: number, by: number, low: number, high: number): void {
  if (Math.abs(by) < 1e-6) {
    if (at <= low || at >= high) span.to = -1
    return
  }
  const u = (low - at) / by
  const v = (high - at) / by
  span.from = Math.max(span.from, Math.min(u, v))
  span.to = Math.min(span.to, Math.max(u, v))
}

/**
 * Whether a way over the ground crosses a solid seen from above; `span` says where. Exact rather than in
 * steps, so that the answer changes as evenly as people move. Whoever stands closer than the margin has
 * their back against it: that alone hides nothing.
 */
function crosses(s: Solid, x: number, z: number, dx: number, dz: number, margin: number): boolean {
  span.from = 0
  span.to = 1
  const px = x - s.x
  const pz = z - s.z
  if (s.radius !== undefined) {
    const r = Math.min(s.radius + margin, Math.max(s.radius, Math.hypot(px, pz) - 0.02))
    const l = dx * dx + dz * dz
    const m = px * dx + pz * dz
    const d = m * m - l * (px * px + pz * pz - r * r)
    if (l < 1e-9 || d <= 0) return false
    span.from = Math.max(0, (-m - Math.sqrt(d)) / l)
    span.to = Math.min(1, (-m + Math.sqrt(d)) / l)
  } else {
    const [hx, hz] = s.half ?? [0, 0]
    const c = Math.cos(s.yaw ?? 0)
    const n = Math.sin(s.yaw ?? 0)
    const lx = px * c - pz * n
    const lz = px * n + pz * c
    const m = clamp(Math.max(Math.abs(lx) - hx, Math.abs(lz) - hz) - 0.02, 0, margin)
    within(lx, dx * c - dz * n, -hx - m, hx + m)
    within(lz, dx * n + dz * c, -hz - m, hz + m)
  }
  return span.from < span.to
}

/** Share of the way from `a` to `b` at which it runs into a solid; 1 when it does not. */
function meets(s: Solid, a: THREE.Vector3, b: THREE.Vector3, margin: number): number {
  if (!crosses(s, a.x, a.z, b.x - a.x, b.z - a.z, margin)) return 1
  within(a.y, b.y - a.y, Math.max(s.bottom - margin, Math.min(s.bottom, a.y + 0.02)), Math.min(s.top + margin, Math.max(s.top, a.y - 0.02)))
  return span.from < span.to ? span.from : 1
}

/** How far a point is from a solid, metres; `P` leads there from its nearest side. */
function away(s: Solid, p: THREE.Vector3): number {
  P.set(p.x - s.x, p.y - clamp(p.y, s.bottom, s.top), p.z - s.z)
  if (s.radius !== undefined) {
    const d = Math.hypot(P.x, P.z)
    const over = d > s.radius ? 1 - s.radius / d : 0
    P.x *= over
    P.z *= over
    return P.length()
  }
  const [hx, hz] = s.half ?? [0, 0]
  const c = Math.cos(s.yaw ?? 0)
  const n = Math.sin(s.yaw ?? 0)
  const lx = P.x * c - P.z * n
  const lz = P.x * n + P.z * c
  const ox = lx - clamp(lx, -hx, hx)
  const oz = lz - clamp(lz, -hz, hz)
  P.x = ox * c + oz * n
  P.z = oz * c - ox * n
  return P.length()
}

/** Half its width, seen from above. */
function girth(s: Solid): number {
  return s.radius ?? Math.max(...(s.half ?? [0]))
}

/** What stands around a head and gets between it and an eye behind it. */
export class Sight {
  private readonly walls = new Set<Solid>()
  private readonly trunks = new Set<Solid>()
  private readonly low = new Set<Solid>()
  /** Everything whose top is not level. */
  private readonly slopes = new Set<Solid>()

  constructor(
    private readonly ground: Ground,
    private readonly solids: SolidIndex,
  ) {}

  /**
   * Takes stock of everything within `far` metres behind a head, seen along `yaw`. Somebody who looks up
   * has the eye near the ground: then low things stop it like any other.
   */
  gather(head: THREE.Vector3, yaw: number, far: number, up: boolean): void {
    for (const set of [this.walls, this.trunks, this.low, this.slopes]) set.clear()
    const ux = Math.sin(yaw)
    const uz = -Math.cos(yaw)
    const sort = (s: Solid): void => {
      const x = head.x - s.x
      const z = head.z - s.z
      const along = clamp(x * ux + z * uz, 0, far)
      if (Math.hypot(x - ux * along, z - uz * along) > (s.radius ?? Math.hypot(...(s.half ?? [0]))) + BESIDE) return
      if (girth(s) <= THIN) this.trunks.add(s)
      else if (s.relief) this.slopes.add(s)
      else if (s.top <= head.y + LOW && s.bottom < head.y && !up) this.low.add(s)
      else this.walls.add(s)
    }
    const steps = Math.ceil(far / 3)
    for (let i = 0; i <= steps; i++) {
      const d = (far * i) / steps
      for (const side of [-BESIDE, 0, BESIDE]) this.solids.near(head.x - ux * d - uz * side, head.z - uz * d + ux * side, sort)
    }
    // What carries something higher is a part of a wall.
    for (const s of this.low) {
      for (const w of this.walls) {
        if (w.bottom > s.top + 0.1 || !covers(w, s.x, s.z, 0)) continue
        this.low.delete(s)
        this.walls.add(s)
        break
      }
    }
  }

  /** Share of the way between two points that no wall stands in. */
  clear(a: THREE.Vector3, b: THREE.Vector3, margin = LINE): number {
    let share = 1
    for (const s of this.walls) share = Math.min(share, meets(s, a, b, margin))
    return share
  }

  /** The same for walls, stairs and the ground. */
  free(a: THREE.Vector3, b: THREE.Vector3): number {
    const share = this.clear(a, b)
    const steps = Math.ceil((a.distanceTo(b) * share) / 0.4)
    for (let i = 1; i <= steps; i++) {
      let under = (share * i) / steps
      if (this.above(P.lerpVectors(a, b, under))) continue
      let over = (share * (i - 1)) / steps
      for (let k = 0; k < 6; k++) {
        const mid = (over + under) / 2
        if (this.above(P.lerpVectors(a, b, mid))) over = mid
        else under = mid
      }
      return over
    }
    return share
  }

  /** The same for low things alone: what is too close behind a back to be looked over. */
  freeOfLow(a: THREE.Vector3, b: THREE.Vector3, margin = LINE): number {
    let share = 1
    for (const s of this.low) share = Math.min(share, meets(s, a, b, margin))
    return share
  }

  private above(p: THREE.Vector3): boolean {
    if (p.y < this.ground.heightAt(p.x, p.z) + SAND) return false
    for (const s of this.slopes) if (p.y > s.bottom && covers(s, p.x, p.z, 0) && p.y < topAt(s, p.x, p.z) + SAND) return false
    return true
  }

  /** Moves an eye off the walls it is too close to, as little as possible. */
  keepOff(eye: THREE.Vector3): void {
    for (let i = 0; i < 3; i++) {
      let pushed = false
      for (const set of [this.walls, this.low]) {
        for (const s of set) {
          const depth = WALL - away(s, eye)
          if (depth <= 0 || depth >= WALL) continue
          eye.addScaledVector(P.normalize(), depth)
          pushed = true
        }
      }
      if (!pushed) return
    }
  }

  /**
   * By which angle an eye `far` metres behind a head has to rise to look over low things and the ground,
   * or, where that is below zero, to dip so that it looks under a lintel. `pitch`: how it would look otherwise.
   */
  climb(head: THREE.Vector3, yaw: number, pitch: number, far: number): number {
    const reach = (far + EARLY) * Math.cos(pitch)
    const dx = -Math.sin(yaw) * reach
    const dz = Math.cos(yaw) * reach
    /** Angle to pass a height at a share of the way. What begins beyond the eye counts less and less. */
    const past = (height: number, share: number, begins = share): number => (Math.atan2(height - head.y, Math.max(0.3, share * reach)) + pitch) * clamp((1 - begins) * (1 + far / EARLY), 0, 1)
    let up = 0
    for (const s of this.low) if (crosses(s, head.x, head.z, dx, dz, 0.25)) up = Math.max(up, Math.min(MOST, past(s.top + 0.4, span.from)))
    for (let d = 0.5; d < reach; d += 0.5) {
      const x = head.x + (dx * d) / reach
      const z = head.z + (dz * d) / reach
      up = Math.max(up, Math.min(DUNE, past(this.ground.heightAt(x, z) + 0.5, d / reach)))
      for (const s of this.slopes) if (covers(s, x, z, 0.25)) up = Math.max(up, Math.min(MOST, past(topAt(s, x, z) + 0.4, d / reach)))
    }
    if (up > 0) return up
    let down = 0
    for (const s of this.walls) if (s.bottom > head.y - 0.1 && crosses(s, head.x, head.z, dx, dz, WALL)) down = Math.min(down, past(s.bottom - WALL, Math.min(span.to, far / (far + EARLY)), span.from))
    return down < -DIP ? 0 : down
  }

  /** How much trunks and posts hide of the head for an eye, or nearly touch that eye: 0 when nothing does. */
  clutter(head: THREE.Vector3, eye: THREE.Vector3): number {
    let sum = 0
    const dx = eye.x - head.x
    const dz = eye.z - head.z
    const l = Math.max(1e-6, dx * dx + dz * dz)
    for (const s of this.trunks) {
      const t = clamp(((s.x - head.x) * dx + (s.z - head.z) * dz) / l, 0, 1.12)
      const y = head.y + (eye.y - head.y) * t
      if (y < s.bottom - 0.2 || y > s.top + 0.2) continue
      const off = Math.hypot(head.x + dx * t - s.x, head.z + dz * t - s.z)
      // Close to the head no step aside would help, and it hides little.
      sum += 3 * Math.max(0, 1 - off / (girth(s) + TRUNK)) * smoothstep(0.12, 0.55, t)
    }
    return sum
  }

  /**
   * How far an eye has to step to its right, or left when negative, to pass beside a trunk.
   * `now`: how far it has stepped already; it passes on the side it has begun with. A trunk that crosses
   * the view from one side to the other is let through.
   */
  aside(eye: THREE.Vector3, yaw: number, now: number): number {
    let step = 0
    for (const s of this.trunks) {
      if (eye.y < s.bottom - 0.2 || eye.y > s.top + 0.2) continue
      const x = eye.x - s.x
      const z = eye.z - s.z
      const ahead = Math.abs(x * Math.sin(yaw) - z * Math.cos(yaw))
      if (ahead > PASSING) continue
      const side = x * Math.cos(yaw) + z * Math.sin(yaw)
      const right = Math.abs(now) > 0.05 ? now > 0 : side >= 0
      const wide = girth(s) + TRUNK
      const need = wide * (0.5 + 0.5 * Math.cos((Math.PI * ahead) / PASSING)) - (right ? side : -side)
      if (need > Math.abs(step) && need < 1.2 * wide) step = right ? need : -need
    }
    return step
  }
}
