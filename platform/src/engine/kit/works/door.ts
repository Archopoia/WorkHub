import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { turned } from '@/engine/kit/shapes'
import { ink } from '@/engine/render/InkMaterial'
import { clamp, lerp, smoothstep } from '@/world/noise'
import { Assembly, coated, cutout, PLASTER, shaded, TAU, type Vec3 } from './parts'

/** The way into a place that has to be earned first. */
export interface SealDoor extends Prop {
  /** 0 the flower is shut, 1 all petals lie flat along the walls of the passage. */
  setOpen(value: number): void
  /** True when a person fits through. */
  passable(): boolean
  /**
   * What blocks the way while the flower is shut; `solids` holds only the frame. Place both at the same
   * spot and take the barrier away when the door is passable:
   *
   *     const frame = place(world, door, x, z, yaw)
   *     const barrier = place(world, door.barrier, x, z, yaw)
   *     // later, each time setOpen changed
   *     if (door.passable()) barrier.remove()
   */
  readonly barrier: Prop
}

const PETALS = 8

/** A round gate closed by a water lily whose petals fold back into the passage. */
export function sealDoor({
  width = 3, height = 3.1, emblemColor = PAINT.coral, body = PAINT.cream,
}: { width?: number; height?: number; emblemColor?: string; body?: string } = {}): SealDoor {
  const object = new THREE.Group()
  const r = width / 2
  const middle = Math.max(height - r, r * 0.55)
  const deep = 1.3
  const ring = 0.46
  const still = new Assembly()
  const lobes = 16
  const frame = new THREE.Shape(
    Array.from({ length: lobes * 6 }, (_, i) => {
      const a = (i / (lobes * 6)) * TAU
      const out = r + ring + 0.07 * Math.abs(Math.sin((a * lobes) / 2))
      return new THREE.Vector2(Math.sin(a) * out, Math.cos(a) * out)
    }),
  )
  frame.holes.push(new THREE.Path().absarc(0, 0, r + 0.02, 0, TAU, true))
  still.add(cutout(frame, deep, 20), body, [0, middle, 0], [0, 0, 0], PLASTER)
  still.add(
    turned([[r + 0.02, 0], [r + 0.16, 0], [r + 0.19, 0.06], [r + 0.14, 0.12], [r + 0.02, 0.1]], 48).rotateX(Math.PI / 2),
    PAINT.gold, [0, middle, deep / 2 - 0.02],
  )
  for (let i = 0; i < lobes; i++) {
    const a = ((i + 0.5) / lobes) * TAU
    const y = middle + Math.cos(a) * (r + ring * 0.66)
    if (y < 0.1) continue
    still.add(
      turned([[0.075, 0], [0.075, 0.03], [0.04, 0.07], [0.001, 0.075]], 12).rotateX(Math.PI / 2),
      i % 2 === 0 ? emblemColor : PAINT.bone, [Math.sin(a) * (r + ring * 0.66), y, deep / 2],
    )
  }
  const floor = middle - r + 0.16
  const path = Math.sqrt(Math.max(0.1, r * r - (middle - floor) ** 2)) + 0.12
  still.add(new THREE.BoxGeometry(path * 2, 1.4, deep + 0.5), body, [0, floor - 0.7, 0], [0, 0, 0], { pattern: 'stone', scale: 0.4, local: false })
  still.add(new THREE.BoxGeometry(path * 2 + 0.5, 1.4, deep + 1.3), body, [0, floor / 2 - 0.7, 0], [0, 0, 0], { pattern: 'stone', scale: 0.4, local: false })
  still.bake(object)

  const half = TAU / PETALS / 2
  const leaf = coated(
    lilyPetal(r, half * 1.12),
    (_x, _y, _z, face) => (lilyRow(face) < 1 ? PAINT.rose : lilyRow(face) < 6 ? PAINT.bone : lilyRow(face) < 7 ? PAINT.gold : emblemColor),
  )
  const under = coated(lilyPetal(r * 0.98, half * 1.05), (_x, _y, _z, face) => (lilyRow(face) < 7 ? PAINT.jade : PAINT.gold))
  const front = shaded(new THREE.InstancedMesh(leaf, ink({ local: true, vertexColors: true }), PETALS))
  const back = shaded(new THREE.InstancedMesh(under, ink({ local: true, vertexColors: true }), PETALS))
  for (const mesh of [front, back]) {
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, middle, 0), r * 2)
    object.add(mesh)
  }
  const seal = shaded(new THREE.Mesh(
    coated(
      turned([[0.3, -0.05], [0.34, 0.03], [0.28, 0.09], [0.2, 0.11], [0.17, 0.16], [0.001, 0.2]], 22).rotateX(Math.PI / 2),
      (x, y) => (Math.hypot(x, y) < 0.19 ? emblemColor : PAINT.gold),
    ),
    ink({ local: true, vertexColors: true }),
  ))
  object.add(seal)

  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const fold = new THREE.Quaternion()
  const at = new THREE.Vector3()
  const one = new THREE.Vector3(1, 1, 1)
  const Z = new THREE.Vector3(0, 0, 1)
  const X = new THREE.Vector3(1, 0, 0)
  let open = 0
  const pose = (): void => {
    for (const [layer, mesh] of [front, back].entries()) {
      for (let i = 0; i < PETALS; i++) {
        const a = ((i + layer * 0.5) / PETALS) * TAU
        const late = layer === 0 ? 0.1 + 0.05 * (i % 3) : 0
        const t = smoothstep(late, late + 0.75, open)
        q.setFromAxisAngle(Z, a + Math.PI)
        fold.setFromAxisAngle(X, -t * 1.6)
        const z = layer === 0 ? 0.1 : -0.02
        at.set(-Math.sin(a) * r, middle + Math.cos(a) * r, z)
        mesh.setMatrixAt(i, m.compose(at, q.multiply(fold), one))
      }
      mesh.instanceMatrix.needsUpdate = true
    }
    const gone = smoothstep(0, 0.3, open)
    seal.visible = gone < 0.99
    seal.position.set(0, middle, lerp(0.17, 0.34, gone))
    seal.scale.setScalar(Math.max(0.01, 1 - gone))
    seal.rotation.z = gone * 2
  }
  pose()
  const side = r * 0.64
  return {
    object,
    solids: [
      { x: -(side + r + ring) / 2, z: 0, half: [(r + ring - side) / 2, deep / 2], top: middle + r + ring },
      { x: (side + r + ring) / 2, z: 0, half: [(r + ring - side) / 2, deep / 2], top: middle + r + ring },
      { x: 0, z: 0, half: [path + 0.25, deep / 2 + 0.65], top: floor / 2, walkable: true },
      { x: 0, z: 0, half: [path, deep / 2 + 0.25], top: floor, walkable: true },
    ],
    setOpen(value) {
      open = clamp(value, 0, 1)
      pose()
    },
    passable: () => open > 0.72,
    barrier: { object: new THREE.Group(), solids: [{ x: 0, z: 0, half: [r, 0.22], top: middle + r }] },
  }
}

