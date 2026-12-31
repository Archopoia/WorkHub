import * as THREE from 'three'
import type { Painter, Vec } from '@/engine/kit/furnishing/craft'
import { curve, plate, radiusAt, rod, subdivided, thrown, tube } from '@/engine/kit/furnishing/forms'
import { creased } from '@/engine/kit/rocks'

/** Shapes the store needs beside those of the furnishing kit. All of them are closed unless said otherwise. */

export type Profile = ReadonlyArray<readonly [radius: number, y: number]>

/** A pot one can look into: `outside` runs from the middle of the base up to the rim, the inside follows it at the thickness of the wall. */
export function vessel(outside: Profile, wall = 0.02, sides = 22, crease = 0.7, shape?: (p: THREE.Vector3) => void): THREE.BufferGeometry {
  return thrown([...outside, ...inside(outside, wall)], sides, crease, shape)
}

/** A stripe round a pot: from this height to that one, in this colour. */
export type Stripe = readonly [low: number, high: number, color: string]

/** The same pot with a ring of corners where every stripe begins and ends, so that stripes have clean edges. */
export function ringed(outside: Profile, stripes: readonly Stripe[]): Profile {
  const out = outside.map(([r, y]): [number, number] => [r, y])
  for (const y of stripes.flatMap(([low, high]) => [low, high])) {
    const at = out.findIndex(([, high], i) => i > 0 && high > y && (out[i - 1] as [number, number])[1] <= y)
    if (at < 1 || out.some(([, there]) => Math.abs(there - y) < 0.002)) continue
    const [a, b] = [out[at - 1] as [number, number], out[at] as [number, number]]
    out.splice(at, 0, [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y])
  }
  return out
}

/** Paints a pot: stripes outside, one colour inside. Use the profile that `ringed` has returned. */
export function glazed(outside: Profile, wall: number, ground: string, within: string, stripes: readonly Stripe[] = []): Painter {
  const floor = (outside[0] as readonly [number, number])[1] + wall * 0.6
  return ({ x, y, z }) => {
    if (y > floor && Math.hypot(x, z) < radiusAt(outside, y) - wall * 0.55) return within
    return stripes.find(([low, high]) => y > low && y < high)?.[2] ?? ground
  }
}

/**
 * A stuffed thing sewn from straight strips: pillows, mattresses, humps. Stands on its lower edge in the plane z = 0, middle of its base at the origin.
 * Colour it by `seam(face, columns)`, and every seam runs straight.
 */
export function cushion(width: number, height: number, depth: number, columns: number, rows: number, shape?: (p: THREE.Vector3) => void): THREE.BufferGeometry {
  const position: number[] = []
  const index: number[] = []
  const p = new THREE.Vector3()
  const n = columns + 1
  for (const side of [1, -1]) {
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= columns; c++) {
        const [u, v] = [(c / columns) * 2 - 1, (r / rows) * 2 - 1]
        const swell = (1 - Math.abs(u) ** 3.2) ** 0.55 * (1 - Math.abs(v) ** 3.2) ** 0.55
        p.set((u * width) / 2, ((v + 1) * height) / 2, (side * swell * depth) / 2)
        shape?.(p)
        position.push(p.x, p.y, p.z)
      }
    }
  }
  const back = n * (rows + 1)
  for (const [from, turn] of [[0, false], [back, true]] as const) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < columns; c++) {
        const a = from + r * n + c
        const [b, d, e] = [a + 1, a + n, a + n + 1]
        if (turn) index.push(a, d, b, b, d, e)
        else index.push(a, b, d, d, b, e)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  return creased(g, 1.1)
}

/** In which strip of a `cushion` or a `sheeting` a face lies. */
export function seam(face: number, columns: number): number {
  return Math.floor(face / 2) % columns
}

/**
 * A cloth of some thickness that has been laid, hung or draped: `shape` puts every corner of the flat cloth in its place.
 * The flat cloth hangs in the plane z = 0 from y = 0 down, x from -width / 2 to width / 2. Rows of the front come first, then those of the back.
 */
export function sheeting(width: number, length: number, columns: number, rows: number, thickness: number, shape: (p: THREE.Vector3) => void): THREE.BufferGeometry {
  const front: THREE.Vector3[] = []
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= columns; c++) {
    const p = new THREE.Vector3((c / columns - 0.5) * width, (-r / rows) * length, 0)
    shape(p)
    front.push(p)
  }
  const n = columns + 1
  const at = (r: number, c: number): THREE.Vector3 => front[Math.min(rows, Math.max(0, r)) * n + Math.min(columns, Math.max(0, c))] as THREE.Vector3
  const position = front.flatMap((p) => [p.x, p.y, p.z])
  const [across, down] = [new THREE.Vector3(), new THREE.Vector3()]
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= columns; c++) {
    across.copy(at(r, c + 1)).sub(at(r, c - 1))
    down.copy(at(r + 1, c)).sub(at(r - 1, c))
    const out = down.cross(across).normalize().multiplyScalar(thickness)
    const p = at(r, c)
    // The two sides meet along the edges.
    const edge = r === 0 || r === rows || c === 0 || c === columns ? 0 : 1
    position.push(p.x - out.x * edge, p.y - out.y * edge, p.z - out.z * edge)
  }
  const index: number[] = []
  const back = n * (rows + 1)
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
    const a = r * n + c
    index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1)
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
    const a = back + r * n + c
    index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  return creased(g, 1.1)
}

