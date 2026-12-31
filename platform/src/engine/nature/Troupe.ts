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
  private readonly p = new THREE.Vector3()
  private readonly n = new THREE.Vector3()
  private readonly turn = new THREE.Matrix3()

  /** `tints` are multiplied into the colours of the template, one per animal, repeated. */
  constructor(template: THREE.BufferGeometry, count: number, material: THREE.Material, tints: readonly THREE.Color[] = []) {
    const g = template.index ? template : template.clone().setIndex(Array.from({ length: template.getAttribute('position').count }, (_, i) => i))
    const array = (name: string): Float32Array => (g.getAttribute(name) as THREE.BufferAttribute).array as Float32Array
    const corners = g.getAttribute('position').count
    this.rest = { position: array('position').slice(), normal: array('normal').slice(), part: array('part').slice(), corners }
    const color = new Float32Array(corners * count * 3)
    const part = new Float32Array(corners * count)
    const index: number[] = []
    const triangles = (g.index as THREE.BufferAttribute).array
    for (let i = 0; i < count; i++) {
      const tint = tints.length > 0 ? tints[i % tints.length] : undefined
      for (let c = 0; c < corners; c++) {
        const o = (i * corners + c) * 3
        color[o] = (array('color')[c * 3] as number) * (tint?.r ?? 1)
        color[o + 1] = (array('color')[c * 3 + 1] as number) * (tint?.g ?? 1)
        color[o + 2] = (array('color')[c * 3 + 2] as number) * (tint?.b ?? 1)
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

  /** Draws animal i at a place, every corner bent first. */
  pose(i: number, place: THREE.Matrix4, bend: Bend): void {
    const { p, n, rest } = this
    this.turn.setFromMatrix4(place)
    const to = this.position.array as Float32Array
    const out = this.normal.array as Float32Array
    for (let c = 0; c < rest.corners; c++) {
      const from = c * 3
      p.set(rest.position[from] as number, rest.position[from + 1] as number, rest.position[from + 2] as number)
      n.set(rest.normal[from] as number, rest.normal[from + 1] as number, rest.normal[from + 2] as number)
      bend(p, n, rest.part[c] as number)
      p.applyMatrix4(place)
      n.applyMatrix3(this.turn).normalize()
      const o = (i * rest.corners + c) * 3
      to[o] = p.x
      to[o + 1] = p.y
      to[o + 2] = p.z
      out[o] = n.x
      out[o + 1] = n.y
      out[o + 2] = n.z
    }
    this.shown[i] = 1
  }

  /** Takes animal i out of the picture. */
  hide(i: number): void {
    if (this.shown[i] === 0) return
    this.shown[i] = 0
    const { corners } = this.rest
    ;(this.position.array as Float32Array).fill(0, i * corners * 3, (i + 1) * corners * 3)
  }

  /** Hands the new poses to the renderer; call once after posing. */
  commit(): void {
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
