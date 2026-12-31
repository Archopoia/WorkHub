import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { creased } from '@/engine/kit/rocks'
import type { Vec } from './craft'

/** Shapes a camp is made of. All of them are centred on the origin unless said otherwise. */

/** A hand-cut board: a box whose corners are never quite true. */
export function board(width: number, height: number, depth: number, skew = 0.012): THREE.BufferGeometry {
  const rng = createRng(`${width}|${height}|${depth}`)
  const corner = (sx: number, sy: number, sz: number): THREE.Vector3 =>
    new THREE.Vector3((sx * width) / 2 + rng.range(-skew, skew), (sy * height) / 2 + rng.range(-skew, skew), (sz * depth) / 2 + rng.range(-skew, skew))
  const c = [corner(-1, -1, -1), corner(1, -1, -1), corner(1, 1, -1), corner(-1, 1, -1), corner(-1, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(-1, 1, 1)]
  const faces = [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]]
  const position: number[] = []
  const normal: number[] = []
  const index: number[] = []
  for (const face of faces) {
    const [p, q, r, s] = face.map((i) => c[i] as THREE.Vector3) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]
    const n = r.clone().sub(p).cross(s.clone().sub(q)).normalize()
    const base = position.length / 3
    for (const v of [p, q, r, s]) {
      position.push(v.x, v.y, v.z)
      normal.push(n.x, n.y, n.z)
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  return geometryOf(position, index, normal)
}

/** Tapered round bar from a to b. */
export function rod(a: Vec, b: Vec, radiusA: number, radiusB = radiusA, sides = 8): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a)
  const along = new THREE.Vector3(...b).sub(from)
  const length = along.length()
  const g = new THREE.CylinderGeometry(radiusB, radiusA, length, sides)
  g.translate(0, length / 2, 0)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.divideScalar(length)))
  g.translate(from.x, from.y, from.z)
  return g
}

/** Rope hanging between two points. */
export function cord(a: Vec, b: Vec, sag = 0, radius = 0.014, steps = 8): THREE.BufferGeometry {
  const points: Vec[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    points.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t])
  }
  return tube(points, radius, 5)
}

/** Smooth line through a few points, for `tube` and outlines. */
export function curve(points: readonly Vec[], steps = 14): Vec[] {
  return new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.5).getPoints(steps).map((p) => [p.x, p.y, p.z] as const)
}

/** Round bar along a list of points; the radius may change along the way. */
export function tube(points: readonly Vec[], radius: number | ((t: number) => number), sides = 8, closed = false): THREE.BufferGeometry {
  const path = points.map((p) => new THREE.Vector3(...p))
  const n = path.length
  const position: number[] = []
  const index: number[] = []
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()
  const up = new THREE.Vector3()
  const at = (i: number): THREE.Vector3 => path[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))] as THREE.Vector3
  tangent.copy(at(1)).sub(at(0)).normalize()
  up.set(0, 1, 0)
  if (Math.abs(tangent.y) > 0.9) up.set(0, 0, 1)
  for (let i = 0; i < n; i++) {
    tangent.copy(at(i + 1)).sub(at(i - 1)).normalize()
    side.crossVectors(tangent, up).normalize()
    up.crossVectors(side, tangent).normalize()
    const r = typeof radius === 'number' ? radius : radius(i / (n - 1))
    const c = at(i)
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2
      const x = Math.cos(a) * r
      const y = Math.sin(a) * r
      position.push(c.x + side.x * x + up.x * y, c.y + side.y * x + up.y * y, c.z + side.z * x + up.z * y)
    }
  }
  const rings = closed ? n : n - 1
  for (let i = 0; i < rings; i++) {
    for (let k = 0; k < sides; k++) {
      const a = i * sides + k
      const b = i * sides + ((k + 1) % sides)
      const c = ((i + 1) % n) * sides + k
      const d = ((i + 1) % n) * sides + ((k + 1) % sides)
      index.push(a, c, b, b, c, d)
    }
  }
  if (!closed) {
    for (const end of [0, n - 1]) {
      const c = at(end)
      const centre = position.length / 3
      position.push(c.x, c.y, c.z)
      for (let k = 0; k < sides; k++) {
        const a = end * sides + k
        const b = end * sides + ((k + 1) % sides)
        if (end === 0) index.push(a, b, centre)
        else index.push(b, a, centre)
      }
    }
  }
  return geometryOf(position, index)
}

