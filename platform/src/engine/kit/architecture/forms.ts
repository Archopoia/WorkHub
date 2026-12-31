import * as THREE from 'three'
import { creased } from '@/engine/kit/rocks'
import { paint } from '@/engine/render/palette'

/**
 * Geometry shared by everything the lost civilisation built: lofts, lobed turnings,
 * bones, coils and walls pierced by its water-drop arches.
 */

export const TAU = Math.PI * 2

export type Point = readonly [number, number, number]

/** A point at a distance and direction from the middle: 0 looks to the front (+z), a quarter turn to +x. */
export function polar(radius: number, angle: number, y = 0): Point {
  return [Math.sin(angle) * radius, y, Math.cos(angle) * radius]
}

/** Mixes two painted colours. */
export function blend(a: string, b: string, t: number): string {
  return `#${paint(a).lerp(paint(b), t).getHexString(THREE.LinearSRGBColorSpace)}`
}

/** Faces laid one by one, each with its own ink part and, if wanted, its own paint. */
export class Skin {
  /** Neighbouring faces with different numbers are kept apart by a contour. */
  part = 0
  private readonly positions: number[] = []
  private readonly parts: number[] = []
  private readonly colors: number[] = []
  private dye = new THREE.Color(1, 1, 1)

  /** Paint of the faces that follow; it multiplies the colour of the whole piece. */
  tint(color: string): this {
    this.dye = paint(color)
    return this
  }

  triangle(a: Point, b: Point, c: Point): void {
    if (same(a, b) || same(b, c) || same(c, a)) return
    this.positions.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) {
      this.parts.push(this.part)
      this.colors.push(this.dye.r, this.dye.g, this.dye.b)
    }
  }

  quad(a: Point, b: Point, c: Point, d: Point): void {
    this.triangle(a, b, c)
    this.triangle(a, c, d)
  }

  /** Fills a convex outline that runs counter-clockwise as seen from outside. */
  fan(outline: readonly Point[]): void {
    const centre: [number, number, number] = [0, 0, 0]
    for (const p of outline) for (let k = 0; k < 3; k++) centre[k as 0 | 1 | 2] += (p[k as 0 | 1 | 2] as number) / outline.length
    for (let i = 0; i < outline.length; i++) this.triangle(outline[i] as Point, outline[(i + 1) % outline.length] as Point, centre)
  }

  /**
   * Skin over rows of points. Seen from outside the points of a row run to the right and
   * the rows run upwards. `partOf` separates slices (and bands, in steps of a thousand);
   * `tints` paints the slices in turn.
   */
  loft(rows: ReadonlyArray<readonly Point[]>, options: { closed?: boolean; partOf?: (column: number, row: number) => number; tints?: readonly string[] } = {}): void {
    const { closed = false, partOf, tints } = options
    const base = this.part
    const before = this.dye
    const paints = tints?.map(paint)
    for (let j = 0; j + 1 < rows.length; j++) {
      const low = rows[j] as readonly Point[]
      const high = rows[j + 1] as readonly Point[]
      const n = low.length
      for (let i = 0; i < (closed ? n : n - 1); i++) {
        const k = (i + 1) % n
        const id = partOf?.(i, j) ?? 0
        this.part = base + id
        if (paints) this.dye = paints[(id % 1000) % paints.length] as THREE.Color
        this.quad(low[i] as Point, low[k] as Point, high[k] as Point, high[i] as Point)
      }
    }
    this.part = base
    this.dye = before
  }

  /** Finished geometry; edges sharper than `angle` stay crisp. */
  build(angle = 0.6): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('part', new THREE.Float32BufferAttribute(this.parts, 1))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    return creased(g, angle)
  }
}

function same(a: Point, b: Point): boolean {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-5
}

/** Moves every corner of a finished piece and finds its edges again: sagging, bending, leaning. */
export function reshape(geometry: THREE.BufferGeometry, move: (x: number, y: number, z: number) => Point, angle = 0.6): THREE.BufferGeometry {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < position.count; i++) position.setXYZ(i, ...move(position.getX(i), position.getY(i), position.getZ(i)))
  geometry.deleteAttribute('normal')
  return creased(geometry, angle)
}

export type Profile = ReadonlyArray<readonly [number, number]>

