import * as THREE from 'three'
import { bake } from '@/engine/kit/bake'
import { PAINT } from '@/engine/kit/paint'
import { creased } from '@/engine/kit/rocks'
import { turned } from '@/engine/kit/shapes'
import { ink, type InkOptions } from '@/engine/render/InkMaterial'
import { paint } from '@/engine/render/palette'

/**
 * Pieces and habits shared by all waterworks machines. The people who built them shaped every
 * machine after a creature of the vanished sea, so each one can be told apart by its outline.
 */

/** A place or a turn as x, y, z. */
export type Vec3 = readonly [number, number, number]

/** Where the hands of the person working a machine go; both objects travel with the moving part. */
export interface Grips {
  right: THREE.Object3D
  left: THREE.Object3D
}

/** One colour, or a colour for every face from the middle of that face and its number. */
type Coat = string | ((x: number, y: number, z: number, face: number) => string)

/** How a painted piece is drawn. The colour comes from the piece, not from here. */
export type Surface = Omit<InkOptions, 'color' | 'vertexColors'>

/** A full turn in radians. */
export const TAU = Math.PI * 2
const HERE: Vec3 = [0, 0, 0]
const UP = new THREE.Vector3(0, 1, 0)

/** Collects painted pieces that never move against each other; colours are free, only patterns cost draw calls. */
export class Assembly {
  private readonly root = new THREE.Group()

  add(geometry: THREE.BufferGeometry, coat: Coat, at: Vec3 = HERE, turn: Vec3 = HERE, surface: Surface = {}): this {
    const mesh = new THREE.Mesh(coated(geometry, coat), ink({ local: true, ...surface, vertexColors: true }))
    mesh.position.set(...at)
    mesh.rotation.set(...turn)
    if (surface.glow === 1) mesh.userData['noShadow'] = true
    this.root.add(mesh)
    return this
  }

  /** One group holding one mesh per pattern. */
  bake(parent?: THREE.Object3D): THREE.Group {
    const group = bake(this.root)
    parent?.add(group)
    return group
  }
}

/** For a mesh that is not baked: it takes shadows, and casts one unless it is water lying flat, light, or tiny. */
export function shaded<T extends THREE.Mesh>(mesh: T, casts = true): T {
  mesh.castShadow = casts
  mesh.receiveShadow = true
  return mesh
}

/** Copy of a shape that carries its colours, ready for a material with vertex colours. */
export function coated(source: THREE.BufferGeometry, coat: Coat): THREE.BufferGeometry {
  const from = typeof coat === 'string' || !source.index ? source : source.toNonIndexed()
  const g = new THREE.BufferGeometry()
  g.setIndex(from.index)
  for (const name of ['position', 'normal', 'part']) {
    const attribute = from.getAttribute(name)
    if (attribute) g.setAttribute(name, attribute)
  }
  const pos = from.getAttribute('position')
  const colors = new Float32Array(pos.count * 3)
  if (typeof coat === 'string') {
    const c = paint(coat)
    for (let i = 0; i < pos.count; i++) colors.set([c.r, c.g, c.b], i * 3)
  } else {
    const pots = new Map<string, THREE.Color>()
    for (let i = 0; i < pos.count; i += 3) {
      const mid = (get: (k: number) => number): number => (get(i) + get(i + 1) + get(i + 2)) / 3
      const name = coat(mid((k) => pos.getX(k)), mid((k) => pos.getY(k)), mid((k) => pos.getZ(k)), i / 3)
      let c = pots.get(name)
      if (!c) pots.set(name, (c = paint(name)))
      for (let k = 0; k < 3; k++) colors.set([c.r, c.g, c.b], (i + k) * 3)
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return g
}

/** Empty object at a place on a moving part: a grip, a hook, a socket. */
export function anchor(parent: THREE.Object3D, at: Vec3): THREE.Object3D {
  const o = new THREE.Object3D()
  o.position.set(...at)
  parent.add(o)
  return o
}

/** Turning or sliding part of a machine. */
export function joint(parent: THREE.Object3D, at: Vec3 = HERE, turn: Vec3 = HERE): THREE.Group {
  const g = new THREE.Group()
  g.position.set(...at)
  g.rotation.set(...turn)
  parent.add(g)
  return g
}

/** Straight round bar between two points. */
export function rod(a: Vec3, b: Vec3, r0: number, r1 = r0, sides = 8): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a)
  const way = new THREE.Vector3(...b).sub(from)
  const length = way.length()
  const g = new THREE.CylinderGeometry(r1, r0, length, sides, 1).translate(0, length / 2, 0)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way.normalize()))
  return g.translate(...a)
}

/** One point on the spine of a `loft`. */
export interface Knot {
  at: Vec3
  /** Half thickness of the body here. */
  r: number
  /** Width across the `side` axis compared to the thickness, 1 = round. */
  wide?: number
}

/**
 * A smooth body strung along a bent spine: necks, tails, fish, horns. `side` must not run along the
 * spine; faces come in rings of `sides * 2`, tail end last, so a coat can stripe them by number.
 */
