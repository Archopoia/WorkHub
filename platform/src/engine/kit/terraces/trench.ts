import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { blend, limb, type Point } from '@/engine/kit/architecture/forms'
import { finishMaterial, settled } from '@/engine/kit/architecture/Mason'
import { PAINT } from '@/engine/kit/paint'
import { shaded } from '@/engine/kit/works/parts'
import { clamp, lerp, smoothstep } from '@/world/noise'

type Flat = readonly [x: number, z: number]

const TAU = Math.PI * 2

/** Something under the sand that is laid bare from one end to the other. */
export interface Trench {
  readonly object: THREE.Object3D
  /** How much of it is open, 0 to 1 along its length. */
  dig(value: number): void
  /** The place the digging has reached. */
  at(value: number): Flat
  readonly length: number
}

/** Triangles put down in the order of the digging, so that a part of them can be drawn. */
class Dug {
  private readonly position: number[] = []
  private readonly normal: number[] = []
  private readonly color: number[] = []
  private readonly part: number[] = []
  /** Number of corners laid down when the digging had come this far. */
  readonly marks: number[] = []
  private readonly pots = new Map<string, THREE.Color>()

  /** A face through corners given counter-clockwise from outside. */
  face(corners: readonly Point[], color: string, part: number, normals?: readonly Point[]): void {
    let pot = this.pots.get(color)
    if (!pot) this.pots.set(color, (pot = settled(color)))
    const [a, b, c] = corners as [Point, Point, Point]
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const
    const l = Math.hypot(...n) || 1
    for (let k = 2; k < corners.length; k++) {
      for (const i of [0, k - 1, k]) {
        this.position.push(...(corners[i] as Point))
        this.normal.push(...(normals?.[i] ?? ([n[0] / l, n[1] / l, n[2] / l] as Point)))
        this.color.push(pot.r, pot.g, pot.b)
        this.part.push(part)
      }
    }
  }

  /** Takes over a ready shape. */
  shape(geometry: THREE.BufferGeometry, color: string, part: number): void {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    const p = g.getAttribute('position')
    const n = g.getAttribute('normal')
    let pot = this.pots.get(color)
    if (!pot) this.pots.set(color, (pot = settled(color)))
    for (let i = 0; i < p.count; i++) {
      this.position.push(p.getX(i), p.getY(i), p.getZ(i))
      this.normal.push(n.getX(i), n.getY(i), n.getZ(i))
      this.color.push(pot.r, pot.g, pot.b)
      this.part.push(part)
    }
  }

  mark(): void {
    this.marks.push(this.position.length / 3)
  }

  mesh(casts: boolean): THREE.Mesh {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3))
    g.setAttribute('part', new THREE.Float32BufferAttribute(this.part, 1))
    return shaded(new THREE.Mesh(g, finishMaterial({ hatch: 0.6 })), casts)
  }
}

/**
 * A pipe half buried in the bed of a trench, between two points of level sand (y = 0). Its colour
 * tells which gate it belongs to; the sand that was thrown out lies beside it in small heaps. Without
 * a colour nothing lies there: somebody dug in vain.
 */
