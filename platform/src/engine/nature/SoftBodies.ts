import * as THREE from 'three'

/**
 * Moves one corner of a resting animal (front +z, up +y, ground at 0) and its surface direction to where they
 * are in a pose. `part` tells which piece of the body the corner is on.
 */
export type Flex<Pose> = (p: THREE.Vector3, n: THREE.Vector3, part: number, pose: Readonly<Pose>) => void

/** The resting shape of an animal, taken apart so that its corners can be bent. */
export interface Pattern {
  readonly position: Float32Array
  readonly normal: Float32Array
  readonly color: Float32Array
  readonly part: Float32Array
  readonly index: Uint32Array
  /** Distance of the farthest corner from the point between its feet. */
  readonly reach: number
}

/** One animal of a company: its shape, and simpler ones made of the same parts for when it is farther and farther away. */
export type Cuts = readonly [Pattern, ...Pattern[]]

/** A point of the resting animal, the part it moves with, and the two directions that tell how it is turned. */
export interface Spot {
  readonly at: readonly [number, number, number]
  readonly part: number
  readonly ahead?: readonly [number, number, number]
  readonly up?: readonly [number, number, number]
}

export interface SoftOptions<Pose> {
  readonly name: string
  readonly flex: Flex<Pose>
  readonly material: THREE.Material
  /** A pose of its own for every animal to keep what it was last given. */
  readonly calm: () => Pose
  /** Number of the first animal. Companies that may meet in one picture need different ones, or their outlines run together. */
  readonly first?: number
  /** Last word on the colour of a corner; `y` is its height above the ground in the resting animal. */
  readonly dress?: (i: number, color: THREE.Color, part: number, y: number) => void
}

/** Ink identities kept free for every animal. */
const PARTS = 32
/** An animal that has not been drawn anew for so many pictures lies still. */
const STILL = 10
/** Metres from which on the next simpler shape is used, for an animal of ordinary size, and the share of it at which the finer one comes back. */
const BEYOND = [15, 34] as const
const BACK = 0.85
/** Animals lying still that change their shape between two pictures, the nearest first. */
const CHANGES = 3
/** How much farther than its resting corners an animal reaches in any pose. */
const STRETCH = 1.25

interface Own<Pose> {
  readonly cuts: Cuts
  readonly place: THREE.Matrix4
  readonly pose: Pose
  scale: number
  /** Which of its shapes is in use. */
  level: number
  shown: boolean
  /** Given a new pose since the last picture, or new colours. */
  moved: boolean
  dyed: boolean
  /** Picture it was last given a pose for. */
  drawn: number
  /** Drawn together with the others that move; its corners there begin at `start`. */
  live: boolean
  start: number
  /** Its own mesh while it lies still. */
  still: THREE.Mesh<THREE.BufferGeometry> | null
  ink: THREE.Material
  /** What its colours are multiplied with while it moves; the ink does the same while it lies still. */
  readonly tint: THREE.Color
  /** Distance to the viewer, squared. */
  away: number
}

/** Takes a finished geometry apart; it is used up. Triangles that `hidden` says yes to are left out. */
export function patternOf(geometry: THREE.BufferGeometry, hidden: (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, part: number) => boolean = () => false): Pattern {
  const list = (name: string): ArrayLike<number> => (geometry.getAttribute(name) as THREE.BufferAttribute).array
  const [position, normal, color, part] = [list('position'), list('normal'), list('color'), list('part')]
  const own = (geometry.index as THREE.BufferAttribute).array
  const corner = (i: number): THREE.Vector3 => new THREE.Vector3().fromArray(position, i * 3)
  const kept: number[] = []
  for (let t = 0; t < own.length; t += 3) {
    const [a, b, c] = [own[t] as number, own[t + 1] as number, own[t + 2] as number]
    if (!hidden(corner(a), corner(b), corner(c), part[a] as number)) kept.push(a, b, c)
  }
  const used = [...new Set(kept)].sort((a, b) => a - b)
  const place = new Map(used.map((old, i) => [old, i]))
  const pick = (from: ArrayLike<number>, wide: number): Float32Array => Float32Array.from({ length: used.length * wide }, (_, i) => from[(used[Math.floor(i / wide)] as number) * wide + (i % wide)] as number)
  geometry.dispose()
  return {
    position: pick(position, 3),
    normal: pick(normal, 3),
    color: pick(color, 3),
    part: pick(part, 1),
    index: Uint32Array.from(kept, (i) => place.get(i) as number),
    reach: Math.max(0, ...used.map((i) => corner(i).length())),
  }
}

