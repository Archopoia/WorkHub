import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { PAINT } from '@/engine/kit/paint'
import { ink } from '@/engine/render/InkMaterial'
import { coated, petal, PETAL_ROWS, shaded, type Assembly, type PetalShape } from './parts'

/** Everything posed through matrices while its geometry never changes: water in flight, ropes, puddles, petals, whole jointed machines. */

/** Water lying or running by itself. */
export const WATER = PAINT.turquoise
/** Water with the light in it: splashes, wet edges, tongues of a fall. */
export const SHINE = PAINT.sky
/** Water beaten white. */
const FOAM = PAINT.bone
/** What pulls it down, in metres per second squared. */
export const GRAVITY = 9.8

/** Water that lies or runs along local z. */
export function running(speed: number, scale = 0.5): THREE.ShaderMaterial {
  return ink({ color: WATER, pattern: 'water', scale, local: true, hatch: 0.25, flow: [0, speed] })
}

/** Water that falls, or shoots along a RingTubes stream. Many thin threads need a weaker `line` or they turn black from afar. */
export function falling(color: string = WATER, scale = 0.24, line = 0.7): THREE.ShaderMaterial {
  return ink({ color, pattern: 'fall', scale, local: true, hatch: 0.25, line, glow: 0.4, side: THREE.DoubleSide })
}

/** Skeleton whose matrices are written directly, without a tree of bones behind them. */
class DirectSkeleton extends THREE.Skeleton {
  constructor(count: number) {
    super(Array.from({ length: count }, () => new THREE.Bone()))
  }

  override update(): void {
    if (this.boneTexture) this.boneTexture.needsUpdate = true
  }

  set(index: number, matrix: THREE.Matrix4): void {
    matrix.toArray(this.boneMatrices as Float32Array, index * 16)
  }

  write(index: number, x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3, at: THREE.Vector3): void {
    const m = this.boneMatrices as Float32Array
    const o = index * 16
    m[o] = x.x
    m[o + 1] = x.y
    m[o + 2] = x.z
    m[o + 3] = 0
    m[o + 4] = y.x
    m[o + 5] = y.y
    m[o + 6] = y.z
    m[o + 7] = 0
    m[o + 8] = z.x
    m[o + 9] = z.y
    m[o + 10] = z.z
    m[o + 11] = 0
    m[o + 12] = at.x
    m[o + 13] = at.y
    m[o + 14] = at.z
    m[o + 15] = 1
  }
}

/** Binds a geometry, in which every vertex names its bone in `skinIndex`, to matrices written by hand. */
function directly(
  geometry: THREE.BufferGeometry, material: THREE.Material, bones: number, reach: number,
): { mesh: THREE.SkinnedMesh; skeleton: DirectSkeleton } {
  const skeleton = new DirectSkeleton(bones)
  const mesh = shaded(new THREE.SkinnedMesh(geometry, material))
  mesh.bindMode = THREE.DetachedBindMode
  mesh.bind(skeleton, new THREE.Matrix4())
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), reach)
  return { mesh, skeleton }
}

interface TubeOptions {
  /** How many separate tubes share the draw call. */
  tubes?: number
  rings?: number
  sides?: number
  /** Usual half width; the drawing on the surface is made for it. */
  radius: number
  /** Thickness compared to the width: 1 is a round jet, less a tongue of water. */
  flat?: number
  /** Usual distance between rings, in metres. */
  spacing: number
  material: THREE.Material
  /** Radius of a sphere around the origin that always contains the tubes. */
  reach: number
}

/** Bendy tubes whose rings are posed one by one: jets of water, spouts, ropes, hoses. */
export class RingTubes {
  readonly mesh: THREE.SkinnedMesh
  readonly tubes: number
  readonly rings: number
  private readonly skeleton: DirectSkeleton
  private readonly radius: number
  private readonly spacing: number
  private readonly x = new THREE.Vector3()
  private readonly y = new THREE.Vector3()
  private readonly z = new THREE.Vector3()
  private readonly c = new THREE.Vector3()
  private readonly ahead = new THREE.Vector3()
  private readonly behind = new THREE.Vector3()
  private readonly here = new THREE.Vector3()
  private readonly way = new THREE.Vector3()