export function pipeTrench({ from, to, color, seed = 1, width = 0.86, radius = 0.21 }: { from: Flat; to: Flat; color: string | null; seed?: number; width?: number; radius?: number }): Trench {
  const rng = createRng(`trench ${seed}`)
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  const count = Math.max(2, Math.round(length / 0.34))
  const [dx, dz] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
  const [ax, az] = [-dz, dx]
  const point = (t: number, off: number, y: number): Point => [from[0] + dx * length * t + ax * off, y, from[1] + dz * length * t + az * off]
  const bed = blend(PAINT.bark, PAINT.terracotta, 0.35)
  const wall = blend(PAINT.clay, PAINT.ochre, 0.4)
  const heap = blend(PAINT.sand, PAINT.ochre, 0.45)
  const ragged = Array.from({ length: count + 1 }, () => [width / 2 + rng.range(-0.05, 0.09), width / 2 + rng.range(-0.05, 0.09)] as const)
  const dug = new Dug()
  const sides = 7
  const ring = (t: number, r: number): { at: Point[]; out: Point[] } => {
    const at: Point[] = []
    const out: Point[] = []
    for (let k = 0; k <= sides; k++) {
      const a = lerp(-0.18, Math.PI + 0.18, k / sides)
      at.push(point(t, Math.cos(a) * r, 0.03 + Math.sin(a) * r))
      out.push([ax * Math.cos(a), Math.sin(a), az * Math.cos(a)])
    }
    return { at, out }
  }
  for (let i = 0; i < count; i++) {
    const [t0, t1] = [i / count, (i + 1) / count]
    const [r0, l0] = ragged[i] as readonly [number, number]
    const [r1, l1] = ragged[i + 1] as readonly [number, number]
    // A light lip around a dark bed reads as depth, although all of it lies on the sand.
    dug.face([point(t0, r0 + 0.13, 0.014), point(t1, r1 + 0.13, 0.014), point(t1, -l1 - 0.13, 0.014), point(t0, -l0 - 0.13, 0.014)], wall, 0)
    dug.face([point(t0, r0, 0.022), point(t1, r1, 0.022), point(t1, -l1, 0.022), point(t0, -l0, 0.022)], bed, 1)
    if (color !== null) {
      const collar = i % 4 === 1
      const [a, b] = [ring(t0, radius * (collar ? 1.22 : 1)), ring(t1, radius * (collar ? 1.22 : 1))]
      for (let k = 0; k < sides; k++) {
        const corners = [a.at[k], b.at[k], b.at[k + 1], a.at[k + 1]] as Point[]
        const normals = [a.out[k], b.out[k], b.out[k + 1], a.out[k + 1]] as Point[]
        dug.face(corners, collar ? PAINT.ochre : color, collar ? 3 + i : 2, normals)
      }
    }
    if (i % 3 === 1 && i < count - 1) {
      const s = rng.chance(0.5) ? 1 : -1
      const size = rng.range(0.24, 0.4)
      const [x, , z] = point(t0, s * (width / 2 + 0.36), 0)
      dug.shape(new THREE.SphereGeometry(1, 9, 5, 0, TAU, 0, Math.PI / 2).scale(size * 1.3, size * 0.7, size).rotateY(rng.range(0, 3)).translate(x, 0, z), heap, 200 + i)
    }
    dug.mark()
  }
  const mesh = dug.mesh(false)
  const dig = (value: number): void => {
    const k = Math.round(clamp(value, 0, 1) * count)
    mesh.visible = k > 0
    mesh.geometry.setDrawRange(0, k === 0 ? 0 : (dug.marks[k - 1] as number))
  }
  dig(0)
  return { object: mesh, dig, at: (value) => [lerp(from[0], to[0], value), lerp(from[1], to[1], value)], length }
}

/** Roots that spread over level ground from the foot of a tree: they show where water has been going. */
export function roots({ from, towards, seed = 1, reach = 2.4, color = PAINT.wood }: { from: Flat; towards: number; seed?: number; reach?: number; color?: string }): { readonly object: THREE.Object3D; grow(value: number): void } {
  const rng = createRng(`roots ${seed}`)
  const group = new THREE.Group()
  const arms = Array.from({ length: 7 }, (_, i) => {
    const a = towards + lerp(-1.15, 1.15, i / 6) + rng.range(-0.1, 0.1)
    const l = reach * rng.range(0.7, 1.1)
    const bend = rng.range(-0.5, 0.5)
    const path = Array.from({ length: 6 }, (__, k) => {
      const t = k / 5
      const turn = a + bend * t
      return [Math.sin(turn) * l * t, 0.07 * (1 - t) + 0.045 * Math.abs(Math.sin(t * 7 + i)), Math.cos(turn) * l * t] as Point
    })
    const arm = shaded(new THREE.Mesh(limb(path, [0.1, 0.075, 0.05, 0.018], { sides: 6, steps: 16 }), finishMaterial({ hatch: 0.6 })), false)
    const count = arm.geometry.getAttribute('position').count
    const c = settled(i % 2 ? color : blend(color, PAINT.bark, 0.4))
    arm.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: count }, () => [c.r, c.g, c.b]).flat()), 3))
    group.add(arm)
    return arm
  })
  group.position.set(from[0], 0.02, from[1])
  const grow = (value: number): void => {
    arms.forEach((arm, i) => {
      const s = smoothstep(i * 0.06, 0.6 + i * 0.06, value)
      arm.visible = s > 0.02
      arm.scale.setScalar(Math.max(0.02, s))
    })
  }
  grow(0)
  return { object: group, grow }
}
