import * as THREE from 'three'
import { CLOTH, surfaceOf, type Finish, type Painter } from '@/engine/kit/furnishing/craft'
import { subdivided } from '@/engine/kit/furnishing/forms'
import { paint } from '@/engine/render/palette'

/**
 * Cloth that is cut flat, sewn from a front and a back, and then hung, worn, rolled up or blown about.
 * Nothing is allocated while it moves, so any number of pieces may do so in every frame.
 */

/** Something cut out: a flat geometry in the plane z = 0, x to the right, y up. Neighbours have to share the corners of their seams. */
export interface Cut {
  flat: THREE.BufferGeometry
  color: string | Painter
  /** Sewn onto the front: a pocket, a patch, a button. */
  on?: boolean
}

/** Where a point of the flat cloth goes. `face` is 1 for the front and -1 for the back, for cloths that go round something. */
export type Drape = (x: number, y: number, face: number, out: THREE.Vector3) => void

export interface Stuffing {
  /** Distance between front and back away from the edges, metres. */
  thick?: number
  /** How far from the edge it has reached that, metres. */
  hem?: number
  finish?: Finish
}

const STEP = 0.012
const [P, RIGHT, UP] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]

/** An outline, cut fine enough to bend. */
export function cutOut(outline: ReadonlyArray<readonly [number, number]>, grain = 0.17, holes: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = []): THREE.BufferGeometry {
  const flat = (points: ReadonlyArray<readonly [number, number]>): THREE.Vector2[] => points.map(([x, y]) => new THREE.Vector2(x, y))
  const shape = new THREE.Shape(flat(outline))
  for (const hole of holes) shape.holes.push(new THREE.Path(flat(hole)))
  return subdivided(new THREE.ShapeGeometry(shape, 1), grain)
}

