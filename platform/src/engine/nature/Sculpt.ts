import * as THREE from 'three'
import { paint } from '@/engine/render/palette'
import { clamp } from '@/world/noise'

/** Width of a leaf along its length: 0 at the stalk, 1 at the tip; returns 0..1. */
export type Outline = (t: number) => number

/** Broadest a little before the middle, pointed at the tip. */
export const OVAL: Outline = (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.78)), 0.8)
/** Narrow stalk, wide round end. */
export const PADDLE: Outline = (t) => (t < 0.28 ? 0.13 + 0.12 * (t / 0.28) : Math.pow(Math.sin(Math.PI * (0.16 + 0.84 * ((t - 0.28) / 0.72))), 0.62))

export interface Leaf {
  /** Where the leaf leaves its stalk. */
  at: readonly [number, number, number]
  /** Direction it grows towards, radians, 0 = +z. */
  yaw: number
  length: number
  /** Half width at the broadest place. */
  width: number
  /** Angle above the horizon at the stalk, radians. */
  rise: number
  /** How far that angle has dropped at the tip, radians. */
  bend: number
  steps?: number
  outline?: Outline
  /** Edges lifted (positive) or hanging (negative), as a share of the width. */
  fold?: number
  /** Rolls the leaf around its midrib, radians. */
  roll?: number
  /** Notches along the edge, as on a feather; 0 for a plain edge. */
  teeth?: number
  /** How deep the notches go, 0..1. */
  notch?: number
  color: string
  /** Underside; the same colour when omitted. */
  under?: string
  /** Second half of the leaf; the midrib is then inked. */
  half?: string
  part: number
  /** 0 shades like a real leaf, 1 like the surface of one round shape seen from `heart`. */
  soft?: number
  heart?: readonly [number, number, number]
  /** Skips the midrib: half the triangles, for petals and leaves seen from afar. */
  flat?: boolean
  /** Thickness under the midrib as a share of the width: a solid three-sided blade that keeps its line even when seen edge-on. */
  keel?: number
}

export interface Tube {
  color: string
  part: number
  sides?: number
  steps?: number
  /** Colours of successive bands from bottom to top, repeated. */
  bands?: readonly string[]
  /** Colours of successive faces around the tube, repeated: inked ribs. */
  stripes?: readonly string[]
  /** Closes the far end. */
  cap?: boolean
  /** Runs out into a sharp tip. */
  point?: boolean
  /** Squashes the section along one axis. */
  oval?: number
  /** Changes the radius around the tube: ribs, buttresses. */
  flute?: (angle: number, t: number) => number
  /** Shading as part of one round shape seen from `heart`, see Leaf. */
  soft?: number
  heart?: readonly [number, number, number]
}

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)

/**
 * Puts one plant, creature or rock together as a single drawable geometry with vertex
 * colours and ink identities. Colours stay flat inside every face, because the inking pass
 * draws a line wherever a colour changes.
 */
export class Sculpt {
  private readonly position: number[] = []
  private readonly normal: number[] = []
  private readonly color: number[] = []
  private readonly part: number[] = []
  private readonly index: number[] = []
  private readonly paints = new Map<string, THREE.Color>()
  private readonly tint: THREE.Color

  /** `tint` is the typical colour the finished thing will be multiplied with; see `own`. */
  constructor(tint = '#ffffff') {
    this.tint = paint(tint)
  }

  get triangles(): number {
    return this.index.length / 3
  }

  /** A colour that survives the tint: bark, fruit and flower eyes stay themselves while the crown takes the tint. */
  own(color: string): string {
    return `=${color}`
  }

  /** One wedge of a stone ring around the z axis, between two radii and two angles. */
  wedge(from: number, to: number, inner: number, outer: number, depth: number, color: string, part: number, matrix: THREE.Matrix4): this {
    const shape = [
      [inner, from],
      [outer, from],
      [outer, to],
      [inner, to],
    ].map(([r, a]) => new THREE.Vector2(Math.cos(a as number) * (r as number), Math.sin(a as number) * (r as number)))
    return this.add(new THREE.ExtrudeGeometry(new THREE.Shape(shape), { depth, bevelEnabled: false }).translate(0, 0, -depth / 2), color, part, matrix)
  }