/** Thrown on a wheel: a profile of [radius, height] pairs, bottom to top. `shape` dents the finished form. */
export function thrown(profile: ReadonlyArray<readonly [number, number]>, sides = 22, crease = 0.7, shape?: (p: THREE.Vector3) => void): THREE.BufferGeometry {
  const g = stripped(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y)), sides))
  if (shape) {
    const position = g.getAttribute('position') as THREE.BufferAttribute
    const p = new THREE.Vector3()
    for (let i = 0; i < position.count; i++) {
      shape(p.fromBufferAttribute(position, i))
      position.setXYZ(i, p.x, p.y, p.z)
    }
  }
  return creased(g, crease)
}

/** Radius of a profile at a height. */
export function radiusAt(profile: ReadonlyArray<readonly [number, number]>, y: number): number {
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1] as readonly [number, number]
    const [r1, y1] = profile[i] as readonly [number, number]
    if (y >= y0 && y <= y1 && y1 > y0) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0)
  }
  return (profile[profile.length - 1] as readonly [number, number])[0]
}

/** A strip lying on a thrown form, from height `low` to `high`, over part of the circle (0 faces +z). */
export function band(profile: ReadonlyArray<readonly [number, number]>, low: number, high: number, lift = 0.012, sides = 22, from = 0, to = Math.PI * 2): THREE.BufferGeometry {
  const heights = [low, ...profile.map(([, y]) => y).filter((y) => y > low + 0.01 && y < high - 0.01), high]
  return surface(
    (u, v) => {
      const y = heights[Math.round(v * (heights.length - 1))] as number
      const a = to - (to - from) * u
      const r = radiusAt(profile, y) + lift
      return [Math.sin(a) * r, y, Math.cos(a) * r]
    },
    sides,
    heights.length - 1,
  )
}

/** Bends a flat drawing (facing +z, y up) around a thrown form: its origin comes to lie at height `y`, `turn` radians from +z. `shape` repeats the dents of the form. */
export function wrapped(drawing: THREE.BufferGeometry, profile: ReadonlyArray<readonly [number, number]>, y: number, turn = 0, shape?: (p: THREE.Vector3) => void): THREE.BufferGeometry {
  const g = subdivided(drawing, 0.08)
  const position = g.getAttribute('position') as THREE.BufferAttribute
  const p = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    const height = y + position.getY(i)
    const r = radiusAt(profile, height) + 0.012
    const t = turn + position.getX(i) / r
    p.set(Math.sin(t) * r, height, Math.cos(t) * r)
    shape?.(p)
    position.setXYZ(i, p.x, p.y, p.z)
  }
  g.computeVertexNormals()
  return g
}

/** A flat board of any outline, facing +z; the outline runs anticlockwise. */
export function plate(outline: ReadonlyArray<readonly [number, number]>, thickness: number, holes: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = []): THREE.BufferGeometry {
  const to2 = (points: ReadonlyArray<readonly [number, number]>): THREE.Vector2[] => points.map(([x, y]) => new THREE.Vector2(x, y))
  const shape = new THREE.Shape(to2(outline))
  for (const hole of holes) shape.holes.push(new THREE.Path(to2(hole)))
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 1 })
  g.translate(0, 0, -thickness / 2)
  return g
}

/** Points on an arc in the plane, for outlines. Angles in radians, 0 along +x, anticlockwise. */
export function arc(x: number, y: number, radius: number, from: number, to: number, steps: number): Array<[number, number]> {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / steps
    return [x + Math.cos(a) * radius, y + Math.sin(a) * radius]
  })
}