export interface RevolveOptions {
  sides?: number
  /** Covered part of the circle. */
  from?: number
  to?: number
  /** Multiplies the radius by direction and by position along the profile (0..1): lobes, roots, flutes. */
  shape?: (angle: number, t: number) => number
  /** Slices separated by a contour. */
  gores?: number
  /** Paint of the slices, in turn. */
  tints?: readonly string[]
  /** Profile rows at which a new band begins, drawn apart by a contour. */
  bands?: readonly number[]
  /** Turns each row a little further, radians over the whole profile. */
  twist?: number
  angle?: number
}

/** Turned piece from [radius, height] pairs, bottom to top on the outside; may be lobed, striped or partial. */
export function revolve(profile: Profile, options: RevolveOptions = {}): THREE.BufferGeometry {
  const { sides = 24, from = 0, to = TAU, shape, gores, tints, bands, twist = 0, angle = 0.6 } = options
  const closed = to - from > TAU - 1e-4
  const columns = closed ? sides : sides + 1
  const skin = new Skin()
  const rows = profile.map(([r, y], j) => {
    const t = profile.length > 1 ? j / (profile.length - 1) : 0
    return Array.from({ length: columns }, (_, i) => {
      const a = from + ((to - from) * i) / sides
      return polar(Math.max(r, 0) * (shape?.(a, t) ?? 1), a + twist * t, y)
    })
  })
  const slice = (i: number): number => (gores ? Math.floor((i * gores) / sides) : 0)
  const band = (j: number): number => (bands ? bands.filter((b) => j >= b).length * 1000 : 0)
  skin.loft(rows, { closed, partOf: (i, j) => slice(i) + band(j), tints })
  return skin.build(angle)
}

/** Fills in a coarse profile with a smooth curve through its points. */
export function smoothProfile(keys: Profile, rows: number): Profile {
  const curve = new THREE.CatmullRomCurve3(
    keys.map(([r, y]) => new THREE.Vector3(r, y, 0)),
    false,
    'centripetal',
  )
  return curve.getPoints(rows).map((p) => [p.x, p.y] as const)
}

export interface CrustOptions {
  sides?: number
  thickness: number
  /** Cells of the shell that are still there. */
  keep?: (column: number, row: number) => boolean
  /** Unevenness of the cells, so that breaks look torn. */
  ragged?: number
  /** Slices separated by a contour. */
  gores?: number
  tints?: readonly string[]
  /** Paint of the inside and of the broken edges. */
  lining?: string
  angle?: number
}

/** A turned shell with real thickness, inside and out, from which pieces may be missing. */
export function crust(profile: Profile, options: CrustOptions): THREE.BufferGeometry {
  const { sides = 32, thickness, keep = () => true, ragged = 0, gores, tints, lining, angle = 0.8 } = options
  const rows = profile.length - 1
  const pointAt = (i: number, j: number, inset: number): Point => {
    const edge = j <= 0 || j >= rows
    const k = ((i % sides) + sides) % sides
    const v = Math.min(rows, Math.max(0, j + (edge ? 0 : ragged * Math.sin(k * 12.9898 + j * 78.233))))
    const a = ((k + ragged * Math.sin(k * 39.346 + j * 11.135)) / sides) * TAU
    const low = Math.min(rows - 1, Math.floor(v))
    const [r0, y0] = profile[low] as readonly [number, number]
    const [r1, y1] = profile[low + 1] as readonly [number, number]
    const l = Math.hypot(r1 - r0, y1 - y0) || 1
    const r = r0 + (r1 - r0) * (v - low) - ((y1 - y0) / l) * inset
    const y = y0 + (y1 - y0) * (v - low) + ((r1 - r0) / l) * inset
    return polar(Math.max(0, r), a, y)
  }
  const there = (i: number, j: number): boolean => j >= 0 && j < rows && keep(((i % sides) + sides) % sides, j)
  const paints = tints ?? ['#ffffff']
  const skin = new Skin()
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < sides; i++) {
      if (!there(i, j)) continue
      const [a, b, c, d] = [pointAt(i, j, 0), pointAt(i + 1, j, 0), pointAt(i + 1, j + 1, 0), pointAt(i, j + 1, 0)]
      const [e, f, g, h] = [pointAt(i, j, thickness), pointAt(i + 1, j, thickness), pointAt(i + 1, j + 1, thickness), pointAt(i, j + 1, thickness)]
      const slice = gores ? Math.floor((i * gores) / sides) : 0
      skin.part = slice
      skin.tint(paints[slice % paints.length] as string)
      skin.quad(a, b, c, d)
      skin.part = 100
      skin.tint(lining ?? (paints[0] as string))
      skin.quad(f, e, h, g)
      skin.part = 200
      if (!there(i, j - 1)) skin.quad(e, f, b, a)
      if (!there(i, j + 1)) skin.quad(d, c, g, h)
      if (!there(i - 1, j)) skin.quad(e, a, d, h)
      if (!there(i + 1, j)) skin.quad(b, f, g, c)
    }
  }
  return skin.build(angle)
}

