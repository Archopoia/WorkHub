import type * as THREE from 'three'
import { MOVEMENT, topAt, type Solid, type SolidIndex } from './Mover'

/** How far ahead somebody notices what stands in their way, metres. */
const AHEAD = 1.5
/** Room left between a shoulder and what one walks past. */
const ROOM = 0.08
/** Wider things are walls and houses: one slides along them instead. */
const POST = 1.4

/** Whether somebody whose feet are at `at` runs into it instead of stepping over it or walking below. */
function bars(s: Solid, at: THREE.Vector3): boolean {
  const spare = s.walkable ? MOVEMENT.stepUp - 0.05 : 0.05
  return at.y + MOVEMENT.height >= s.bottom && at.y <= s.top - spare && !(s.relief && at.y > topAt(s, at.x, at.z) - spare)
}

/** Distance from a point to the outline of a solid; negative inside a round one. */
function gapTo(s: Solid, x: number, z: number): number {
  const [ox, oz] = [x - s.x, z - s.z]
  if (!s.half) return Math.hypot(ox, oz) - (s.radius ?? 0)
  const c = Math.cos(s.yaw ?? 0)
  const n = Math.sin(s.yaw ?? 0)
  return Math.hypot(Math.max(0, Math.abs(ox * c - oz * n) - s.half[0]), Math.max(0, Math.abs(ox * n + oz * c) - s.half[1]))
}

/**
 * Bends the way of somebody walking so that they pass beside posts, jars and people instead of into them.
 * (x, z) is where they want to go, as a direction of any length; the result has the same length.
 * `left` is how far they still have to go: what stands behind the goal is no obstacle.
 * They take the side that is nearer, unless there is no room on it. Two people who meet head on both turn
 * to the same hand, and so walk past each other.
 */
export function skirt(solids: SolidIndex, at: THREE.Vector3, x: number, z: number, radius: number, left = Infinity): readonly [number, number] {
  const long = Math.hypot(x, z)
  if (long < 1e-3) return [x, z]
  const [dx, dz] = [x / long, z / long]
  let nearest = Infinity
  let way: { s: Solid; keep: number; right: number } | null = null
  solids.near(at.x, at.z, (s) => {
    const r = s.radius ?? (s.half && Math.max(...s.half) <= POST ? Math.hypot(...s.half) * 0.9 : POST + 1)
    if (r > POST || !bars(s, at)) return
    const [ox, oz] = [s.x - at.x, s.z - at.z]
    const along = ox * dx + oz * dz
    const keep = r + radius + ROOM
    if (along <= 0 || along > Math.min(AHEAD + keep, left) || along >= nearest) return
    // Positive when it stands to the right of the way.
    const right = oz * dx - ox * dz
    if (Math.abs(right) >= keep) return
    nearest = along
    way = { s, keep, right }
  })
  // The compiler does not follow assignments inside a callback.
  const block = way as { s: Solid; keep: number; right: number } | null
  if (!block) return [x, z]
  const { s, keep, right } = block
  /** Room beside it: 1 passes it on its right hand, -1 on its left. */
  const free = (hand: 1 | -1): boolean => {
    const [px, pz] = [s.x - dz * keep * hand, s.z + dx * keep * hand]
    let open = true
    solids.near(px, pz, (o) => {
      if (o !== s && bars(o, at) && gapTo(o, px, pz) < radius + ROOM) open = false
    })
    return open
  }
  const nearer = right < -0.05 ? 1 : -1
  const hand = !free(nearer) && free(nearer === 1 ? -1 : 1) ? -nearer : nearer
  // Along the tangent.
  const [ox, oz] = [s.x - at.x, s.z - at.z]
  const d = Math.hypot(ox, oz)
  const a = Math.asin(Math.min(1, keep / d)) * hand
  const [c, n] = [(Math.cos(a) * long) / d, (Math.sin(a) * long) / d]
  return [ox * c - oz * n, ox * n + oz * c]
}
