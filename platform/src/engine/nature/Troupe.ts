import * as THREE from 'three'
import type { World } from '@/engine/World'

/** What small animals know of the land: its height, what stands in the way, and where it is alive. */
export type Habitat = Pick<World, 'heightAt' | 'solids' | 'life'>

/**
 * Moves one corner of an animal in its own space (front +z, up +y). `p` and the surface
 * direction `n` are changed in place; `part` tells which piece of the body the corner is on.
 */
export type Bend = (p: THREE.Vector3, n: THREE.Vector3, part: number) => void

/** Room for the ink identities of one animal. */
const PARTS = 32

/**
 * A handful of animals of one kind drawn as a single mesh. Their corners are moved by hand
 * every frame, which gives soft bodies, beating wings and trailing ribbons without a skeleton.
 */
export class Troupe {
  readonly mesh: THREE.Mesh
  private readonly rest: { position: Float32Array; normal: Float32Array; part: Float32Array; corners: number }
  private readonly position: THREE.BufferAttribute
  private readonly normal: THREE.BufferAttribute
  private readonly shown: Uint8Array
  private changed = false
  private readonly p = new THREE.Vector3()
  private readonly n = new THREE.Vector3()

  /** `tints` colour whatever the template leaves white, one per animal, repeated. */
  constructor(template: THREE.BufferGeometry, count: number, material: THREE.Material, tints: readonly THREE.Color[] = []) {
    const g = template.index ? template : template.clone().setIndex(Array.from({ length: template.getAttribute('position').count }, (_, i) => i))
    const array = (name: string): Float32Array => (g.getAttribute(name) as THREE.BufferAttribute).array as Float32Array
    const corners = g.getAttribute('position').count
    this.rest = { position: array('position').slice(), normal: array('normal').slice(), part: array('part').slice(), corners }
    const color = new Float32Array(corners * count * 3)
    const part = new Float32Array(corners * count)
    const index: number[] = []
    const triangles = (g.index as THREE.BufferAttribute).array
    const own = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const tint = tints[i % Math.max(1, tints.length)]
      for (let c = 0; c < corners; c++) {
        own.fromArray(array('color'), c * 3)
        if (tint && Math.min(own.r, own.g, own.b) > 0.98) own.copy(tint)
        own.toArray(color, (i * corners + c) * 3)
        part[i * corners + c] = (this.rest.part[c] as number) + i * PARTS
      }
      for (const t of triangles) index.push(t + i * corners)
    }
    const geometry = new THREE.BufferGeometry()
    this.position = new THREE.BufferAttribute(new Float32Array(corners * count * 3), 3).setUsage(THREE.DynamicDrawUsage)
    this.normal = new THREE.BufferAttribute(new Float32Array(corners * count * 3), 3).setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute('position', this.position)
    geometry.setAttribute('normal', this.normal)
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3))
    geometry.setAttribute('part', new THREE.BufferAttribute(part, 1))
    geometry.setIndex(index)
    this.mesh = new THREE.Mesh(geometry, material)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    this.shown = new Uint8Array(count)
    template.dispose()
  }

  /** Draws animal i at a place (moved, turned, scaled evenly), every corner bent first. */
  pose(i: number, place: THREE.Matrix4, bend: Bend): void {
    const { p, n } = this
    const { position, normal, part, corners } = this.rest
    const to = this.position.array as Float32Array
    const out = this.normal.array as Float32Array
    const m = place.elements
    // Taken out one by one: unpacking the list would leave garbage behind in every frame.
    const xx = m[0]
    const yx = m[1]
    const zx = m[2]
    const xy = m[4]
    const yy = m[5]
    const zy = m[6]
    const xz = m[8]
    const yz = m[9]
    const zz = m[10]
    const x = m[12]
    const y = m[13]
    const z = m[14]
    let from = 0
    let o = i * corners * 3
    for (let c = 0; c < corners; c++, from += 3, o += 3) {
      p.x = position[from] as number
      p.y = position[from + 1] as number
      p.z = position[from + 2] as number
      n.x = normal[from] as number
      n.y = normal[from + 1] as number
      n.z = normal[from + 2] as number
      bend(p, n, part[c] as number)
      to[o] = xx * p.x + xy * p.y + xz * p.z + x
      to[o + 1] = yx * p.x + yy * p.y + yz * p.z + y
      to[o + 2] = zx * p.x + zy * p.y + zz * p.z + z
      // The length does not matter: the shader makes unit vectors of them.
      out[o] = xx * n.x + xy * n.y + xz * n.z
      out[o + 1] = yx * n.x + yy * n.y + yz * n.z
      out[o + 2] = zx * n.x + zy * n.y + zz * n.z
    }
    this.shown[i] = 1
    this.changed = true
  }

  /** Takes animal i out of the picture. */
  hide(i: number): void {
    if (this.shown[i] === 0) return
    this.shown[i] = 0
    this.changed = true
    const { corners } = this.rest
    ;(this.position.array as Float32Array).fill(0, i * corners * 3, (i + 1) * corners * 3)
  }

  /** Hands the new poses to the renderer; call once after posing. */
  commit(): void {
    if (!this.changed) return
    this.changed = false
    this.mesh.visible = this.shown.includes(1)
    this.position.needsUpdate = true
    this.normal.needsUpdate = true
  }

  dispose(): void {
    this.mesh.geometry.dispose()
  }
}

/** Turns corner and surface direction around an axis along z at height (x, y): a wing beat. */
export function swing(p: THREE.Vector3, n: THREE.Vector3, x: number, y: number, angle: number): void {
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
