import type * as THREE from 'three'

/** Turning the corners of soft-bodied animals (front +z, up +y) and their surface directions. */

/** Around an axis across the body at (y, z); positive tips the front down. */
export function pitch(p: THREE.Vector3, n: THREE.Vector3, y: number, z: number, angle: number): void {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const dy = p.y - y
  const dz = p.z - z
  p.y = y + dy * c - dz * s
  p.z = z + dy * s + dz * c
  tip(n, angle)
}

/** The same turn for a surface direction alone. */
export function tip(n: THREE.Vector3, angle: number): void {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const { y, z } = n
  n.y = y * c - z * s
  n.z = y * s + z * c
}

/** Around an upright axis at (x, z); positive turns the front to +x. */
export function yaw(p: THREE.Vector3, n: THREE.Vector3, x: number, z: number, angle: number): void {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const dx = p.x - x
  const dz = p.z - z
  p.x = x + dx * c + dz * s
  p.z = z - dx * s + dz * c
  const nx = n.x
  n.x = nx * c + n.z * s
  n.z = -nx * s + n.z * c
}

/** Around an axis along the body at (x, y): ears, wings, a body that rolls. */
export function roll(p: THREE.Vector3, n: THREE.Vector3, x: number, y: number, angle: number): void {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const dx = p.x - x
  const dy = p.y - y
  p.x = x + dx * c - dy * s
  p.y = y + dx * s + dy * c
  const nx = n.x
  n.x = nx * c - n.y * s
  n.y = nx * s + n.y * c
}

/** Shrinks a piece towards a point: 0 lets it vanish there, 1 leaves it as it is. */
export function shrink(p: THREE.Vector3, x: number, y: number, z: number, k: number): void {
  p.x = x + (p.x - x) * k
  p.y = y + (p.y - y) * k
  p.z = z + (p.z - z) * k
}