export interface RingOptions {
  inner: number
  outer: number
  bottom: number
  top: number
  from?: number
  to?: number
  sides?: number
  /** The top surface may lean: extra height at the inner edge. */
  slope?: number
  /** Slices separated by a contour. */
  gores?: number
  tints?: readonly string[]
}

/** Flat ring or part of one with real thickness: steps, balconies, kerbs. */
export function ring(options: RingOptions): THREE.BufferGeometry {
  const { inner, outer, bottom, top, from = 0, to = TAU, sides = 32, slope = 0, gores, tints } = options
  const closed = to - from > TAU - 1e-4
  const columns = closed ? sides : sides + 1
  const row = (r: number, y: number): Point[] => Array.from({ length: columns }, (_, i) => polar(r, from + ((to - from) * i) / sides, y))
  const rows = inner > 0.001 ? [row(inner, bottom), row(outer, bottom), row(outer, top), row(inner, top + slope), row(inner, bottom)] : [row(0, bottom), row(outer, bottom), row(outer, top), row(0, top + slope)]
  const skin = new Skin()
  skin.loft(rows, { closed, partOf: gores ? (i) => Math.floor((i * gores) / sides) : undefined, tints })
  if (!closed) {
    for (const [i, start] of [
      [0, true],
      [columns - 1, false],
    ] as const) {
      const [a, b, c, d] = [0, 1, 2, 3].map((k) => (rows[k] as Point[])[i] as Point) as [Point, Point, Point, Point]
      if (start) skin.quad(a, b, c, d)
      else skin.quad(b, a, d, c)
    }
  }
  return skin.build(0.6)
}

/** Plan of a rectangle with rounded corners, going round like `polar`. */
export function roundedPlan(halfX: number, halfZ: number, corner: number, perCorner = 6): Array<readonly [number, number]> {
  const r = Math.max(0.001, Math.min(corner, halfX, halfZ))
  const out: Array<readonly [number, number]> = []
  const centres = [
    [halfX - r, halfZ - r, 0],
    [halfX - r, -(halfZ - r), 1],
    [-(halfX - r), -(halfZ - r), 2],
    [-(halfX - r), halfZ - r, 3],
  ] as const
  for (const [cx, cz, quarter] of centres) {
    for (let i = 0; i <= perCorner; i++) {
      const a = ((quarter + i / perCorner) * Math.PI) / 2
      out.push([cx + Math.sin(a) * r, cz + Math.cos(a) * r])
    }
  }
  return out
}

/**
 * A mass of rounded-rectangle plan raised through [inset, height] rows, bottom to top.
 * Negative insets swell outwards. The last row is closed with a lid.
 */
export function loaf(halfX: number, halfZ: number, corner: number, rows: Profile, options: { perCorner?: number; angle?: number; open?: boolean } = {}): THREE.BufferGeometry {
  const { perCorner = 6, angle = 0.6, open = false } = options
  const skin = new Skin()
  const lines = rows.map(([inset, y]) => {
    const hx = Math.max(0.02, halfX - inset)
    const hz = Math.max(0.02, halfZ - inset)
    return roundedPlan(hx, hz, Math.max(0.01, corner - inset), perCorner).map(([x, z]) => [x, y, z] as Point)
  })
  skin.loft(lines, { closed: true })
  if (!open) skin.fan(lines[lines.length - 1] as Point[])
  return skin.build(angle)
}