/** A flat sun: `points` rays between an outer and an inner radius, one ray straight up. */
export function sunburst(outer: number, inner: number, thickness: number, points = 8): THREE.BufferGeometry {
  return plate(
    Array.from({ length: points * 2 }, (_, i) => {
      const t = (i / points) * Math.PI
      const r = i % 2 ? inner : outer
      return [-Math.sin(t) * r, Math.cos(t) * r] as const
    }),
    thickness,
  )
}

/** A crescent moon with its horns up, the finial of the desert. */
export function crescent(radius: number, thickness: number): THREE.BufferGeometry {
  const outer = arc(0, 0, radius, -Math.PI * 1.22, Math.PI * 0.22, 18)
  const inner = arc(0, radius * 0.34, radius * 0.8, Math.PI * 0.1, -Math.PI * 1.1, 14)
  return plate([...outer, ...inner], thickness)
}

/** Everything stuffed: cushions, sacks, rolls. `square` 0 is a ball, 1 a box with soft corners. */
export function pillow(width: number, height: number, depth: number, square = 0.5, shape?: (p: THREE.Vector3) => void, sides = 18): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, sides, Math.round(sides * 0.67))
  const position = g.getAttribute('position') as THREE.BufferAttribute
  const p = new THREE.Vector3()
  const e = 1 - square * 0.72
  const soft = (v: number): number => Math.sign(v) * Math.pow(Math.abs(v), e)
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    p.set((soft(p.x) * width) / 2, (soft(p.y) * height) / 2, (soft(p.z) * depth) / 2)
    shape?.(p)
    position.setXYZ(i, p.x, p.y, p.z)
  }
  return creased(stripped(g), 1.1)
}

/** A sheet given by a function of u and v (0..1); rows run along v. Painters get two faces per cell. */
export function surface(fn: (u: number, v: number) => Vec, columns: number, rows: number): THREE.BufferGeometry {
  const position: number[] = []
  const index: number[] = []
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) position.push(...fn(i / columns, j / rows))
  const w = columns + 1
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const a = j * w + i
      index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1)
    }
  }
  return geometryOf(position, index)
}

/** Column and row of a face of `surface`, for painters. */
export function cellOf(face: number, columns: number): [column: number, row: number] {
  const cell = face >> 1
  return [cell % columns, Math.floor(cell / columns)]
}

/** Ring lying flat. */
export function hoop(radius: number, thickness: number, sides = 7, segments = 26): THREE.BufferGeometry {
  return new THREE.TorusGeometry(radius, thickness, sides, segments).rotateX(Math.PI / 2)
}

/** A leaf or petal growing along +y from the origin, folded along its rib so the crease is inked. */
export function blade(length: number, width: number, bend = 0.25, fold = 0.35, steps = 6): THREE.BufferGeometry {
  const position: number[] = []
  const index: number[] = []
  for (const side of [-1, 1]) {
    const base = position.length / 3
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const w = width * 0.5 * Math.sin(Math.PI * Math.pow(t, 0.72)) + (t < 1 ? width * 0.06 : 0)
      const y = length * t * (1 - bend * 0.35 * t)
      const z = length * bend * t * t
      position.push(0, y, z, side * w, y, z + w * fold)
    }
    for (let i = 0; i < steps; i++) {
      const a = base + i * 2
      if (side > 0) index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      else index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
  }
  return geometryOf(position, index)
}