  constructor({ tubes = 1, rings = 10, sides = 8, radius, flat = 1, spacing, material, reach }: TubeOptions) {
    this.tubes = tubes
    this.rings = rings
    this.radius = radius
    this.spacing = spacing
    const count = tubes * rings * sides
    const position = new Float32Array(count * 3)
    const normal = new Float32Array(count * 3)
    const skinIndex = new Uint16Array(count * 4)
    const skinWeight = new Float32Array(count * 4)
    const part = new Float32Array(count)
    const index: number[] = []
    for (let t = 0; t < tubes; t++) {
      for (let i = 0; i < rings; i++) {
        for (let k = 0; k < sides; k++) {
          const v = (t * rings + i) * sides + k
          const a = (k / sides) * Math.PI * 2
          const lean = Math.hypot(Math.cos(a) * flat, Math.sin(a))
          position.set([Math.cos(a) * radius, -i * spacing, Math.sin(a) * radius * flat], v * 3)
          normal.set([(Math.cos(a) * flat) / lean, 0, Math.sin(a) / lean], v * 3)
          skinIndex[v * 4] = t * rings + i
          skinWeight[v * 4] = 1
          part[v] = t * 17
          if (i === rings - 1) continue
          const right = (t * rings + i) * sides + ((k + 1) % sides)
          index.push(v, right, v + sides, right, right + sides, v + sides)
        }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(position, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
    g.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4))
    g.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4))
    g.setAttribute('part', new THREE.BufferAttribute(part, 1))
    g.setIndex(index)
    const { mesh, skeleton } = directly(g, material, tubes * rings, reach)
    this.mesh = mesh
    this.skeleton = skeleton
  }

  /** Puts one ring in place; `way` is the unit direction the tube runs in, `side` the direction of its width, not along `way`. */
  pose(tube: number, ring: number, at: THREE.Vector3, way: THREE.Vector3, side: THREE.Vector3, radius: number): void {
    const s = Math.max(radius, 0.0008) / this.radius
    this.y.copy(way).negate()
    this.x.copy(side).addScaledVector(way, -side.dot(way)).normalize()
    this.z.crossVectors(this.x, this.y)
    this.c.copy(at).addScaledVector(way, -ring * this.spacing)
    this.skeleton.write(tube * this.rings + ring, this.x.multiplyScalar(s), this.y, this.z.multiplyScalar(s), this.c)
  }

  /** Lays a tube along a curve given as a function of 0..1. */
  along(tube: number, curve: (t: number, out: THREE.Vector3) => void, side: THREE.Vector3, radius: (t: number) => number): void {
    const last = this.rings - 1
    for (let i = 0; i <= last; i++) {
      const t = i / last
      curve(Math.min(1, t + 0.01), this.ahead)
      curve(Math.max(0, t - 0.01), this.behind)
      this.way.subVectors(this.ahead, this.behind).normalize()
      curve(t, this.here)
      this.pose(tube, i, this.here, this.way, side, radius(t))
    }
  }

  /** Folds a tube away where nobody sees it. */
  hide(tube: number): void {
    this.here.set(0, -2, 0)
    this.way.set(0, -1, 0)
    this.ahead.set(1, 0, 0)
    for (let i = 0; i < this.rings; i++) this.pose(tube, i, this.here, this.way, this.ahead, 0)
  }
}

/** Ropes that stay attached to whatever moves: one tube per rope, sagging under its own weight. */
export class Ropes {
  readonly mesh: THREE.SkinnedMesh
  private readonly tubes: RingTubes
  private readonly side = new THREE.Vector3()