export interface LimbOptions {
  sides?: number
  steps?: number
  /** Normal of the plane the limb bends in; keeps flattened limbs from twisting. */
  side?: Point
  /** Thickness along `side` relative to the radius. */
  flat?: number
  /** Part numbers change this many times along the limb: joints, segments. */
  joints?: number
  tints?: readonly string[]
  /** Leaves the far end open: horns, mouths. */
  open?: boolean
}

/** Bone, root, rib or buttress: a tube through points whose radius follows the list of radii. */
export function limb(path: readonly Point[], radii: readonly number[], options: LimbOptions = {}): THREE.BufferGeometry {
  const { sides = 10, steps = Math.max(8, path.length * 5), side, flat = 1, joints, tints, open = false } = options
  const curve = new THREE.CatmullRomCurve3(
    path.map((p) => new THREE.Vector3(...p)),
    false,
    'centripetal',
  )
  const frames = side ? null : curve.computeFrenetFrames(steps, false)
  const b = new THREE.Vector3()
  const n = new THREE.Vector3()
  const rows: Point[][] = []
  for (let k = 0; k <= steps; k++) {
    const t = k / steps
    const p = curve.getPointAt(t)
    const tangent = curve.getTangentAt(t)
    if (frames) {
      n.copy(frames.normals[k] as THREE.Vector3)
      b.copy(frames.binormals[k] as THREE.Vector3)
    } else {
      b.set(...(side as Point)).normalize()
      n.crossVectors(b, tangent).normalize()
    }
    const s = t * (radii.length - 1)
    const i = Math.min(radii.length - 2, Math.floor(s))
    const f = s - i
    const r = radii.length < 2 ? (radii[0] ?? 0.1) : (radii[i] as number) + ((radii[i + 1] as number) - (radii[i] as number)) * f * f * (3 - 2 * f)
    rows.push(
      Array.from({ length: sides }, (_, j) => {
        const a = (j / sides) * TAU
        const u = Math.cos(a) * r
        const v = Math.sin(a) * r * flat
        return [p.x + n.x * u + b.x * v, p.y + n.y * u + b.y * v, p.z + n.z * u + b.z * v] as Point
      }),
    )
  }
  const skin = new Skin()
  skin.loft(rows, { closed: true, partOf: joints ? (_, j) => Math.floor((j * joints) / steps) : undefined, tints })
  skin.fan((rows[0] as Point[]).slice().reverse())
  if (joints) skin.part = joints - 1
  if (!open) skin.fan(rows[steps] as Point[])
  return skin.build(0.75)
}

export interface CoilOptions {
  /** Radius of the tube at its mouth. */
  mouth: number
  /** Distance of the mouth from the axis. */
  reach: number
  /** Height of the tip above the mouth, along the axis (+y). */
  spire: number
  turns: number
  /** Size left after one turn, 0..1. */
  decay: number
  /** Growth ribs per turn, each kept apart by a contour. */
  ribs?: number
  /** Depth of the grooves between ribs relative to the tube. */
  groove?: number
  sides?: number
  /** Rings per rib. */
  detail?: number
  /** Stretches the tube along the axis. */
  tall?: number
  /** Widening of the lip. */
  flare?: number
  tints?: readonly string[]
  /** Paint of the throat; without it the mouth has no inside and must be closed by something else. */
  lining?: string
}

/**
 * A snail shell. The axis is +y through the origin, the mouth opens at the front-right
 * (angle 0, looking along -x) and the coil winds up to the tip.
 */
export function coil(options: CoilOptions): THREE.BufferGeometry {
  const { mouth, reach, spire, turns, decay, ribs = 14, groove = 0.05, sides = 20, detail = 2, tall = 1, flare = 0, tints, lining } = options
  const steps = Math.round(turns * ribs * detail)
  const row = (k: number, inset: number): Point[] => {
    const theta = (k / (ribs * detail)) * TAU
    const s = Math.pow(decay, theta / TAU)
    const phase = (k % detail) / detail
    const ridge = 1 - groove * Math.pow(Math.abs(1 - 2 * phase), 2)
    const lip = 1 + flare * Math.pow(Math.max(0, 1 - theta / 0.7), 2)
    const a = mouth * s * ridge * lip - inset
    return Array.from({ length: sides }, (_, i) => {
      const f = (i / sides) * TAU
      const rr = Math.max(0, reach * s + Math.cos(f) * a)
      return [Math.sin(theta) * rr, spire * (1 - s) + Math.sin(f) * a * tall, Math.cos(theta) * rr] as Point
    })
  }
  const rows = Array.from({ length: steps + 1 }, (_, j) => row(steps - j, 0))
  const skin = new Skin()
  skin.loft(rows, { closed: true, partOf: (_, j) => Math.floor((steps - j - 0.5) / detail), tints })
  if (lining) {
    const deep = Math.min(steps, Math.round(0.45 * ribs * detail))
    skin.part = steps + 1
    skin.tint(lining)
    skin.loft([rows[steps] as Point[], ...Array.from({ length: deep + 1 }, (_, k) => row(k, mouth * 0.05))], { closed: true })
  }
  return skin.build(0.9)
}

