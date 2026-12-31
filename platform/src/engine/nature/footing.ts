import type * as THREE from 'three'
import { toWorld } from '@/engine/kit/prop'
import type { Solid } from '@/engine/player/Mover'

/**
 * Outline of a rock, read off its own triangles: how far it reaches in every direction at a few
 * heights. With it the way is blocked exactly where the stone comes out of the ground.
 */
export interface Footing {
  /** Directions, evenly spread around the axis; the first one looks along +z. */
  sides: number
  /** Heights above the foot, lowest first. */
  levels: readonly number[]
  /** Metres from the axis, level after level. */
  reach: Float32Array
  /** Height up to which it blocks. */
  top: number
}

/** Where a rock stands, and its scale across and upwards. */
export interface Place {
  x: number
  y: number
  z: number
  yaw: number
  wide: number
  tall: number
}

/** Stone this high above the ground can no longer be stepped over. */
const KNEE = 0.5
/** Metres a wall is thick at least; behind them all lies one circle that fills the middle. */
const THIN = 1.2

/** Reads the outline of a closed shape that stands on y = 0 around its own axis. */
export function footing(geometry: THREE.BufferGeometry, sides: number, levels: readonly number[], top: number): Footing {
  const p = geometry.getAttribute('position') as THREE.BufferAttribute
  const index = geometry.getIndex()
  const count = index ? index.count : p.count
  const at = (i: number): number => (index ? index.getX(i) : i)
  const reach = new Float32Array(levels.length * sides)
  const cut = [0, 0, 0, 0] as [number, number, number, number]
  for (let i = 0; i < count; i += 3) {
    for (const [k, y] of levels.entries()) {
      // The line in which the level cuts the triangle.
      let ends = 0
      for (let e = 0; e < 3; e++) {
        const a = at(i + e)
        const b = at(i + ((e + 1) % 3))
        const above = p.getY(a) - y
        const below = p.getY(b) - y
        if (above < 0 === below < 0) continue
        const t = above / (above - below)
        cut[ends * 2] = p.getX(a) + (p.getX(b) - p.getX(a)) * t
        cut[ends * 2 + 1] = p.getZ(a) + (p.getZ(b) - p.getZ(a)) * t
        ends++
      }
      if (ends < 2) continue
      const [x, z] = cut
      const dx = cut[2] - x
      const dz = cut[3] - z
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * Math.PI * 2
        const ux = Math.sin(a)
        const uz = Math.cos(a)
        const cross = ux * dz - uz * dx
        if (Math.abs(cross) < 1e-9) continue
        const share = (z * ux - x * uz) / -cross
        const far = (x * dz - z * dx) / cross
        if (share < 0 || share > 1 || far <= (reach[k * sides + s] as number)) continue
        reach[k * sides + s] = far
      }
    }
  }
  return { sides, levels, reach, top }
}

/** How far the rock reaches in one direction at a height between its levels. */
function reachAt(f: Footing, side: number, height: number): number {
  const { levels, sides, reach } = f
  let k = 0
  while (k < levels.length - 2 && height > (levels[k + 1] as number)) k++
  const low = levels[k] as number
  const high = levels[k + 1] as number
  const t = Math.min(1, Math.max(0, (height - low) / (high - low)))
  const a = reach[k * sides + side] as number
  const b = reach[(k + 1) * sides + side] as number
  return a + (b - a) * t
}

/** Walls along the line where a rock, set into uneven ground, comes out of it, and a circle that fills it. */
export function walls(f: Footing, place: Place, land: { heightAt(x: number, z: number): number }): Solid[] {
  const { sides, reach, top } = f
  const { x, y, z, yaw, wide, tall } = place
  const bottom = y - 6
  const roof = y + top * tall
  /** Metres from the axis to the edge, and the edge itself relative to the axis. */
  const far: number[] = []
  const foot: Array<readonly [number, number]> = []
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * Math.PI * 2
    const [ux, uz] = toWorld(0, 0, yaw, Math.sin(a), Math.cos(a))
    let r = 0
    for (let k = s; k < reach.length; k += sides) r = Math.max(r, (reach[k] as number) * wide)
    // Walk in from outside until the stone stands knee-high over the sand.
    const step = Math.max(0.2, r * 0.01)
    while (r > step && r > reachAt(f, s, (land.heightAt(x + ux * r, z + uz * r) + KNEE - y) / tall) * wide) r -= step
    far.push(r)
    foot.push([ux * r, uz * r])
  }
  /** Whether a point, relative to the axis, lies under the rock. */
  const covered = (px: number, pz: number): boolean => {
    const turn = (Math.atan2(px, pz) - yaw) / (Math.PI * 2)
    const s = (turn - Math.floor(turn)) * sides
    const a = far[Math.floor(s) % sides] as number
    const b = far[(Math.floor(s) + 1) % sides] as number
    return Math.hypot(px, pz) <= a + (b - a) * (s % 1)
  }
  const inner = Math.min(...far)
  const solids: Solid[] = [{ x, z, radius: inner, bottom, top: roof }]
  foot.forEach(([ax, az], s) => {
    const [bx, bz] = foot[(s + 1) % sides] as readonly [number, number]
    const length = Math.hypot(bx - ax, bz - az)
    if (length < 0.05) return
    const mx = (ax + bx) / 2
    const mz = (az + bz) / 2
    // Along the edge, and across it towards the axis.
    const ex = (bx - ax) / length
    const ez = (bz - az) / length
    const side = mx * ez - mz * ex > 0 ? 1 : -1
    const ix = -ez * side
    const iz = ex * side
    // As thick as it may be without coming out on the other side, so that no gap is left behind it.
    let thick = Math.abs(mx * ez - mz * ex)
    while (thick > THIN && !(covered(ax + ix * thick, az + iz * thick) && covered(bx + ix * thick, bz + iz * thick))) thick *= 0.75
    thick = Math.max(THIN, thick)
    solids.push({ x: x + mx + (ix * thick) / 2, z: z + mz + (iz * thick) / 2, half: [length / 2, thick / 2], yaw: Math.atan2(-ez, ex), bottom, top: roof })
  })
  return solids
}