  constructor(
    count: number,
    private readonly radius: number,
    reach: number,
    color: string = PAINT.bark,
  ) {
    this.tubes = new RingTubes({ tubes: count, rings: 14, sides: 6, radius, spacing: radius * 6, material: ink({ color, local: true }), reach })
    this.mesh = this.tubes.mesh
  }

  /** Stretches a rope between two points of the parent; `sag` is the depth of the belly, `floor` the ground it rests on. */
  span(rope: number, a: THREE.Vector3, b: THREE.Vector3, sag: number, floor = -Infinity): void {
    this.side.set(-(b.z - a.z), 0, b.x - a.x)
    if (this.side.lengthSq() < 1e-6) this.side.set(1, 0, 0)
    this.side.normalize()
    this.tubes.along(
      rope,
      (t, out) => {
        out.lerpVectors(a, b, t)
        out.y = Math.max(out.y - 4 * sag * t * (1 - t), Math.min(floor + this.radius, out.y))
      },
      this.side,
      () => this.radius,
    )
  }
}

/** Petals that wilt and unfurl: every petal is bent row by row, all of them share one draw call. */
export class Petals {
  readonly mesh: THREE.SkinnedMesh
  private readonly skeleton: DirectSkeleton
  private readonly lengths: readonly number[]
  private readonly across = new THREE.Vector3()
  private readonly up = new THREE.Vector3()
  private readonly way = new THREE.Vector3()
  private readonly here = new THREE.Vector3()
  private readonly c = new THREE.Vector3()

  constructor(shapes: ReadonlyArray<PetalShape & { outside: string; inside: string }>, reach: number) {
    this.lengths = shapes.map((s) => s.length)
    const position: number[] = []
    const normal: number[] = []
    const color: number[] = []
    const skinIndex: number[] = []
    const skinWeight: number[] = []
    const part: number[] = []
    shapes.forEach((shape, i) => {
      const flat = petal({ ...shape, curl: 0 })
      const faces = flat.getAttribute('position').count / 3
      const g = coated(flat, (_x, _y, _z, face) => (face < faces / 2 ? shape.outside : shape.inside))
      const pos = g.getAttribute('position')
      position.push(...pos.array)
      normal.push(...g.getAttribute('normal').array)
      color.push(...g.getAttribute('color').array)
      for (let v = 0; v < pos.count; v++) {
        const t = pos.getZ(v) / shape.length
        skinIndex.push(i * PETAL_ROWS.length + PETAL_ROWS.findIndex((row) => Math.abs(row - t) < 0.01), 0, 0, 0)
        skinWeight.push(1, 0, 0, 0)
        part.push(i * 17)
      }
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4))
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4))
    g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1))
    const { mesh, skeleton } = directly(g, ink({ local: true, vertexColors: true }), shapes.length * PETAL_ROWS.length, reach)
    this.mesh = mesh
    this.skeleton = skeleton
  }

  /**
   * Roots a petal at `at`, growing away along the level unit direction `out`. `slope` is its climb in
   * radians at 0..1 of its length; where it sinks to `floor` it lies down.
   */
  bend(index: number, at: THREE.Vector3, out: THREE.Vector3, slope: (t: number) => number, floor = -Infinity): void {
    const length = this.lengths[index] as number
    this.here.copy(at)
    PETAL_ROWS.forEach((row, j) => {
      const lying = this.here.y <= floor
      const a = lying ? 0 : slope(row)
      this.way.copy(out).multiplyScalar(Math.cos(a))
      this.way.y = Math.sin(a)
      this.up.copy(out).multiplyScalar(-Math.sin(a))
      this.up.y = Math.cos(a)
      this.across.crossVectors(this.up, this.way)
      this.c.copy(this.here).addScaledVector(this.way, -row * length)
      this.skeleton.write(index * PETAL_ROWS.length + j, this.across, this.up, this.way, this.c)
      this.here.addScaledVector(this.way, ((PETAL_ROWS[j + 1] ?? 1) - row) * length)
      this.here.y = Math.max(this.here.y, Math.min(floor, at.y))
    })
  }
}