/** A feather growing along +y and sweeping towards +x (or -x), flat to +z, with a quill and a few splits in the vane. */
export function feather(length: number, width: number, sweep = 0.3): THREE.BufferGeometry {
  const steps = 12
  const position: number[] = []
  const index: number[] = []
  const spine = (t: number): readonly [number, number, number] => [sweep * length * t * t, length * t * (1 - 0.3 * Math.abs(sweep) * t), 0.05 * length * Math.sin(Math.PI * t)]
  for (const side of [-1, 1]) {
    const base = position.length / 3
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const [x, y, z] = spine(0.1 + 0.9 * t)
      const split = (i + (side > 0 ? 1 : 3)) % 5 === 0 && i > 1 && i < steps ? 0.62 : 1
      const w = i === steps ? 0 : width * 0.5 * Math.pow(Math.sin(Math.PI * (0.06 + 0.9 * Math.pow(t, 0.8))), 0.7) * split
      position.push(x, y, z, x + side * w, y + w * 0.35, z - w * 0.25)
    }
    for (let i = 0; i < steps; i++) {
      const a = base + i * 2
      if (side > 0) index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      else index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
  }
  const root = position.length / 3
  const [x, y, z] = spine(0.24)
  position.push(-width * 0.045, 0, 0, width * 0.045, 0, 0, x, y, z + width * 0.03)
  index.push(root, root + 1, root + 2)
  return geometryOf(position, index)
}

/** A field stone: few facets, no two alike. */
export function stone(seed: number, width: number, height: number, depth: number): THREE.BufferGeometry {
  const rng = createRng(seed)
  const g = stripped(new THREE.IcosahedronGeometry(1, 1))
  const position = g.getAttribute('position') as THREE.BufferAttribute
  const moved = new Map<string, number>()
  for (let i = 0; i < position.count; i++) {
    const key = `${position.getX(i).toFixed(3)}|${position.getY(i).toFixed(3)}|${position.getZ(i).toFixed(3)}`
    let k = moved.get(key)
    if (k === undefined) moved.set(key, (k = rng.range(0.84, 1.08)))
    const flat = (v: number): number => Math.sign(v) * Math.pow(Math.abs(v), 0.78)
    position.setXYZ(i, (position.getX(i) * k * width) / 2, (flat(position.getY(i)) * k * height) / 2, (position.getZ(i) * k * depth) / 2)
  }
  return creased(g, 0.5)
}

/** Splits long triangles until no edge is longer than `limit`, so a flat shape can bend. Corners are shared. */
export function subdivided(geometry: THREE.BufferGeometry, limit: number): THREE.BufferGeometry {
  const source = geometry.index ? geometry.toNonIndexed() : geometry
  const position = source.getAttribute('position') as THREE.BufferAttribute
  const out: number[] = []
  const index: number[] = []
  const known = new Map<string, number>()
  const corner = (p: THREE.Vector3): void => {
    const key = `${Math.round(p.x * 1e4)},${Math.round(p.y * 1e4)},${Math.round(p.z * 1e4)}`
    let at = known.get(key)
    if (at === undefined) {
      known.set(key, (at = out.length / 3))
      out.push(p.x, p.y, p.z)
    }
    index.push(at)
  }
  const split = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void => {
    const ab = a.distanceTo(b)
    const bc = b.distanceTo(c)
    const ca = c.distanceTo(a)
    const most = Math.max(ab, bc, ca)
    if (most <= limit) {
      for (const p of [a, b, c]) corner(p)
      return
    }
    if (most === ab) {
      const m = a.clone().lerp(b, 0.5)
      split(a, m, c)
      split(m, b, c)
    } else if (most === bc) {
      const m = b.clone().lerp(c, 0.5)
      split(a, b, m)
      split(a, m, c)
    } else {
      const m = c.clone().lerp(a, 0.5)
      split(a, b, m)
      split(m, b, c)
    }
  }
  for (let i = 0; i < position.count; i += 3) split(new THREE.Vector3().fromBufferAttribute(position, i), new THREE.Vector3().fromBufferAttribute(position, i + 1), new THREE.Vector3().fromBufferAttribute(position, i + 2))
  return geometryOf(out, index)
}

/** Position only, so vertices that share a place can be merged and creased again. */
function stripped(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.deleteAttribute('uv')
  geometry.deleteAttribute('normal')
  return geometry
}

function geometryOf(position: number[], index: number[] | null, normal?: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  if (index) g.setIndex(index)
  if (normal) g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  else g.computeVertexNormals()
  return g
}