const P = new THREE.Vector3()
const N = new THREE.Vector3()
const Q = new THREE.Vector3()
const X = new THREE.Vector3()
const Y = new THREE.Vector3()
const Z = new THREE.Vector3()
const TINT = new THREE.Color()

/**
 * A company of animals of one kind, each with a shape, a place and a pose of its own, whose corners are bent by hand.
 * All that move are drawn with one call. One that keeps its pose for a while becomes a plain mesh that never changes,
 * costs no work and is drawn together with everything else that stands still, until it is given another pose.
 * Its corners, colours and ink are the same in both cases, so nobody sees that happen.
 */
export class SoftBodies<Pose extends object> {
  /** Belongs into the scene, unmoved: the corners know where they are in the world. */
  readonly object = new THREE.Group()
  private readonly company: readonly Own<Pose>[]
  private readonly crowd: THREE.Mesh<THREE.BufferGeometry>
  private readonly bounds = new THREE.Sphere()
  private readonly stretch = { start: 0, count: 0 }
  private pictures = 0
  /** Triangles of one animal that have an area, while its still mesh is made. */
  private sound = new Uint32Array(0)

  constructor(
    company: readonly Cuts[],
    private readonly options: SoftOptions<Pose>,
  ) {
    const { name, material, calm } = options
    this.company = company.map((cuts) => ({ cuts, place: new THREE.Matrix4(), pose: calm(), scale: 1, level: 0, shown: false, moved: false, dyed: false, drawn: Number.NEGATIVE_INFINITY, live: false, start: 0, still: null, ink: material, tint: new THREE.Color(1, 1, 1), away: 0 }))
    this.crowd = this.mesh(new THREE.BufferGeometry(), material)
    this.crowd.visible = false
    // Corners that are rewritten for every picture would be a burden on what stands still, so they stay out of its pages: a mesh with a hook of its own is left alone.
    this.crowd.onBeforeRender = () => {}
    this.object.name = this.crowd.name = name
    this.object.matrixAutoUpdate = false
    this.object.add(this.crowd)
    this.room(0, 0)
  }

  /** Gives animal `i` a place (moved, turned, scaled evenly) and a pose, of which it keeps a copy. */
  draw(i: number, place: THREE.Matrix4, pose: Readonly<Pose>): void {
    const own = this.own(i)
    own.place.copy(place)
    own.scale = place.getMaxScaleOnAxis()
    Object.assign(own.pose, pose)
    own.shown = own.moved = true
  }

  /** Takes animal `i` out of the picture until it is drawn again. */
  hide(i: number): void {
    const own = this.own(i)
    own.shown = own.moved = false
    own.drawn = Number.NEGATIVE_INFINITY
  }

  /** Has the colours of animal `i` worked out again. */
  redress(i: number): void {
    this.own(i).dyed = true
  }

  /** Has animal `i` drawn with another ink while it lies still, and with colours multiplied by `tint` while it moves, when all share one ink. */
  dip(i: number, ink: THREE.Material, tint: THREE.Color): void {
    const own = this.own(i)
    own.ink = ink
    own.tint.copy(tint)
    if (own.still) own.still.material = ink
    if (own.live) own.dyed = true
  }

  /** The pose animal `i` was last given. */
  poseOf(i: number): Readonly<Pose> {
    return this.own(i).pose
  }

  /** Where animal `i` was last placed. */
  placeOf(i: number): THREE.Matrix4 {
    return this.own(i).place
  }

  /** Whether animal `i` lies still and costs nothing. */
  isStill(i: number): boolean {
    const own = this.own(i)
    return own.shown && !own.live
  }