/**
 * Paints a machine whose joints move against each other: all plain paint becomes one draw call, while patterned
 * and glowing pieces stay meshes of their own on their joint. The joints live anywhere under `root`; one that is
 * not visible hides its pieces. `reach` is the radius of a sphere around `root` that always contains everything.
 * Call the result whenever a joint has moved.
 */
export function jointed(root: THREE.Object3D, reach: number, pieces: ReadonlyArray<readonly [joint: THREE.Object3D, paint: Assembly]>): () => void {
  const plain = ink({ local: true, vertexColors: true })
  const joints: THREE.Object3D[] = []
  const shapes: THREE.BufferGeometry[] = []
  for (const [joint, paint] of pieces) {
    for (const piece of [...paint.bake().children] as THREE.Mesh[]) {
      if (piece.material !== plain) {
        joint.add(piece)
        continue
      }
      const g = piece.geometry
      const bone = shapes.length
      const parts = g.getAttribute('part') as THREE.BufferAttribute
      const { count } = parts
      for (let i = 0; i < count; i++) parts.setX(i, parts.getX(i) + bone * 1021)
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Array.from({ length: count * 4 }, (_, i) => (i % 4 === 0 ? bone : 0)), 4))
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: count * 4 }, (_, i) => (i % 4 === 0 ? 1 : 0)), 4))
      shapes.push(g)
      joints.push(joint)
    }
  }
  const { mesh, skeleton } = directly(mergeGeometries(shapes), plain, joints.length, reach)
  root.add(mesh)
  const way = new THREE.Matrix4()
  const follow = (): void => {
    joints.forEach((joint, bone) => {
      let seen = true
      way.identity()
      for (let o: THREE.Object3D | null = joint; o && o !== root; o = o.parent) {
        o.updateMatrix()
        way.premultiply(o.matrix)
        seen &&= o.visible
      }
      skeleton.set(bone, seen ? way : way.makeScale(0, 0, 0))
    })
  }
  follow()
  return follow
}

/** Water drops in flight; each is posed every frame. */
export class Drops {
  readonly mesh: THREE.InstancedMesh
  private readonly matrix = new THREE.Matrix4()
  private readonly turn = new THREE.Quaternion()
  private readonly size = new THREE.Vector3()
  private readonly way = new THREE.Vector3()
  private readonly up = new THREE.Vector3(0, 1, 0)

