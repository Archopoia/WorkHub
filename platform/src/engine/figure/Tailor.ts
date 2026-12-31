import * as THREE from 'three'
import { paint } from '@/engine/render/palette'
import { JOINTS, JOINT_INDEX, type JointName } from './skeleton'

export type Weights = ReadonlyArray<readonly [JointName, number]>

export interface Ring {
  y: number
  rx: number
  rz?: number
  x?: number
  z?: number
  w: Weights
  color?: string
}

interface LoftOptions {
  part: number
  color: string
  sides?: number
  closeTop?: boolean
  closeBottom?: boolean
  /** Changes a vertex after placement: folds, flares, cuts. */
  shape?: (p: THREE.Vector3, angle: number, t: number) => void
  weights?: (angle: number, ring: Ring, t: number) => Weights
  /** Fraction of the circle covered, with the gap facing +z. */
  arc?: [number, number]
}

/**
 * Cuts one person out of lofted tubes, balls and small rigid pieces, all skinned to the
 * same skeleton and merged into a single drawable geometry.
 */
export class Tailor {
  private readonly position: number[] = []
  private readonly normal: number[] = []
  private readonly color: number[] = []
  private readonly part: number[] = []
  private readonly skinIndex: number[] = []
  private readonly skinWeight: number[] = []
  private readonly index: number[] = []

  /** Stacked horizontal rings, from top to bottom or bottom to top. */
  loft(rings: readonly Ring[], options: LoftOptions): void {
    const { part, color, sides = 14, closeTop = false, closeBottom = false, shape, weights, arc } = options
    const base = this.position.length / 3
    const p = new THREE.Vector3()
    const local: number[] = []
    const tris: number[] = []
    const cols = arc ? sides + 1 : sides
    const up = (rings[0] as Ring).y < (rings[rings.length - 1] as Ring).y
    rings.forEach((ring, k) => {
      const t = rings.length > 1 ? k / (rings.length - 1) : 0
      for (let i = 0; i < cols; i++) {
        const u = i / sides
        const a = arc ? arc[0] + (arc[1] - arc[0]) * u : u * Math.PI * 2
        p.set((ring.x ?? 0) + Math.sin(a) * ring.rx, ring.y, (ring.z ?? 0) - Math.cos(a) * (ring.rz ?? ring.rx))
        shape?.(p, a, t)
        local.push(p.x, p.y, p.z)
        this.pushMeta(ring.color ?? color, part, weights ? weights(a, ring, t) : ring.w)
      }
    })
    const last = arc ? sides : sides
    for (let k = 0; k < rings.length - 1; k++) {
      for (let i = 0; i < last; i++) {
        const j = arc ? i + 1 : (i + 1) % sides
        const a = k * cols + i
        const b = k * cols + j
        const c = a + cols
        const d = b + cols
        if (up) tris.push(a, c, b, b, c, d)
        else tris.push(a, b, c, b, d, c)
      }
    }
    const cap = (k: number, isTop: boolean): void => {
      const ring = rings[k] as Ring
      const centre = local.length / 3
      local.push(ring.x ?? 0, ring.y, ring.z ?? 0)
      this.pushMeta(ring.color ?? color, part, ring.w)
      for (let i = 0; i < last; i++) {
        const a = k * cols + i
        const b = k * cols + (arc ? i + 1 : (i + 1) % sides)
        if (isTop) tris.push(a, centre, b)
        else tris.push(a, b, centre)
      }
    }
    const topK = up ? rings.length - 1 : 0
    const bottomK = up ? 0 : rings.length - 1
    if (closeTop) cap(topK, true)
    if (closeBottom) cap(bottomK, false)
    this.finish(base, local, tris)
  }

  ball(at: readonly [number, number, number], radius: readonly [number, number, number], bone: JointName | Weights, part: number, color: string, segments = 12): void {
    const geometry = new THREE.SphereGeometry(1, segments, Math.max(6, Math.round(segments * 0.7)))
    geometry.scale(radius[0], radius[1], radius[2])
    geometry.translate(at[0], at[1], at[2])
    this.rigid(geometry, bone, part, color)
  }

  /** Attaches any geometry given in bind space. */
  rigid(geometry: THREE.BufferGeometry, bone: JointName | Weights, part: number, color: string): void {
    const base = this.position.length / 3
    const source = geometry.getAttribute('position') as THREE.BufferAttribute
    const normals = geometry.getAttribute('normal') as THREE.BufferAttribute | undefined
    if (!normals) geometry.computeVertexNormals()
    const n = geometry.getAttribute('normal') as THREE.BufferAttribute
    const w: Weights = typeof bone === 'string' ? [[bone, 1]] : bone
    for (let i = 0; i < source.count; i++) {
      this.position.push(source.getX(i), source.getY(i), source.getZ(i))
      this.normal.push(n.getX(i), n.getY(i), n.getZ(i))
      this.pushMeta(color, part, w)
    }
    const idx = geometry.getIndex()
    if (idx) for (let i = 0; i < idx.count; i++) this.index.push(base + idx.getX(i))
    else for (let i = 0; i < source.count; i++) this.index.push(base + i)
    geometry.dispose()
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3))
    g.setAttribute('part', new THREE.Float32BufferAttribute(this.part, 1))
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.skinIndex, 4))
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.skinWeight, 4))
    g.setIndex(this.index)
    return g
  }

  private finish(base: number, local: number[], tris: number[]): void {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(local, 3))
    g.setIndex(tris)
    g.computeVertexNormals()
    const n = g.getAttribute('normal') as THREE.BufferAttribute
    for (let i = 0; i < local.length; i++) this.position.push(local[i] as number)
    for (let i = 0; i < n.count; i++) this.normal.push(n.getX(i), n.getY(i), n.getZ(i))
    for (const t of tris) this.index.push(base + t)
    g.dispose()
  }

  private pushMeta(color: string, part: number, weights: Weights): void {
    const c = paint(color)
    this.color.push(c.r, c.g, c.b)
    this.part.push(part)
    let total = 0
    const four = weights.filter(([, v]) => v > 0.001).slice(0, 4)
    for (const [, v] of four) total += v
    for (let i = 0; i < 4; i++) {
      const w = four[i]
      this.skinIndex.push(w ? JOINT_INDEX[w[0]] : 0)
      this.skinWeight.push(w ? w[1] / (total || 1) : 0)
    }
  }
}

/** Blend between two joints around a hinge height. */
export function hinge(upper: JointName, lower: JointName, y: number, soft = 0.06): Weights {
  const at = JOINTS[lower].at[1]
  const t = Math.min(1, Math.max(0, (y - (at - soft)) / (2 * soft)))
  const k = t * t * (3 - 2 * t)
  return [
    [upper, k],
    [lower, 1 - k],
  ]
}