  /** Any ready-made geometry, optionally moved into place. */
  add(geometry: THREE.BufferGeometry, color: string, part: number, matrix?: THREE.Matrix4): this {
    const g = geometry
    if (matrix) g.applyMatrix4(matrix)
    if (!g.getAttribute('normal')) g.computeVertexNormals()
    const p = g.getAttribute('position') as THREE.BufferAttribute
    const n = g.getAttribute('normal') as THREE.BufferAttribute
    const base = this.position.length / 3
    for (let i = 0; i < p.count; i++) this.vertex(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), color, part)
    const idx = g.getIndex()
    if (idx) for (let i = 0; i < idx.count; i++) this.index.push(base + idx.getX(i))
    else for (let i = 0; i < p.count; i++) this.index.push(base + i)
    g.dispose()
    return this
  }

  /** A few-sided ball; `squash` gives its three radii as multiples. */
  ball(at: readonly [number, number, number], radius: number, color: string, part: number, options: { squash?: readonly [number, number, number]; sides?: number; rows?: number; turn?: readonly [number, number, number] } = {}): this {
    const { squash = [1, 1, 1], sides = 8, rows = 5, turn = [0, 0, 0] } = options
    const m = new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(radius * squash[0], radius * squash[1], radius * squash[2]))
    return this.add(new THREE.SphereGeometry(1, sides, rows), color, part, m)
  }

  /** Round stem, branch or trunk through a few points; `radius` runs from the first point (0) to the last (1). */
  tube(points: readonly THREE.Vector3[], radius: (t: number) => number, look: Tube): this {
    const { color, part, sides = 6, steps = Math.max(2, (points.length - 1) * 3), bands, stripes, cap = false, point = false, oval = 1, flute, soft = 0, heart = [0, 0, 0] } = look
    const curve = new THREE.CatmullRomCurve3(points.slice(), false, 'catmullrom', 0.5)
    const length = Math.max(0.05, curve.getLength())
    const p = V(0, 0, 0)
    const tangent = V(0, 0, 0)
    const before = V(0, 0, 0)
    const u = V(0, 0, 0)
    const w = V(0, 0, 0)
    const q = new THREE.Quaternion()
    curve.getTangent(0, before)
    u.set(1, 0, 0)
    if (Math.abs(before.x) > 0.9) u.set(0, 0, 1)
    u.addScaledVector(before, -u.dot(before)).normalize()
    let ring = -1
    let painted = ''
    for (let k = 0; k <= steps; k++) {
      const t = k / steps
      curve.getPoint(t, p)
      curve.getTangent(t, tangent)
      q.setFromUnitVectors(before, tangent)
      u.applyQuaternion(q).addScaledVector(tangent, -u.dot(tangent)).normalize()
      before.copy(tangent)
      w.crossVectors(tangent, u)
      const r = radius(t)
      const slope = steps > 0 ? (radius(Math.min(1, t + 0.5 / steps)) - radius(Math.max(0, t - 0.5 / steps))) * steps : 0
      const lean = clamp(-slope / length, -0.9, 0.9)
      const around = (s: number, tint: string): number => {
        const a = (s / sides) * Math.PI * 2
        const c = Math.cos(a)
        const n = Math.sin(a) * oval
        const rr = r * (flute ? flute(a, t) : 1)
        const x = p.x + (u.x * c + w.x * n) * rr
        const y = p.y + (u.y * c + w.y * n) * rr
        const z = p.z + (u.z * c + w.z * n) * rr
        const away = soft / (Math.hypot(x - heart[0], y - heart[1], z - heart[2]) || 1)
        const nx = (u.x * c + w.x * n + tangent.x * lean) * (1 - soft) + (x - heart[0]) * away
        const ny = (u.y * c + w.y * n + tangent.y * lean) * (1 - soft) + (y - heart[1]) * away
        const nz = (u.z * c + w.z * n + tangent.z * lean) * (1 - soft) + (z - heart[2]) * away
        const l = Math.hypot(nx, ny, nz) || 1
        return this.vertex(x, y, z, nx / l, ny / l, nz / l, tint, part)
      }
      if (stripes) {
        const first = this.position.length / 3
        for (let s = 0; s < sides; s++) {
          const tint = stripes[s % stripes.length] as string
          around(s, tint)
          around(s + 1, tint)
        }
        if (k > 0) for (let s = 0; s < sides * 2; s += 2) this.index.push(ring + s, ring + s + 1, first + s, ring + s + 1, first + s + 1, first + s)
        ring = first
        if (k === steps && cap) this.close(first, sides * 2, 2, p, tangent, r * 0.35, stripes[0] as string, part)
        continue
      }
      if (point && k === steps) {
        const tip = this.vertex(p.x, p.y, p.z, tangent.x, tangent.y, tangent.z, painted, part)
        for (let s = 0; s < sides; s++) this.index.push(ring + s, ring + ((s + 1) % sides), tip)
        continue
      }
      const emit = (tint: string): number => {
        const first = this.position.length / 3
        for (let s = 0; s < sides; s++) around(s, tint)
        return first
      }
      const tint = bands ? (bands[k % bands.length] as string) : color
      const here = emit(k === 0 ? tint : painted)
      if (k > 0) {
        for (let s = 0; s < sides; s++) {
          const a = ring + s
          const b = ring + ((s + 1) % sides)
          const c = here + s
          const d = here + ((s + 1) % sides)
          this.index.push(a, b, c, b, d, c)
        }
      }
      ring = k < steps && k > 0 && tint !== painted ? emit(tint) : here
      painted = tint
      if (k === steps && cap) this.close(here, sides, 1, p, tangent, r * 0.35, bands ? (bands[(k - 1) % bands.length] as string) : color, part)
    }
    return this
  }

  /** One leaf with a top and an underside, bent along its length. */
  leaf(leaf: Leaf): this {
    const { at, yaw, length, width, rise, bend, outline = OVAL, fold = 0, roll = 0, teeth = 0, notch = 0.42, color, part, soft = 0, heart = [0, 0, 0], flat = false, keel = 0 } = leaf
    const under = leaf.under ?? color
    const half = leaf.half ?? color
    const steps = teeth > 0 ? teeth * 2 : (leaf.steps ?? 4)
    const dx = Math.sin(yaw)
    const dz = Math.cos(yaw)
    // Rows of left edge, midrib (or keel), right edge with their frames.
    const rows: Array<{ l: THREE.Vector3; m: THREE.Vector3; r: THREE.Vector3; n: THREE.Vector3; s: THREE.Vector3; w: number }> = []
    const p = V(at[0], at[1], at[2])
    for (let k = 0; k <= steps; k++) {
      const t = k / steps
      const a = rise - bend * Math.pow(t, 1.25)
      if (k > 0) {
        const mid = rise - bend * Math.pow((k - 0.5) / steps, 1.25)
        const step = length / steps
        p.x += dx * Math.cos(mid) * step
        p.y += Math.sin(mid) * step
        p.z += dz * Math.cos(mid) * step
      }
      const tangent = V(dx * Math.cos(a), Math.sin(a), dz * Math.cos(a))
      const n = V(-dx * Math.sin(a), Math.cos(a), -dz * Math.sin(a))
      const s = V(-dz, 0, dx)
      if (roll !== 0) {
        const q = new THREE.Quaternion().setFromAxisAngle(tangent, roll)
        n.applyQuaternion(q)
        s.applyQuaternion(q)
      }
      const tooth = teeth > 0 ? (k % 2 === 1 ? 1 : 1 - notch) : 1
      const w = width * clamp(outline(t), 0, 1.4) * tooth
      const rake = teeth > 0 && k % 2 === 1 ? (length / steps) * 0.75 : 0
      const l = p.clone().addScaledVector(s, -w).addScaledVector(n, w * fold).addScaledVector(tangent, rake)
      const r = p.clone().addScaledVector(s, w).addScaledVector(n, w * fold).addScaledVector(tangent, rake)
      rows.push({ l, m: p.clone().addScaledVector(n, -w * keel), r, n, s, w })
    }
    const c = V(...heart)
    const shade = (v: THREE.Vector3, n: THREE.Vector3, side: number): THREE.Vector3 => {
      const real = n.clone().multiplyScalar(side)
      if (soft <= 0) return real.normalize()
      const dome = v.clone().sub(c)
      if (dome.lengthSq() < 1e-6) dome.set(0, 1, 0)
      dome.normalize()
      return real.multiplyScalar(1 - soft).addScaledVector(dome, soft).normalize()
    }
    /** Normal of a face: how much of the blade's own normal, how much of its side. */
    const tilt = (row: (typeof rows)[number], up: number, side: number): THREE.Vector3 => row.n.clone().multiplyScalar(up).addScaledVector(row.s, side)
    const put = (v: THREE.Vector3, n: THREE.Vector3, tint: string): number => this.vertex(v.x, v.y, v.z, n.x, n.y, n.z, tint, part)
    const strip = (from: 'l' | 'm' | 'r', to: 'l' | 'm' | 'r', up: number, side: number, tint: string, flip: boolean): void => {
      const f = flip ? -1 : 1
      let a = -1
      let b = -1
      rows.forEach((row, k) => {
        const n = tilt(row, up, side)
        const narrow = row.w < 1e-4
        const a1 = put(row[from], shade(row[from], n, f), tint)
        const b1 = narrow ? a1 : put(row[to], shade(row[to], n, f), tint)
        if (k > 0) {
          const tri = (i: number, j: number, h: number): void => {
            if (i === j || j === h || i === h) return
            if (flip) this.index.push(i, h, j)
            else this.index.push(i, j, h)
          }
          tri(a, b, a1)
          tri(b, b1, a1)
        }
        a = a1
        b = b1
      })
    }
    if (keel > 0) {
      strip('l', 'r', 1, 0, color, false)
      strip('r', 'm', -1, keel, under, false)
      strip('m', 'l', -1, -keel, under, false)
      return this
    }
    for (const flip of [false, true]) {
      const main = flip ? under : color
      const other = flip ? under : half
      if (flat) strip('l', 'r', 1, 0, main, flip)
      else {
        strip('l', 'm', 1, fold, main, flip)
        strip('m', 'r', 1, -fold, other, flip)
      }
    }
    return this
  }

  /**
   * Flat or domed plate: a canopy, a lily pad, the face of a flower. Colours alternate around the top.
   * `crown` is the power of the dome's profile: 2 like a shield, 3 and more like a cushion.
   */
  plate(at: readonly [number, number, number], radius: number, options: { rise?: number; crown?: number; drop?: number; sides?: number; scallop?: (angle: number) => number; top: readonly string[]; rim?: string; under: readonly string[]; part: number; turn?: readonly [number, number, number]; hollow?: number }): this {
    const { rise = 0.2, crown = 2, drop = 0.1, sides = 14, scallop, top, under, part, turn = [0, 0, 0], hollow = 0 } = options
    const m = new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(1, 1, 1))
    const nm = new THREE.Matrix3().getNormalMatrix(m)
    const v = V(0, 0, 0)
    const n = V(0, 0, 0)
    const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, tint: string, id: number): number => {
      v.set(x, y, z).applyMatrix4(m)
      n.set(nx, ny, nz).applyMatrix3(nm).normalize()
      return this.vertex(v.x, v.y, v.z, n.x, n.y, n.z, tint, id)
    }
    const edge = (i: number): { x: number; z: number; r: number } => {
      const a = (i / sides) * Math.PI * 2
      const r = radius * (scallop ? scallop(a) : 1)
      return { x: Math.sin(a) * r, z: Math.cos(a) * r, r }
    }
    const rings = crown <= 2 ? [0.62, 1] : sides > 12 ? [0.52, 0.84, 1] : [0.7, 1]
    for (let i = 0; i < sides; i++) {
      const a = edge(i)
      const b = edge(i + 1)
      const tint = top[Math.floor((i * top.length) / sides) % top.length] as string
      const dark = under[Math.floor((i * under.length) / sides) % under.length] as string
      const c0 = put(0, rise, 0, 0, 1, 0, tint, part)
      let inner: readonly [number, number] = [c0, c0]
      for (const [ring, k] of rings.entries()) {
        const lift = rise * (1 - Math.pow(k, crown))
        // The brim leans out a little more than the dome itself, so its edge catches the shade.
        const slope = (rise / radius) * crown * Math.pow(k, crown - 1) * (k === 1 ? 1.1 : 0.7)
        const on = (e: { x: number; z: number; r: number }): number => put(e.x * k, lift, e.z * k, (e.x / e.r) * slope, 1, (e.z / e.r) * slope, tint, part)
        const outer = [on(a), on(b)] as const
        if (ring === 0) this.index.push(c0, outer[0], outer[1])
        else this.index.push(inner[0], outer[0], outer[1], inner[0], outer[1], inner[1])
        inner = outer
      }
      const low = -drop
      const rim = options.rim
      if (rim) {
        const r0 = put(a.x, 0, a.z, a.x, 0, a.z, rim, part + 1)
        const r1 = put(b.x, 0, b.z, b.x, 0, b.z, rim, part + 1)
        const r2 = put(a.x * 0.97, low, a.z * 0.97, a.x, 0, a.z, rim, part + 1)
        const r3 = put(b.x * 0.97, low, b.z * 0.97, b.x, 0, b.z, rim, part + 1)
        this.index.push(r0, r2, r1, r1, r2, r3)
      }
      const u0 = put(0, low + hollow, 0, 0, -1, 0, dark, part + 2)
      const u1 = put(a.x * (rim ? 0.97 : 1), rim ? low : 0, a.z * (rim ? 0.97 : 1), 0, -1, 0, dark, part + 2)
      const u2 = put(b.x * (rim ? 0.97 : 1), rim ? low : 0, b.z * (rim ? 0.97 : 1), 0, -1, 0, dark, part + 2)
      this.index.push(u0, u2, u1)
    }
    return this
  }

  /** A star of petals: flower heads, crowns seen from afar. `round` gives blunt petals instead of points. */
  star(at: readonly [number, number, number], radius: number, options: { petals: number; waist: number; rise: number; hollow?: number; round?: boolean; top: string; under: string; part: number; turn: readonly [number, number, number] }): this {
    const { petals, waist, rise, hollow = 0, round = false, top, under, part, turn } = options
    const m = new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(1, 1, 1))
    const v = V(0, 0, 0)
    const n = V(0, 0, 0)
    const outline: Array<readonly [number, number]> = []
    for (let i = 0; i < petals; i++) {
      const step = (Math.PI * 2) / petals
      const a = i * step
      if (round) outline.push([a - step * 0.36, radius * 0.8], [a - step * 0.2, radius * 0.95], [a, radius], [a + step * 0.2, radius * 0.95], [a + step * 0.36, radius * 0.8])
      else outline.push([a, radius])
      outline.push([a + step / 2, radius * waist])
    }
    for (const side of [1, -1]) {
      const tint = side > 0 ? top : under
      const id = side > 0 ? part : part + 1
      const put = (x: number, y: number, z: number, lean: number): number => {
        v.set(x, y, z).applyMatrix4(m)
        n.set((x / radius) * lean, side, (z / radius) * lean).transformDirection(m)
        return this.vertex(v.x, v.y, v.z, n.x, n.y, n.z, tint, id)
      }
      const heart = put(0, side > 0 ? rise : hollow, 0, 0)
      const rim = outline.map(([a, r]) => put(Math.sin(a) * r, 0, Math.cos(a) * r, side > 0 ? 0.35 : 0))
      rim.forEach((a, i) => {
        const b = rim[(i + 1) % rim.length] as number
        if (side > 0) this.index.push(heart, a, b)
        else this.index.push(heart, b, a)
      })
    }
    return this
  }

  /** Turned shape around the y axis from [radius, height] pairs, bottom to top, one colour per step. */
  lathe(profile: ReadonlyArray<readonly [number, number]>, options: { colors: readonly string[]; part: number; sides?: number; flute?: (angle: number, y: number) => number; matrix?: THREE.Matrix4 }): this {
    const { colors, part, sides = 14, flute, matrix } = options
    const m = matrix ?? new THREE.Matrix4()
    const nm = new THREE.Matrix3().getNormalMatrix(m)
    const v = V(0, 0, 0)
    const n = V(0, 0, 0)
    const slopes = profile.map((_, k) => {
      const a = profile[Math.max(0, k - 1)] as readonly [number, number]
      const b = profile[Math.min(profile.length - 1, k + 1)] as readonly [number, number]
      const dr = b[0] - a[0]
      const dy = b[1] - a[1]
      const l = Math.hypot(dr, dy) || 1
      return [dy / l, -dr / l] as const
    })
    const ring = (k: number, tint: string): number => {
      const [r, y] = profile[k] as readonly [number, number]
      const [out, up] = slopes[k] as readonly [number, number]
      const first = this.position.length / 3
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * Math.PI * 2
        const rr = r * (flute ? flute(a, y) : 1)
        v.set(Math.sin(a) * rr, y, Math.cos(a) * rr).applyMatrix4(m)
        n.set(Math.sin(a) * out, up, Math.cos(a) * out).applyMatrix3(nm).normalize()
        this.vertex(v.x, v.y, v.z, n.x, n.y, n.z, tint, part)
      }
      return first
    }
    let low = -1
    let painted = ''
    for (let k = 0; k < profile.length - 1; k++) {
      const tint = colors[k % colors.length] as string
      if (low < 0 || tint !== painted) low = ring(k, tint)
      const high = ring(k + 1, tint)
      const point = (profile[k + 1] as readonly [number, number])[0] < 1e-4
      for (let s = 0; s < sides; s++) {
        const a = low + s
        const b = low + ((s + 1) % sides)
        const c = high + s
        const d = high + ((s + 1) % sides)
        this.index.push(a, b, c)
        if (!point) this.index.push(b, d, c)
      }
      low = high
      painted = tint
    }
    return this
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3))
    g.setAttribute('part', new THREE.Float32BufferAttribute(this.part, 1))
    g.setIndex(this.index)
    return g
  }

  /** Domed lid over a ring of `count` vertices of which every `stride`-th starts a face. */
  private close(first: number, count: number, stride: number, p: THREE.Vector3, axis: THREE.Vector3, rise: number, color: string, part: number): void {
    const centre = this.vertex(p.x + axis.x * rise, p.y + axis.y * rise, p.z + axis.z * rise, axis.x, axis.y, axis.z, color, part)
    for (let s = 0; s < count; s += stride) this.index.push(first + s, stride === 1 ? first + ((s + 1) % count) : first + s + 1, centre)
  }

  private vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, color: string, part: number): number {
    let c = this.paints.get(color)
    if (!c) {
      c = steady(paint(color.startsWith('=') ? color.slice(1) : color))
      if (color.startsWith('=')) c.setRGB(c.r / this.tint.r, c.g / this.tint.g, c.b / this.tint.b, THREE.LinearSRGBColorSpace)
      this.paints.set(color, c)
    }
    this.position.push(x, y, z)
    this.normal.push(nx, ny, nz)
    this.color.push(c.r, c.g, c.b)
    this.part.push(part)
    return this.position.length / 3 - 1
  }
}

/** Keeps a colour off the steps at which the inking pass changes identity, where rounding would speckle it. */
function steady(c: THREE.Color): THREE.Color {
  const nudge = (v: number): number => (Math.abs(v * 9 - Math.round(v * 9)) < 0.03 ? Math.round(v * 9) / 9 - 0.006 : v)
  return c.setRGB(nudge(c.r), nudge(c.g), nudge(c.b), THREE.LinearSRGBColorSpace)
}

/** Mixes two painted colours; `t` = 0 keeps the first. */
export function blend(a: string, b: string, t: number): string {
  return `#${paint(a).lerp(paint(b), t).getHexString(THREE.LinearSRGBColorSpace)}`
}