  constructor(
    readonly count: number,
    reach: number,
    color: string = SHINE,
  ) {
    this.mesh = shaded(new THREE.InstancedMesh(DROP, ink({ color, local: true, hatch: 0, glow: 0.35 }), count), false)
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), reach)
    for (let i = 0; i < count; i++) this.hide(i)
  }

  /** `way` is the flight direction and need not be normalised. */
  put(index: number, at: THREE.Vector3, way: THREE.Vector3, size: number): void {
    const speed = this.way.copy(way).length()
    if (speed > 0.001) this.turn.setFromUnitVectors(this.up, this.way.multiplyScalar(1 / speed))
    const stretch = 1 + Math.min(1.1, speed * 0.14)
    this.size.set(size, size * stretch, size)
    this.mesh.setMatrixAt(index, this.matrix.compose(at, this.turn, this.size))
    this.mesh.instanceMatrix.needsUpdate = true
  }

  hide(index: number): void {
    this.mesh.setMatrixAt(index, this.matrix.makeScale(0.0001, 0.0001, 0.0001).setPosition(0, -2, 0))
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

const DROP = new THREE.SphereGeometry(1, 8, 6)

/** White heaps where water lands; each is posed every frame. */
export class Foam {
  readonly mesh: THREE.InstancedMesh
  private readonly matrix = new THREE.Matrix4()

  constructor(
    readonly count: number,
    reach: number,
  ) {
    this.mesh = shaded(new THREE.InstancedMesh(HEAP, ink({ color: FOAM, local: true, hatch: 0.2 }), count), false)
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), reach)
  }

  /** A heap of radius `size` around `at`; 0 hides it. */
  put(index: number, at: THREE.Vector3, size: number): void {
    const s = Math.max(size, 0.0001)
    this.mesh.setMatrixAt(index, this.matrix.makeScale(s * 1.15, s * 0.85, s * 1.15).setPosition(at))
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

const HEAP = new THREE.SphereGeometry(1, 10, 7)

/** A pool of water whose rim creeps outwards in uneven lobes. */
export class Puddle {
  readonly mesh: THREE.SkinnedMesh
  private readonly skeleton: DirectSkeleton
  private readonly lobes: readonly number[]
  private readonly x = new THREE.Vector3()
  private readonly y = new THREE.Vector3()
  private readonly z = new THREE.Vector3()
  private readonly at = new THREE.Vector3()

  /** `lobes` holds how early each part of the rim advances, 0 = first, 1 = last. */
  constructor(radius: number, lobes: readonly number[], material: THREE.Material, wobble = 0.12) {
    this.lobes = lobes
    const around = lobes.length * 6
    const steps = [0.3, 0.62, 0.9, 0.97, 1]
    const lift = [1, 1, 0.92, 0.5, -1.2]
    const position: number[] = [0, 0, 0]
    const normal: number[] = [0, 1, 0]
    const skinIndex: number[] = [0, 0, 0, 0]
    const skinWeight: number[] = [1, 0, 0, 0]
    const index: number[] = []
    const thick = 0.035
    steps.forEach((s, ring) => {
      for (let k = 0; k < around; k++) {
        const a = (k / around) * Math.PI * 2
        const bump = 1 + wobble * (Math.sin(a * 3 + 1.3) * 0.6 + Math.sin(a * 7 + 0.4) * 0.4)
        const r = s * radius * bump
        position.push(Math.cos(a) * r, ((lift[ring] as number) - 1) * thick, Math.sin(a) * r)
        const slope = ring < 2 ? 0 : ring === 2 ? 0.15 : 0.8
        const l = Math.hypot(1, slope)
        normal.push((Math.cos(a) * slope) / l, 1 / l, (Math.sin(a) * slope) / l)
        const f = (k / around) * lobes.length
        const i0 = Math.floor(f) % lobes.length
        const w = f - Math.floor(f)
        const e = w * w * (3 - 2 * w)
        skinIndex.push(1 + i0, 1 + ((i0 + 1) % lobes.length), 0, 0)
        skinWeight.push(1 - e, e, 0, 0)
        const next = (k + 1) % around
        const here = 1 + ring * around
        if (ring === 0) index.push(0, here + next, here + k)
        else index.push(here - around + k, here - around + next, here + k, here - around + next, here + next, here + k)
      }
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4))
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4))
    g.setIndex(index)
    const { mesh, skeleton } = directly(g, material, lobes.length + 1, radius * 1.3)
    this.mesh = mesh
    this.skeleton = skeleton
    this.spread(0, 0)
  }

  /** `level` 0..1 is how far the rim has crept; `height` lifts the surface above the ground. */
  spread(level: number, height: number): void {
    this.mesh.visible = level > 0.004
    this.y.set(0, 1, 0)
    const pose = (bone: number, s: number): void => {
      this.x.set(s, 0, 0)
      this.z.set(0, 0, s)
      this.at.set(0, height, 0)
      this.skeleton.write(bone, this.x, this.y, this.z, this.at)
    }
    let sum = 0
    this.lobes.forEach((late, i) => {
      const t = Math.min(1, Math.max(0, level * 1.35 - late * 0.35))
      const s = 0.04 + 0.96 * (1 - (1 - t) * (1 - t))
      sum += s
      pose(i + 1, s * Math.min(1, level * 12))
    })
    pose(0, sum / this.lobes.length)
  }
}