/** A chequered sheet between lines at `xs` (left to right) and `ys` (top to bottom). Two faces for each field, row by row from the top. */
export function fields(xs: readonly number[], ys: readonly number[]): THREE.BufferGeometry {
  const position: number[] = []
  const index: number[] = []
  for (const y of ys) for (const x of xs) position.push(x, y, 0)
  const n = xs.length
  for (let r = 0; r < ys.length - 1; r++) for (let c = 0; c < n - 1; c++) {
    const a = r * n + c
    index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  return g
}

export class Cloth {
  readonly mesh: THREE.Mesh
  /** For every corner: x and y in the flat cloth, its face, and how far it may stand off (0 at the edge, 1 inside, more for what is sewn on). */
  private readonly rest: Float32Array
  private readonly index: Uint16Array
  private readonly position: THREE.BufferAttribute
  private readonly normal: THREE.BufferAttribute
  private readonly sphere = new THREE.Sphere()
  private readonly thick: number

  constructor(cuts: readonly Cut[], { thick = 0.03, hem = 0.1, finish = CLOTH }: Stuffing = {}) {
    this.thick = thick
    const rest: number[] = []
    const tint: number[] = []
    const part: number[] = []
    const index: number[] = []
    const rim = rimOf(cuts)
    let number = 0
    const centre = new THREE.Vector3()
    const p = new THREE.Vector3()
    for (const { flat, color, on = false } of cuts) {
      const source = flat.getAttribute('position') as THREE.BufferAttribute
      const order = flat.getIndex() as THREE.BufferAttribute
      const known = new Map<string, number>()
      const shades = new Map<string, number>()
      for (const face of on ? [1] : [1, -1]) {
        for (let f = 0; f < order.count / 3; f++) {
          centre.set(0, 0, 0)
          for (let k = 0; k < 3; k++) centre.add(p.fromBufferAttribute(source, order.getX(f * 3 + k)))
          const shade = typeof color === 'string' ? color : color(centre.divideScalar(3), f)
          let id = shades.get(shade)
          if (id === undefined) shades.set(shade, (id = number + shades.size))
          const c = paint(shade)
          for (let k = 0; k < 3; k++) {
            // The back is seen from behind, so its corners run the other way round.
            const at = order.getX(f * 3 + (face > 0 ? k : 2 - k))
            const key = `${at},${face},${shade}`
            let v = known.get(key)
            if (v === undefined) {
              known.set(key, (v = rest.length / 4))
              const [x, y] = [source.getX(at), source.getY(at)]
              rest.push(x, y, face, Math.min(1, rim(x, y) / hem) ** 0.6 + (on ? 100 : 0))
              tint.push(c.r, c.g, c.b)
              part.push(id * 2 + (face > 0 ? 0 : 1))
            }
            index.push(v)
          }
        }
      }
      number += shades.size
    }
    this.rest = new Float32Array(rest)
    this.index = new Uint16Array(index)
    const count = rest.length / 4
    this.position = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage)
    this.normal = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', this.position)
    g.setAttribute('normal', this.normal)
    g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3))
    g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1))
    g.setIndex(new THREE.BufferAttribute(this.index, 1))
    g.boundingSphere = this.sphere
    this.mesh = new THREE.Mesh(g, surfaceOf(finish))
    this.mesh.castShadow = true
    this.mesh.receiveShadow = true
    this.drape((x, y, _, out) => out.set(x, y, 0))
  }

  /** Puts the cloth somewhere. `fill` is the air in it: how far front and back stand off beyond their thickness, metres. */
  drape(pose: Drape, fill = 0): void {
    const { rest, index } = this
    const at = this.position.array as Float32Array
    const facing = this.normal.array as Float32Array
    const count = rest.length / 4
    let [cx, cy, cz] = [0, 0, 0]
    for (let i = 0; i < count; i++) {
      const x = rest[i * 4] as number
      const y = rest[i * 4 + 1] as number
      const face = rest[i * 4 + 2] as number
      const stored = rest[i * 4 + 3] as number
      const sewn = stored >= 100
      pose(x, y, face, P)
      pose(x + STEP, y, face, RIGHT)
      pose(x, y + STEP, face, UP)
      RIGHT.sub(P)
      UP.sub(P)
      RIGHT.cross(UP).normalize().multiplyScalar(face * (sewn ? stored - 100 : stored) * (this.thick / 2 + fill) + (sewn ? 0.014 : 0))
      P.add(RIGHT).toArray(at, i * 3)
      cx += P.x
      cy += P.y
      cz += P.z
    }
    // Every face hands its direction to its three corners.
    facing.fill(0)
    for (let f = 0; f < index.length; f += 3) {
      const a = (index[f] as number) * 3
      const b = (index[f + 1] as number) * 3
      const c = (index[f + 2] as number) * 3
      const ux = (at[b] as number) - (at[a] as number)
      const uy = (at[b + 1] as number) - (at[a + 1] as number)
      const uz = (at[b + 2] as number) - (at[a + 2] as number)
      const vx = (at[c] as number) - (at[a] as number)
      const vy = (at[c + 1] as number) - (at[a + 1] as number)
      const vz = (at[c + 2] as number) - (at[a + 2] as number)
      const nx = uy * vz - uz * vy
      const ny = uz * vx - ux * vz
      const nz = ux * vy - uy * vx
      for (let k = 0; k < 3; k++) {
        const o = k === 0 ? a : k === 1 ? b : c
        facing[o] = (facing[o] as number) + nx
        facing[o + 1] = (facing[o + 1] as number) + ny
        facing[o + 2] = (facing[o + 2] as number) + nz
      }
    }
    cx /= count
    cy /= count
    cz /= count
    let far = 0
    for (let i = 0; i < count * 3; i += 3) {
      const l = Math.hypot(facing[i] as number, facing[i + 1] as number, facing[i + 2] as number) || 1
      facing[i] = (facing[i] as number) / l
      facing[i + 1] = (facing[i + 1] as number) / l
      facing[i + 2] = (facing[i + 2] as number) / l
      far = Math.max(far, Math.hypot((at[i] as number) - cx, (at[i + 1] as number) - cy, (at[i + 2] as number) - cz))
    }
    this.sphere.center.set(cx, cy, cz)
    this.sphere.radius = far
    this.position.needsUpdate = true
    this.normal.needsUpdate = true
  }
}

/** Distance from the outer edge of everything that is sewn together, seams not counted. */
function rimOf(cuts: readonly Cut[]): (x: number, y: number) => number {
  const edges = new Map<string, [number, number, number, number] | null>()
  const name = (x: number, y: number): string => `${Math.round(x * 2000)},${Math.round(y * 2000)}`
  for (const { flat, on } of cuts) {
    if (on) continue
    const p = flat.getAttribute('position') as THREE.BufferAttribute
    const order = flat.getIndex() as THREE.BufferAttribute
    for (let f = 0; f < order.count; f += 3) {
      for (let k = 0; k < 3; k++) {
        const [i, j] = [order.getX(f + k), order.getX(f + ((k + 1) % 3))]
        const line: [number, number, number, number] = [p.getX(i), p.getY(i), p.getX(j), p.getY(j)]
        const [a, b] = [name(line[0], line[1]), name(line[2], line[3])]
        const key = a < b ? `${a}|${b}` : `${b}|${a}`
        edges.set(key, edges.has(key) ? null : line)
      }
    }
  }
  const rim = [...edges.values()].filter((line) => line !== null)
  return (x, y) => {
    let near = Infinity
    for (const [x0, y0, x1, y1] of rim) {
      const [dx, dy] = [x1 - x0, y1 - y0]
      const t = THREE.MathUtils.clamp(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1)
      near = Math.min(near, Math.hypot(x - x0 - t * dx, y - y0 - t * dy))
    }
    return near < 1e-4 ? 0 : near
  }
}
