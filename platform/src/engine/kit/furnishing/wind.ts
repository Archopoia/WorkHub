import * as THREE from 'three'
import { inkGlobals } from '@/engine/render/InkMaterial'
import { CLOTH, dye, surfaceOf, type Finish, type Painter } from './craft'

/** One layer of a cloth, cut flat: x runs to the right from 0, y runs down from 0 to minus the height. */
export interface Piece {
  geometry: THREE.BufferGeometry
  color: string | Painter
  /** Metres in front of the cloth; negative sews it to the back. */
  lift?: number
}

/** Stops at equal distances, for a net without special seams. */
export function even(length: number, steps: number): number[] {
  return Array.from({ length: steps + 1 }, (_, i) => (i / steps) * length)
}

/**
 * Cloth in the wind. It is cut and sewn flat, then hung on a coarse net of points:
 * only the net is recomputed every frame, and emblems and hems bend along with it.
 * `across` and `down` are the net lines in metres; a sheet cut along the same lines lies exactly on the net.
 */
export class WindCloth {
  readonly mesh: THREE.Mesh
  private readonly net: Float32Array
  private readonly netNormal: Float32Array
  /** For every vertex the first net point of its cell, and its place in that cell (right, down, lift). */
  private readonly cell: Uint16Array
  private readonly place: Float32Array
  private readonly position: THREE.BufferAttribute
  private readonly normal: THREE.BufferAttribute
  private readonly room = new THREE.Box3()
  private readonly sphere = new THREE.Sphere()

  constructor(
    private readonly across: readonly number[],
    private readonly down: readonly number[],
    pieces: readonly Piece[],
    finish: Finish = CLOTH,
  ) {
    const layers = pieces.map(({ geometry, color, lift = 0 }) => ({ cut: dye(geometry, color), lift }))
    const count = layers.reduce((sum, { cut }) => sum + (cut.getAttribute('position') as THREE.BufferAttribute).count, 0)
    this.net = new Float32Array(across.length * down.length * 3)
    this.netNormal = new Float32Array(this.net.length)
    this.cell = new Uint16Array(count)
    this.place = new Float32Array(count * 3)
    this.position = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage)
    this.normal = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage)
    const tint = new Float32Array(count * 3)
    const part = new Float32Array(count)
    const index: number[] = []
    let base = 0
    layers.forEach(({ cut, lift }, layer) => {
      const flat = cut.getAttribute('position') as THREE.BufferAttribute
      tint.set((cut.getAttribute('color') as THREE.BufferAttribute).array, base * 3)
      for (let k = 0; k < flat.count; k++) {
        const [i, x] = locate(across, flat.getX(k))
        const [j, y] = locate(down, -flat.getY(k))
        this.cell[base + k] = j * across.length + i
        this.place.set([x, y, lift], (base + k) * 3)
        part[base + k] = layer + 1
      }
      const order = cut.getIndex()
      for (let k = 0; k < (order ?? flat).count; k++) index.push(base + (order ? order.getX(k) : k))
      base += flat.count
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', this.position)
    g.setAttribute('normal', this.normal)
    g.setAttribute('color', new THREE.BufferAttribute(tint, 3))
    g.setAttribute('part', new THREE.BufferAttribute(part, 1))
    g.setIndex(index)
    g.boundingSphere = this.sphere
    this.mesh = new THREE.Mesh(g, surfaceOf(finish))
    this.mesh.castShadow = true
    this.mesh.receiveShadow = true
  }

  /** Moves the cloth. `pose` says where the point `x` metres right of and `y` metres below the first corner goes. */
  hang(pose: (x: number, y: number, out: THREE.Vector3) => void): void {
    const { net, netNormal, cell, place } = this
    const w = this.across.length
    const h = this.down.length
    const p = new THREE.Vector3()
    const right = new THREE.Vector3()
    const below = new THREE.Vector3()
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        pose(this.across[i] as number, this.down[j] as number, p)
        p.toArray(net, (j * w + i) * 3)
      }
    }
    for (let j = 0; j < h; j++) {
      const [over, under] = [Math.max(0, j - 1) * w, Math.min(h - 1, j + 1) * w]
      for (let i = 0; i < w; i++) {
        right.fromArray(net, (j * w + Math.min(w - 1, i + 1)) * 3).sub(p.fromArray(net, (j * w + Math.max(0, i - 1)) * 3))
        below.fromArray(net, (under + i) * 3).sub(p.fromArray(net, (over + i) * 3))
        below.cross(right).normalize().toArray(netNormal, (j * w + i) * 3)
      }
    }
    const at = this.position.array as Float32Array
    const facing = this.normal.array as Float32Array
    for (let k = 0; k < cell.length; k++) {
      const o = k * 3
      const a = (cell[k] as number) * 3
      const c = a + w * 3
      const fx = place[o] as number
      const fy = place[o + 1] as number
      const lift = place[o + 2] as number
      const [p00, p10, p01, p11] = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy]
      for (let n = 0; n < 3; n++) {
        const normal = blend(netNormal, a + n, c + n, p00, p10, p01, p11)
        facing[o + n] = normal
        at[o + n] = blend(net, a + n, c + n, p00, p10, p01, p11) + normal * lift
      }
    }
    this.position.needsUpdate = true
    this.normal.needsUpdate = true
    // What is culled follows the cloth: a kite flies far from where it was first hung.
    this.room.setFromArray(net).getBoundingSphere(this.sphere)
    this.sphere.radius += 0.1
  }
}

/** Weighted middle of the four corners of a net cell: two neighbours from `a` on, two from `c` on. */
function blend(net: Float32Array, a: number, c: number, p00: number, p10: number, p01: number, p11: number): number {
  return (net[a] as number) * p00 + (net[a + 3] as number) * p10 + (net[c] as number) * p01 + (net[c + 3] as number) * p11
}

/** Between which two stops a length lies, and how far along. */
function locate(stops: readonly number[], at: number): [stop: number, share: number] {
  let i = 0
  while (i < stops.length - 2 && at > (stops[i + 1] as number)) i++
  const from = stops[i] as number
  return [i, (at - from) / ((stops[i + 1] as number) - from)]
}

/** The wind in the coordinates of an object, so cloth blows the right way however its prop is turned. */
export function windOn(object: THREE.Object3D, out: THREE.Vector2): THREE.Vector2 {
  object.updateWorldMatrix(true, false)
  const e = object.matrixWorld.elements
  const { x, y } = inkGlobals.uWind.value
  return out.set(x * e[0] + y * e[2], x * e[8] + y * e[10])
}

/** Gusts: slow swells with a quick shiver on top, around 1. */
export function gust(time: number, phase: number): number {
  return 1 + 0.32 * Math.sin(time * 0.9 + phase) + 0.14 * Math.sin(time * 2.3 + phase * 2.1)
}