const ROWS = 9
const ACROSS = 6

/** Which row of a petal a face belongs to, counted from the rim. */
function lilyRow(face: number): number {
  return Math.floor(face / (ACROSS * 4 + 4))
}

/** A petal that reaches from the rim of the gate (its origin) to the middle (+y), slightly domed towards +z. */
function lilyPetal(length: number, half: number): THREE.BufferGeometry {
  const thick = 0.07
  const width = (t: number): number => {
    const wedge = Math.sin(half) * length * (1 - t)
    return Math.max(0.0005, wedge * (1 + 0.1 * Math.sin(t * Math.PI)))
  }
  const at = (u: number, t: number, lift: number): Vec3 => {
    const w = width(t)
    const base = t === 0 ? length - Math.sqrt(length * length - (u * w) ** 2) : 0
    return [u * w, t * length + base, lift + (1 - u * u) * 0.1 * Math.sin(Math.min(1, t * 1.3) * Math.PI) + 0.03 * t]
  }
  const position: number[] = []
  const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3): void => void position.push(...a, ...b, ...c, ...a, ...c, ...d)
  for (let j = 0; j < ROWS; j++) {
    const [t0, t1] = [j / ROWS, (j + 1) / ROWS]
    for (let i = 0; i < ACROSS; i++) {
      const [u0, u1] = [(i / ACROSS) * 2 - 1, ((i + 1) / ACROSS) * 2 - 1]
      quad(at(u0, t0, thick / 2), at(u1, t0, thick / 2), at(u1, t1, thick / 2), at(u0, t1, thick / 2))
      quad(at(u1, t0, -thick / 2), at(u0, t0, -thick / 2), at(u0, t1, -thick / 2), at(u1, t1, -thick / 2))
    }
    quad(at(1, t0, thick / 2), at(1, t0, -thick / 2), at(1, t1, -thick / 2), at(1, t1, thick / 2))
    quad(at(-1, t0, -thick / 2), at(-1, t0, thick / 2), at(-1, t1, thick / 2), at(-1, t1, -thick / 2))
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.computeVertexNormals()
  return g
}