export function loft(knots: readonly Knot[], { sides = 12, steps = knots.length * 4, side = [1, 0, 0] as Vec3 } = {}): THREE.BufferGeometry {
  const spine = new THREE.CatmullRomCurve3(knots.map((k) => new THREE.Vector3(...k.at)))
  const size = new THREE.CatmullRomCurve3(knots.map((k) => new THREE.Vector3(k.r, k.wide ?? 1, 0)), false, 'catmullrom', 0.5)
  const positions: number[] = []
  const index: number[] = []
  const x = new THREE.Vector3()
  const z = new THREE.Vector3()
  const across = new THREE.Vector3(...side)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const p = spine.getPoint(t)
    const way = spine.getTangent(t)
    x.copy(across).addScaledVector(way, -across.dot(way)).normalize()
    z.crossVectors(x, way)
    const s = size.getPoint(t)
    const r = Math.max(0.001, s.x)
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * TAU
      const u = Math.cos(a) * r * s.y
      const v = Math.sin(a) * r
      positions.push(p.x + x.x * u + z.x * v, p.y + x.y * u + z.y * v, p.z + x.z * u + z.z * v)
    }
  }
  for (let i = 0; i < steps; i++) {
    for (let k = 0; k < sides; k++) {
      const a = i * sides + k
      const b = i * sides + ((k + 1) % sides)
      index.push(a, a + sides, b, b, a + sides, b + sides)
    }
  }
  const cap = (ring: number, last: boolean): void => {
    const p = spine.getPoint(last ? 1 : 0)
    const centre = positions.length / 3
    positions.push(p.x, p.y, p.z)
    for (let k = 0; k < sides; k++) {
      const a = ring * sides + k
      const b = ring * sides + ((k + 1) % sides)
      if (last) index.push(a, centre, b)
      else index.push(b, centre, a)
    }
  }
  cap(0, false)
  cap(steps, true)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setIndex(index)
  return creased(g, 1)
}

/** Outline of a `petal`, apart from how it bends. */
export interface PetalShape {
  length: number
  width: number
  /** How far its edges turn up, relative to its width. */
  cup?: number
  thick?: number
  /** Below 1 the tip is pointed, above 2 it is square. */
  blunt?: number
}

/** Where the cross rows of points in every petal lie, 0 = root, 1 = tip; closer together where the tip is round. */
export const PETAL_ROWS: readonly number[] = [0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.82, 0.91, 0.975, 1]

/**
 * A thin petal or fin: rooted at the origin, growing along +z, its slope rising by `curl` radians.
 * The first half of its faces is the underside, the second half the upper side.
 */
export function petal({ length, width, curl, cup = 0.2, thick = 0.03, blunt = 1.8 }: PetalShape & { curl: number }): THREE.BufferGeometry {
  const across = 6
  const along = PETAL_ROWS.length - 1
  const row = (j: number): number => PETAL_ROWS[j] ?? 1
  const spine: Array<{ y: number; z: number; a: number }> = []
  let y = 0
  let z = 0
  for (let j = 0; j <= along; j++) {
    const a = curl * Math.pow(row(j), 1.25)
    spine.push({ y, z, a })
    const step = (row(j + 1) - row(j)) * length
    y += Math.sin(a) * step
    z += Math.cos(a) * step
  }
  const half = (t: number): number => {
    const swell = t < 0.45 ? 0.42 + 0.58 * Math.sin((t / 0.45) * Math.PI * 0.5) : Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.45) / 0.55, blunt)))
    return (width / 2) * swell
  }
  const at = (i: number, j: number, lift: number): Vec3 => {
    const s = spine[j] as { y: number; z: number; a: number }
    const u = (i / across) * 2 - 1
    const w = half(row(j))
    const up = cup * w * u * u + lift
    return [u * w, s.y + Math.cos(s.a) * up, s.z - Math.sin(s.a) * up]
  }
  const quads = (lift: number, flip: boolean): number[] => {
    const out: number[] = []
    for (let j = 0; j < along; j++) {
      for (let i = 0; i < across; i++) {
        const [a, b, c, d] = [at(i, j, lift), at(i + 1, j, lift), at(i + 1, j + 1, lift), at(i, j + 1, lift)]
        for (const p of flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) out.push(...p)
      }
    }
    return out
  }
  const rim: number[] = []
  for (const [i, flip] of [[0, false], [across, true]] as const) {
    for (let j = 0; j < along; j++) {
      const [a, b, c, d] = [at(i, j, -thick / 2), at(i, j, thick / 2), at(i, j + 1, thick / 2), at(i, j + 1, -thick / 2)]
      for (const p of flip ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) rim.push(...p)
    }
  }
  const half1 = rim.length / 2
  const g = new THREE.BufferGeometry()
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([...quads(-thick / 2, false), ...rim.slice(0, half1), ...quads(thick / 2, true), ...rim.slice(half1)], 3),
  )
  return creased(g, 0.9)
}

/**
 * A straight twisted horn growing along +y from the origin. Its columns of faces wind around it, so a
 * coat can paint clean spiral stripes with `twistOf`.
 */