/** The stretch of a limb's path between two of its parts, 0..1: for collars and lashings around bent limbs. */
export function stretchOf(path: readonly Point[], from: number, to: number): Point[] {
  const curve = new THREE.CatmullRomCurve3(
    path.map((p) => new THREE.Vector3(...p)),
    false,
    'centripetal',
  )
  return [0, 0.5, 1].map((t) => curve.getPointAt(from + (to - from) * t).toArray())
}

export interface SepalOptions {
  /** Half of its opening where it is widest, radians. */
  spread: number
  thickness?: number
  columns?: number
}

/** A pointed leaf bent around the y axis along a profile: buds, husks, crowns. Its middle looks to the front. */
export function sepal(profile: Profile, { spread, thickness = 0.2, columns = 6 }: SepalOptions): THREE.BufferGeometry {
  const last = profile.length - 1
  const rows = profile.map(([r, y], j) => {
    const v = j / last
    const half = spread * (0.8 + 0.9 * v * (1 - v)) * Math.sqrt(Math.max(0, 1 - Math.pow(v, 2.6)))
    const line = (inset: number): Point[] =>
      Array.from({ length: columns + 1 }, (_, i) => {
        const u = (2 * i) / columns - 1
        return polar(Math.max(0.01, r - inset + thickness * 0.8 * (1 - Math.abs(u)) * Math.min(1, half / spread)), u * half, y)
      })
    return [...line(0), ...line(thickness).reverse()]
  })
  const skin = new Skin()
  skin.loft(rows, { closed: true })
  return skin.build(0.5)
}

export interface ScallopOptions {
  radius: number
  /** Radius of the hinge at the foot. */
  hinge?: number
  /** Total opening of the fan, radians. */
  spread?: number
  ribs?: number
  /** Depth of the corrugation at the rim. */
  fold?: number
  /** How far the rim curls forward. */
  cup?: number
  thickness?: number
  tints?: readonly string[]
}

/** A standing fan shell in the xy plane, hinge at the origin, hollow side towards +z. */
export function scallop(options: ScallopOptions): THREE.BufferGeometry {
  const { radius, hinge = radius * 0.08, spread = 2.6, ribs = 9, fold = radius * 0.05, cup = radius * 0.3, thickness = 0.16, tints } = options
  const detail = 4
  const columns = ribs * detail
  const rings = 7
  const at = (i: number, j: number, back: number): Point => {
    const u = i / columns
    const v = j / rings
    const a = (0.5 - u) * spread
    const phase = Math.abs((((i % detail) / detail) * 2) - 1)
    const wave = 1 - phase * phase
    const edge = 1 + 0.07 * wave * v
    const r = hinge + (radius * edge - hinge) * v
    const z = cup * v * v - fold * wave * v * 1.6 - back * thickness
    return [-Math.sin(a) * r, Math.cos(a) * r, z]
  }
  const front = new Skin()
  const rowsFront = Array.from({ length: rings + 1 }, (_, j) => Array.from({ length: columns + 1 }, (_, i) => at(i, j, 0)))
  const rowsBack = Array.from({ length: rings + 1 }, (_, j) => Array.from({ length: columns + 1 }, (_, i) => at(columns - i, j, 1)))
  const slice = (i: number): number => Math.floor(i / detail)
  front.loft(rowsFront, { partOf: slice, tints })
  front.loft(rowsBack, { partOf: (i) => ribs - 1 - slice(i), tints })
  const rimFront = rowsFront[rings] as Point[]
  const rimBack = rimFront.map((_, i) => at(i, rings, 1))
  front.part = ribs + 1
  front.loft([rimFront, rimBack])
  const leftFront = rowsFront.map((r) => r[0] as Point)
  const leftBack = leftFront.map((_, j) => at(0, j, 1))
  front.loft([leftFront, leftBack])
  const rightFront = rowsFront.map((r) => r[columns] as Point)
  const rightBack = rightFront.map((_, j) => at(columns, j, 1))
  front.loft([rightBack, rightFront])
  return front.build(0.5)
}