  /**
   * Hands everything that was drawn, hidden or dyed to the renderer; call it once per picture. `eye` is where the
   * viewer is: without it nobody is ever drawn more simply.
   */
  commit(eye?: THREE.Vector3): void {
    this.pictures++
    let anew = false
    for (const own of this.company) {
      if (!own.shown) {
        anew ||= own.live
        own.live = false
        if (own.still) own.still.visible = false
        continue
      }
      const level = this.levelOf(own, eye)
      if (own.moved) {
        if (!own.live && this.pictures - own.drawn <= STILL) own.live = anew = true
        own.drawn = this.pictures
      } else if (own.live && this.pictures - own.drawn > STILL) {
        own.live = false
        own.moved = anew = true
      }
      if (level === own.level || !(own.live || own.moved)) continue
      own.level = level
      anew ||= own.live
    }
    this.refine(eye)
    if (anew) this.lay()
    let changed = false
    for (const own of this.company) {
      if (!own.shown) continue
      if (own.live) {
        if (own.still) own.still.visible = false
        if (own.dyed && !anew) this.color(own, this.attribute('color'), own.start)
        if (own.moved || anew) {
          this.bend(own, this.attribute('position').array as Float32Array, this.attribute('normal').array as Float32Array, own.start)
          changed = true
        }
      } else {
        if (own.moved) this.settle(own)
        else if (own.dyed && own.still) this.color(own, own.still.geometry.getAttribute('color') as THREE.BufferAttribute, 0)
      }
      own.moved = own.dyed = false
    }
    if (changed) this.send()
    else if (anew) this.crowd.visible = false
  }

  /**
   * Where a spot of animal `i` is in the world in the pose it was last given: +z points ahead, +y up. Without
   * scale, so whatever is fastened there keeps its own size.
   */
  where(i: number, { at, part, ahead = [0, 0, 1], up = [0, 1, 0] }: Spot, out: THREE.Matrix4): THREE.Matrix4 {
    const { place } = this.own(i)
    const near = 0.01
    this.spot(i, at[0], at[1], at[2], part, Q)
    this.spot(i, at[0] + ahead[0] * near, at[1] + ahead[1] * near, at[2] + ahead[2] * near, part, Z).sub(Q)
    this.spot(i, at[0] + up[0] * near, at[1] + up[1] * near, at[2] + up[2] * near, part, Y).sub(Q)
    Z.transformDirection(place)
    Y.transformDirection(place)
    X.crossVectors(Y, Z).normalize()
    Y.crossVectors(Z, X)
    return out.makeBasis(X, Y, Z).setPosition(Q.applyMatrix4(place))
  }

  dispose(): void {
    this.object.removeFromParent()
    this.crowd.geometry.dispose()
    for (const { still } of this.company) still?.geometry.dispose()
  }

  private own(i: number): Own<Pose> {
    return this.company[i] as Own<Pose>
  }

  /** A point of animal `i` in its own space, bent like everything on that part. */
  private spot(i: number, x: number, y: number, z: number, part: number, out: THREE.Vector3): THREE.Vector3 {
    out.set(x, y, z)
    this.options.flex(out, N.set(0, 1, 0), part, this.own(i).pose)
    return out
  }

  private levelOf(own: Own<Pose>, eye: THREE.Vector3 | undefined): number {
    if (!eye) return 0
    const m = own.place.elements
    own.away = (eye.x - m[12]) ** 2 + (eye.y - m[13]) ** 2 + (eye.z - m[14]) ** 2
    let level = 0
    while (level < own.cuts.length - 1 && own.away > ((BEYOND[level] ?? Number.POSITIVE_INFINITY) * own.scale * (level < own.level ? BACK : 1)) ** 2) level++
    return level
  }

  /** Gives a few of those that lie still the shape that belongs to their distance. */
  private refine(eye: THREE.Vector3 | undefined): void {
    if (!eye) return
    for (let k = 0; k < CHANGES; k++) {
      let next: Own<Pose> | null = null
      for (const own of this.company) {
        if (own.shown && !own.live && !own.moved && (!next || own.away < next.away) && this.levelOf(own, eye) !== own.level) next = own
      }
      if (!next) return
      next.level = this.levelOf(next, eye)
      next.moved = true
    }
  }