export function tusk({
  length, r0, r1, sides = 12, steps = 16, turns = 2,
}: { length: number; r0: number; r1: number; sides?: number; steps?: number; turns?: number }): THREE.BufferGeometry {
  const position: number[] = []
  const index: number[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * TAU + t * turns * TAU
      const r = (r0 + (r1 - r0) * t) * (k % 3 === 0 ? 0.93 : 1)
      position.push(Math.cos(a) * r, t * length, Math.sin(a) * r)
      if (i === steps) continue
      const a0 = i * sides + k
      const b0 = i * sides + ((k + 1) % sides)
      index.push(a0, a0 + sides, b0, b0, a0 + sides, b0 + sides)
    }
  }
  const tip = position.length / 3
  position.push(0, length + r1 * 0.6, 0)
  for (let k = 0; k < sides; k++) index.push(steps * sides + k, tip, steps * sides + ((k + 1) % sides))
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  return creased(g, 1)
}

/** Which of the `sides` winding columns of a tusk a face belongs to. */
export function twistOf(face: number, sides = 12): number {
  return Math.floor((face % (sides * 2)) / 2)
}

const SHELL_RIBS = 11
const SHELL_ROWS = 5

/**
 * One valve of a scallop in the xy plane: ribs fanning down from a hinge above its middle, hollow
 * towards +z. Leaves a gap at the hinge, so give it a plate or a bar, and draw it from both sides.
 */
export function scallop(size: number): THREE.BufferGeometry {
  const position: number[] = []
  const at = (u: number, row: number): Vec3 => {
    const t = 0.16 + 0.84 * row
    const a = (u - 0.5) * 4.4
    const lobe = 1 + 0.06 * Math.abs(Math.cos(u * SHELL_RIBS * Math.PI)) * t
    const r = size * 1.9 * t * lobe * Math.pow(Math.cos(a * 0.42), 1.1)
    const x = Math.sin(a * 0.52) * r * 0.86
    const y = size * 0.92 - Math.cos(a * 0.52) * r
    const d = Math.hypot(x, y) / size
    return [x, y, -0.3 * size * Math.sqrt(Math.max(0, 1.12 - Math.min(1.12, d * d)))]
  }
  for (let i = 0; i < SHELL_RIBS; i++) {
    for (let j = 0; j < SHELL_ROWS; j++) {
      const [u0, u1, t0, t1] = [i / SHELL_RIBS, (i + 1) / SHELL_RIBS, j / SHELL_ROWS, (j + 1) / SHELL_ROWS]
      const [a, b, c, d] = [at(u0, t0), at(u1, t0), at(u1, t1), at(u0, t1)]
      position.push(...a, ...c, ...b, ...a, ...d, ...c)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  return creased(g, 0.7)
}

/** Which rib of a scallop a face belongs to, from one side to the other. */
export function scallopRib(face: number): number {
  return Math.floor(face / (SHELL_ROWS * 2))
}

/** Limewashed stone, the skin of most plinths. */
export const PLASTER: Surface = { pattern: 'plaster' }

/** Turned stone foot of a machine, buried deep enough for any dune. */
export function plinth(radius: number, height: number, sides = 20): THREE.BufferGeometry {
  return turned(
    [
      [radius * 0.98, -1.2],
      [radius, height * 0.22],
      [radius * 0.86, height * 0.4],
      [radius * 0.82, height * 0.78],
      [radius * 0.6, height],
      [0.001, height + 0.01],
    ],
    sides,
  )
}

/** Flat piece cut from an outline in the xy plane, `depth` thick and centred on z = 0. */
export function cutout(shape: THREE.Shape, depth: number, curveSegments = 8): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments })
  g.deleteAttribute('uv')
  return creased(g.translate(0, 0, -depth / 2), 0.5)
}

/** Piece of a flat ring between two angles, for dials and bands. */
export function arcBand(inner: number, outer: number, from: number, to: number, depth: number, segments = 16): THREE.BufferGeometry {
  const s = new THREE.Shape()
  s.absarc(0, 0, outer, from, to, false)
  s.absarc(0, 0, inner, to, from, true)
  return cutout(s, depth, segments)
}

/** Closed outline through points given as [x, y]. */
export function outline(corners: ReadonlyArray<readonly [number, number]>): THREE.Shape {
  return new THREE.Shape(corners.map(([x, y]) => new THREE.Vector2(x, y)))
}

/** Smooth closed outline through points given as [x, y]. */
export function smoothOutline(through: ReadonlyArray<readonly [number, number]>, samples = 6): THREE.Shape {
  const curve = new THREE.CatmullRomCurve3(through.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal')
  return new THREE.Shape(curve.getPoints(through.length * samples).slice(0, -1).map((p) => new THREE.Vector2(p.x, p.y)))
}

/** Of several paints, the one that stands out most from a given colour. */
export function against(color: string, choices: readonly string[] = [PAINT.crimson, PAINT.lemon, PAINT.navy]): string {
  const c = paint(color)
  let best = choices[0] as string
  let far = -1
  for (const choice of choices) {
    const p = paint(choice)
    const d = Math.hypot(p.r - c.r, p.g - c.g, p.b - c.b)
    if (d > far) {
      far = d
      best = choice
    }
  }
  return best
}