export interface BoatOptions {
  length: number
  beam: number
  depth: number
  /** How far bow and stern rise above the middle. */
  sheer?: number
  /** Planks between keel and gunwale. */
  strakes?: number
  /** Paint of the planks, in turn. */
  tints?: readonly string[]
  /** Paint of the inside. */
  lining?: string
  thickness?: number
}

/** A point of a boat's skin: `t` from stern (-1) to bow (1), `f` from keel (0) to gunwale (1). */
export function boatPoint({ length, beam, depth, sheer = depth * 0.5 }: Pick<BoatOptions, 'length' | 'beam' | 'depth' | 'sheer'>, t: number, f: number, inset = 0): Point {
  const end = Math.abs(t)
  const a = (f * Math.PI) / 2
  const wide = Math.max(0, (beam / 2) * Math.pow(Math.max(0, 1 - Math.pow(end, 2.6)), 0.7) - inset)
  const gunwale = sheer * Math.pow(end, 2.6)
  const keel = -(depth - inset) * Math.pow(Math.max(0, 1 - Math.pow(end, 4)), 0.8)
  return [t * (length / 2 - inset * 1.5), gunwale + keel * Math.pow(Math.max(0, Math.cos(a)), 0.85), wide * Math.pow(Math.sin(a), 0.72)]
}

/** An open boat along x with its gunwale at y = 0 and its keel below. Turned over it becomes a roof. */
export function boat(options: BoatOptions): THREE.BufferGeometry {
  const { strakes = 5, tints, lining, thickness = 0.12 } = options
  const stations = 22
  const rows = strakes * 2
  const at = (i: number, j: number, inset: number): Point => boatPoint(options, (2 * i) / stations - 1, j / rows, inset)
  const skin = new Skin()
  const line = (j: number, inset: number): Point[] => Array.from({ length: stations + 1 }, (_, i) => at(i, j, inset))
  const mirror = (row: readonly Point[]): Point[] => row.map(([x, y, z]) => [-x, y, -z] as Point)
  const outer = Array.from({ length: rows + 1 }, (_, j) => line(j, 0))
  const inner = Array.from({ length: rows + 1 }, (_, j) => line(rows - j, thickness))
  const plank = (_: number, j: number): number => Math.floor(j / 2)
  for (const side of [outer, outer.map(mirror)]) skin.loft(side, { partOf: plank, tints })
  if (lining) skin.tint(lining)
  skin.part = 100
  for (const side of [inner, inner.map(mirror)]) skin.loft(side)
  skin.part = 200
  const rim = [line(rows, 0), line(rows, thickness)]
  for (const side of [rim, rim.map(mirror)]) skin.loft(side)
  return skin.build(0.5)
}

export interface CanopyOptions {
  /** How far the middle hangs. */
  sag?: number
  stripes?: number
  tints?: readonly string[]
  /** Length of the scalloped hem along the front edge. */
  hem?: number
}

/** Stretched cloth between four corners: back left, back right, front right, front left. */
export function canopy(corners: readonly [Point, Point, Point, Point], options: CanopyOptions = {}): THREE.BufferGeometry {
  const { sag = 0.3, stripes = 6, tints, hem = 0 } = options
  const [a, b, c, d] = corners
  const columns = stripes * 2
  const rows = 7
  const at = (i: number, j: number): Point => {
    const u = i / columns
    const v = j / rows
    const mix = (k: 0 | 1 | 2): number => (d[k] + (c[k] - d[k]) * u) * (1 - v) + (a[k] + (b[k] - a[k]) * u) * v
    return [mix(0), mix(1) - sag * Math.sin(Math.PI * v) * (0.75 + 0.25 * Math.sin(Math.PI * u)), mix(2)]
  }
  const line = (j: number): Point[] => Array.from({ length: columns + 1 }, (_, i) => at(i, j))
  const skin = new Skin()
  const partOf = (i: number): number => Math.floor(i / 2)
  skin.loft(Array.from({ length: rows + 1 }, (_, j) => line(j)), { partOf, tints })
  if (hem > 0) {
    const edge = line(0)
    skin.loft([edge.map((p, i) => [p[0], p[1] - hem * (i % 2 ? 1 : 0.35), p[2] + hem * 0.12] as Point), edge], { partOf, tints })
  }
  return skin.build(0.9)
}