/** The inner side of a pot, from its rim down to the middle of its floor. */
export function inside(outside: Profile, wall: number): Array<[number, number]> {
  const floor = (outside[0] as readonly [number, number])[1] + wall
  const back = outside
    .slice(1)
    .reverse()
    .map(([r, y]): [number, number] => [Math.max(0.001, r - wall), Math.max(floor, y)])
  const [first] = back as [[number, number]]
  first[1] -= wall * 0.3
  return [...back, [0, floor]]
}

/** A closed ring round the y axis, from a profile that ends where it begins: pots without a bottom, collars, broken necks. */
export function collar(profile: Profile, sides = 24, crease = 0.7, shape?: (p: THREE.Vector3, corner: number) => void): THREE.BufferGeometry {
  const position: number[] = []
  const index: number[] = []
  const n = profile.length - 1
  const p = new THREE.Vector3()
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2
    for (let k = 0; k < n; k++) {
      const [r, y] = profile[k] as readonly [number, number]
      p.set(Math.sin(a) * r, y, Math.cos(a) * r)
      shape?.(p, i)
      position.push(p.x, p.y, p.z)
    }
  }
  for (let i = 0; i < sides; i++) for (let k = 0; k < n; k++) {
    const a = i * n + k
    const b = i * n + ((k + 1) % n)
    const c = ((i + 1) % sides) * n + k
    const d = ((i + 1) % sides) * n + ((k + 1) % n)
    index.push(a, c, b, b, c, d)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  return creased(outward(g), crease)
}

/** Turns all faces of a closed form outwards when its volume says that they look inwards. */
export function outward(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = geometry.getAttribute('position') as THREE.BufferAttribute
  const index = geometry.getIndex() as THREE.BufferAttribute
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  let volume = 0
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(p, index.getX(i))
    b.fromBufferAttribute(p, index.getX(i + 1))
    c.fromBufferAttribute(p, index.getX(i + 2))
    volume += a.dot(b.cross(c))
  }
  if (volume < 0) for (let i = 0; i < index.count; i += 3) {
    const first = index.getX(i)
    index.setX(i, index.getX(i + 1))
    index.setX(i + 1, first)
  }
  return geometry
}

/** A smooth tapering limb through a few points: arms, necks, horns, tendrils. */
export function limb(points: readonly Vec[], from: number, to: number, sides = 8, steps = 9): THREE.BufferGeometry {
  return tube(curve(points, steps), (t) => from + (to - from) * t, sides)
}

/** A limb whose thickness is given at equal distances along it. */
export function trunk(points: readonly Vec[], radii: readonly number[], sides = 12, steps = 14): THREE.BufferGeometry {
  return tube(
    curve(points, steps),
    (t) => {
      const at = t * (radii.length - 1)
      const i = Math.min(radii.length - 2, Math.floor(at))
      const k = at - i
      const soft = k * k * (3 - 2 * k)
      return (radii[i] as number) * (1 - soft) + (radii[i + 1] as number) * soft
    },
    sides,
  )
}

/** A thorn, beak or tooth that grows from a point in a direction. */
export function spike(at: Vec, towards: Vec, length: number, radius: number, sides = 6): THREE.BufferGeometry {
  const l = Math.hypot(...towards) || 1
  return rod(at, [at[0] + (towards[0] / l) * length, at[1] + (towards[1] / l) * length, at[2] + (towards[2] / l) * length], radius, 0.002, sides)
}

/** A flat drawing that is bent: cut fine enough first, then every corner goes where `shape` puts it. */
export function bent(geometry: THREE.BufferGeometry, limit: number, shape: (p: THREE.Vector3) => void, crease = 0.6): THREE.BufferGeometry {
  const g = subdivided(geometry, limit)
  const position = g.getAttribute('position') as THREE.BufferAttribute
  const p = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    shape(p.fromBufferAttribute(position, i))
    position.setXYZ(i, p.x, p.y, p.z)
  }
  return creased(g, crease)
}

/** The outline of a cloth with a fringe at its lower edge: `width` wide, from y = 0 down, tassels included. */
export function fringed(width: number, length: number, tassels: number, tassel: number): Array<[number, number]> {
  const out: Array<[number, number]> = [[width / 2, 0], [-width / 2, 0]]
  const step = width / tassels
  for (let i = 0; i < tassels; i++) {
    const x = -width / 2 + i * step
    out.push([x, -length], [x + step * 0.12, -length - tassel], [x + step * 0.72, -length - tassel], [x + step * 0.84, -length])
  }
  out.push([width / 2, -length])
  return out
}

/** A round hole of so many corners, for `plate`. */
export function hole(x: number, y: number, rx: number, ry = rx, corners = 9): Array<[number, number]> {
  return Array.from({ length: corners }, (_, i) => {
    const a = (-i / corners) * Math.PI * 2
    return [x + Math.cos(a) * rx * (1 + 0.12 * Math.sin(i * 2.4)), y + Math.sin(a) * ry]
  })
}

/** Two eyes, a mouth and the like: a disc that lies on something, facing +z. */
export function disc(radius: number, thickness = 0.02, sides = 12): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(radius, radius, thickness, sides).rotateX(Math.PI / 2)
}

/** Closed board of a smooth outline through a few points, facing +z. */
export function cut(points: ReadonlyArray<readonly [number, number]>, thickness: number, steps = 20, holes: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = []): THREE.BufferGeometry {
  const line = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', 0.5)
  return plate(line.getPoints(steps).slice(0, -1).map((p) => [p.x, p.y] as const), thickness, holes)
}