  private mesh(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh<THREE.BufferGeometry> {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.matrixAutoUpdate = false
    return mesh
  }

  private attribute(name: 'position' | 'normal' | 'color' | 'part'): THREE.BufferAttribute {
    return this.crowd.geometry.getAttribute(name) as THREE.BufferAttribute
  }

  private room(corners: number, indices: number): void {
    this.crowd.geometry.dispose()
    this.crowd.geometry = blank(corners, new Uint32Array(indices), THREE.DynamicDrawUsage)
    this.crowd.geometry.boundingSphere = this.bounds
  }

  /** Gives everybody who moves a stretch of the shared corners. */
  private lay(): void {
    let corners = 0
    let indices = 0
    for (const own of this.company) {
      if (!own.live) continue
      const { part, index } = own.cuts[own.level] as Pattern
      corners += part.length
      indices += index.length
    }
    const { index: known } = this.crowd.geometry
    const wide = this.attribute('part').count
    if (corners > wide || indices > (known as THREE.BufferAttribute).count) this.room(Math.max(corners, Math.ceil(wide * 1.5)), Math.max(indices, Math.ceil((known as THREE.BufferAttribute).count * 1.5)))
    const list = this.crowd.geometry.index as THREE.BufferAttribute
    let start = 0
    let k = 0
    this.company.forEach((own, i) => {
      if (!own.live) return
      own.start = start
      this.label(own, i, this.attribute('part'), start)
      this.color(own, this.attribute('color'), start)
      const { part, index } = own.cuts[own.level] as Pattern
      for (const corner of index) list.array[k++] = start + corner
      start += part.length
    })
    list.needsUpdate = true
    this.crowd.geometry.setDrawRange(0, k)
    this.stretch.count = start * 3
  }

  /** Writes the ink identities of an animal. */
  private label(own: Own<Pose>, i: number, into: THREE.BufferAttribute, start: number): void {
    const { part } = own.cuts[own.level] as Pattern
    const from = ((this.options.first ?? 0) + i) * PARTS
    for (let c = 0; c < part.length; c++) into.array[start + c] = from + ((part[c] as number) % PARTS)
    into.needsUpdate = true
  }

  private color(own: Own<Pose>, into: THREE.BufferAttribute, start: number): void {
    const { dress } = this.options
    const { position, color, part } = own.cuts[own.level] as Pattern
    const i = this.company.indexOf(own)
    for (let c = 0; c < part.length; c++) {
      TINT.fromArray(color, c * 3)
      dress?.(i, TINT, part[c] as number, position[c * 3 + 1] as number)
      if (own.live) TINT.multiply(own.tint)
      TINT.toArray(into.array, (start + c) * 3)
    }
    into.needsUpdate = true
  }

  /** Bends every corner of an animal and puts it where it belongs in the world. */
  private bend(own: Own<Pose>, to: Float32Array, out: Float32Array, start: number): void {
    const { flex } = this.options
    const { pose, place } = own
    const { position, normal, part } = own.cuts[own.level] as Pattern
    const m = place.elements
    // Taken out one by one: unpacking the list would leave garbage behind in every frame.
    const xx = m[0]
    const yx = m[1]
    const zx = m[2]
    const xy = m[4]
    const yy = m[5]
    const zy = m[6]
    const xz = m[8]
    const yz = m[9]
    const zz = m[10]
    const x = m[12]
    const y = m[13]
    const z = m[14]
    const corners = part.length
    let from = 0
    let o = start * 3
    for (let c = 0; c < corners; c++, from += 3, o += 3) {
      P.x = position[from] as number
      P.y = position[from + 1] as number
      P.z = position[from + 2] as number
      N.x = normal[from] as number
      N.y = normal[from + 1] as number
      N.z = normal[from + 2] as number
      flex(P, N, part[c] as number, pose)
      to[o] = xx * P.x + xy * P.y + xz * P.z + x
      to[o + 1] = yx * P.x + yy * P.y + yz * P.z + y
      to[o + 2] = zx * P.x + zy * P.y + zz * P.z + z
      // The length does not matter: the shader makes unit vectors of them.
      out[o] = xx * N.x + xy * N.y + xz * N.z
      out[o + 1] = yx * N.x + yy * N.y + yz * N.z
      out[o + 2] = zx * N.x + zy * N.y + zz * N.z
    }
  }

  /** Has the corners of everybody who moves drawn. */
  private send(): void {
    const { crowd, stretch, bounds } = this
    crowd.visible = true
    for (const name of ['position', 'normal'] as const) {
      const attribute = this.attribute(name)
      // Handed over as one and the same object, because a new one would be garbage a moment later.
      attribute.updateRanges.length = 0
      attribute.updateRanges.push(stretch)
      attribute.needsUpdate = true
    }
    let count = 0
    bounds.center.setScalar(0)
    for (const own of this.company) {
      if (!own.live) continue
      bounds.center.add(P.setFromMatrixPosition(own.place))
      count++
    }
    bounds.center.divideScalar(count)
    bounds.radius = 0
    for (const own of this.company) {
      if (own.live) bounds.radius = Math.max(bounds.radius, P.setFromMatrixPosition(own.place).distanceTo(bounds.center) + own.cuts[0].reach * own.scale * STRETCH)
    }
  }

  /** Makes a mesh of its own of an animal that lies still, without the triangles that have shrunk to nothing. */
  private settle(own: Own<Pose>): void {
    const { index, part, reach } = own.cuts[own.level] as Pattern
    const corners = part.length
    const known = own.still?.geometry
    let geometry = known && known.getAttribute('part').count === corners ? known : blank(corners, new Uint32Array(0), THREE.StaticDrawUsage)
    const position = geometry.getAttribute('position') as THREE.BufferAttribute
    const at = position.array as Float32Array
    this.bend(own, at, geometry.getAttribute('normal').array as Float32Array, 0)
    if (this.sound.length < index.length) this.sound = new Uint32Array(index.length)
    let count = 0
    for (let t = 0; t < index.length; t += 3) {
      const a = index[t] as number
      const b = index[t + 1] as number
      const c = index[t + 2] as number
      X.fromArray(at, a * 3)
      if (Y.fromArray(at, b * 3).sub(X).cross(Z.fromArray(at, c * 3).sub(X)).lengthSq() < 1e-14) continue
      this.sound[count++] = a
      this.sound[count++] = b
      this.sound[count++] = c
    }
    if (geometry.index?.count === count) (geometry.index as THREE.BufferAttribute).array.set(this.sound.subarray(0, count))
    else {
      // Another number of triangles is another thing to whoever draws it.
      const next = new THREE.BufferGeometry()
      for (const name of ['position', 'normal', 'color', 'part'] as const) next.setAttribute(name, geometry.getAttribute(name))
      next.setIndex(new THREE.BufferAttribute(this.sound.slice(0, count), 1))
      geometry = next
    }
    if (geometry !== known) {
      known?.dispose()
      this.label(own, this.company.indexOf(own), geometry.getAttribute('part') as THREE.BufferAttribute, 0)
      this.color(own, geometry.getAttribute('color') as THREE.BufferAttribute, 0)
      geometry.boundingSphere = new THREE.Sphere()
    } else if (own.dyed) this.color(own, geometry.getAttribute('color') as THREE.BufferAttribute, 0)
    geometry.boundingSphere?.center.setFromMatrixPosition(own.place)
    if (geometry.boundingSphere) geometry.boundingSphere.radius = reach * own.scale * STRETCH
    for (const name of ['position', 'normal'] as const) (geometry.getAttribute(name) as THREE.BufferAttribute).needsUpdate = true
    ;(geometry.index as THREE.BufferAttribute).needsUpdate = true
    if (own.still) own.still.geometry = geometry
    else {
      own.still = this.mesh(geometry, own.ink)
      own.still.name = `${this.options.name}, still`
      this.object.add(own.still)
    }
    own.still.visible = true
  }
}

function blank(corners: number, index: Uint32Array, usage: THREE.Usage): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry()
  for (const [name, wide] of [['position', 3], ['normal', 3], ['color', 3], ['part', 1]] as const) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(corners * wide), wide).setUsage(usage))
  geometry.setIndex(new THREE.BufferAttribute(index, 1).setUsage(usage))
  return geometry
}