export interface LumpOptions {
  sides?: number
  rows?: number
  bumps?: number
  flatFoot?: boolean
  /** Number of puffs around: foliage and clouds instead of boulders. */
  puffs?: number
}

/** Lumpy round mass: shrubs, boulders of clay, sacks. */
export function lump(radius: Point, seed: number, options: LumpOptions = {}): THREE.BufferGeometry {
  const { sides = 12, rows = 7, bumps = 0.09, flatFoot = false, puffs = 0 } = options
  const skin = new Skin()
  const lines: Point[][] = []
  for (let j = 0; j <= rows; j++) {
    const f = (j / rows) * Math.PI
    lines.push(
      Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * TAU
        const puff = puffs ? 0.24 * Math.abs(Math.sin((a * puffs) / 2 + seed + Math.floor(f * 1.9) * 1.1)) * Math.abs(Math.sin(f * 2.85 + 0.35)) : 0
        const wob = 1 + puff + bumps * (Math.sin(a * 3 + seed * 1.7 + f * 2) + Math.sin(a * 2 - seed * 2.3 + f * 5) * 0.8)
        const r = Math.sin(f) * wob
        const y = -Math.cos(f) * (1 + bumps * Math.sin(a * 2 + seed))
        return [Math.sin(a) * r * radius[0], (flatFoot ? Math.max(y, -0.35) : y) * radius[1], Math.cos(a) * r * radius[2]] as Point
      }),
    )
  }
  skin.loft(lines, { closed: true })
  return skin.build(1.2)
}

export interface FlightOptions {
  width: number
  steps: number
  rise: number
  run: number
  /** How far the mass goes below the lowest step. */
  sink?: number
}

/** A solid straight flight: the top step ends at z = 0, the foot comes out towards +z. */
export function flight({ width, steps, rise, run, sink = 1 }: FlightOptions): THREE.BufferGeometry {
  const w = width / 2
  const skin = new Skin()
  for (let k = 0; k < steps; k++) {
    const y = (k + 1) * rise
    const front = (steps - k) * run
    const back = front - run
    const low = k * rise - (k === 0 ? sink : 0)
    skin.quad([-w, y, front], [w, y, front], [w, y, back], [-w, y, back])
    skin.quad([-w, low, front], [w, low, front], [w, y, front], [-w, y, front])
    skin.quad([w, -sink, front], [w, -sink, back], [w, y, back], [w, y, front])
    skin.quad([-w, -sink, back], [-w, -sink, front], [-w, y, front], [-w, y, back])
  }
  const top = steps * rise
  skin.quad([w, -sink, 0], [-w, -sink, 0], [-w, top, 0], [w, top, 0])
  return skin.build(0.3)
}

/** A cut stone with knocked corners, standing on y = 0. */
export function block(width: number, height: number, depth: number, jitter: (range: number) => number = () => 0): THREE.BufferGeometry {
  const corner = (x: number, y: number, z: number): Point => [(x * width) / 2 + jitter(width * 0.07), y * height + jitter(height * 0.07), (z * depth) / 2 + jitter(depth * 0.07)]
  const [a, b, c, d] = [corner(-1, 0, 1), corner(1, 0, 1), corner(1, 0, -1), corner(-1, 0, -1)]
  const [e, f, g, h] = [corner(-1, 1, 1), corner(1, 1, 1), corner(1, 1, -1), corner(-1, 1, -1)]
  const skin = new Skin()
  skin.quad(a, b, f, e)
  skin.quad(b, c, g, f)
  skin.quad(c, d, h, g)
  skin.quad(d, a, e, h)
  skin.quad(e, f, g, h)
  skin.quad(d, c, b, a)
  return skin.build(0.2)
}
