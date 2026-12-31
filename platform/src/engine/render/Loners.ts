import * as THREE from 'three'
import { OFF } from './carve'
import { type Carver, shapeOf } from './Carver'
import { bound, leaning, shown, simplest, TINY, UNSEEN, versionOf } from './corners'
import { paintOf } from './InkMaterial'

/** With more copies than this a mesh surrounds the viewer, and measuring it would never leave anything out. */
const MANY = 64
/** People and beasts take several calls each, so they are left out at this many pixels from middle to top already. */
const SPECK = 1.6
/** Fewer triangles than this are not worth carving. */
const WORTH = 80

/** The same corners in fewer triangles, and how far that may be off, metres. */
interface Twin {
  readonly off: number
  readonly geometry: THREE.BufferGeometry
}

interface Twins {
  readonly seen: readonly Twin[]
  readonly shade: readonly Twin[]
  /** Changes of the corners the twins were made after. */
  readonly corners: number
}

const NONE: Twins = { seen: [], shade: [], corners: -1 }

/** A mesh, what is known of it, and how its owner left it for this picture. */
interface Loner {
  readonly mesh: THREE.Mesh
  geometry: THREE.BufferGeometry
  culled: boolean
  /** Changes of its corners and of its copies that the bounds know about. */
  corners: number
  copies: number
  /** What it reaches in its own axes, all its copies together and leaning in the wind, and where that is. */
  readonly bounds: THREE.Sphere
  readonly around: THREE.Sphere
  /** Metres in one unit of its largest copy. */
  scale: number
  /** The largest of its copies, in the axes of the mesh. */
  largest: number
  /** How far one copy is from its middle to its end when nothing is stretched out. */
  size: number
  twins: Twins
  /** What it is seen as, if not as it was built. */
  used: Twin | null
}

const ONE = new THREE.Sphere()
const COPY = new THREE.Matrix4()
const PART = new THREE.Sphere()
const ALL = new THREE.Box3()

/**
 * What cannot be drawn together with others: people, beasts, plants in many copies, water that never rests.
 * For the time of one picture they get their true bounds, a simpler shape when they are far away, and are left
 * out when they are too small to be seen. Their owners never notice.
 */
export class Loners {
  private readonly known = new WeakMap<THREE.Mesh, Loner>()
  private readonly twins = new WeakMap<THREE.BufferGeometry, Twins>()
  /** Those in this picture. */
  private readonly guests: Loner[] = []

  constructor(private readonly carver: Pick<Carver, 'order'>) {}

  /** Takes note of a mesh that is in the scene. */
  meet(mesh: THREE.Mesh): void {
    if (Array.isArray(mesh.material) || mesh.layers.mask !== 1 || 'isBatchedMesh' in mesh) return
    const paint = paintOf(mesh.material)
    if (!paint || !mesh.geometry.attributes['position']) return
    let loner = this.known.get(mesh)
    if (!loner) {
      loner = { mesh, geometry: mesh.geometry, culled: true, corners: -1, copies: -1, bounds: new THREE.Sphere(), around: new THREE.Sphere(), scale: 1, largest: 1, size: 0, twins: NONE, used: null }
      this.known.set(mesh, loner)
    }
    if (!measure(loner, leaning(paint.sway))) return
    loner.geometry = mesh.geometry
    loner.culled = mesh.frustumCulled
    loner.around.copy(loner.bounds).applyMatrix4(mesh.matrixWorld)
    loner.scale = mesh.matrixWorld.getMaxScaleOnAxis() * loner.largest
    this.guests.push(loner)
  }

  /** Prepares them for the eye of a viewer; `pixel` is the size of one at a distance of a metre. */
  show(eye: THREE.Vector3, pixel: number): void {
    for (const loner of this.guests) {
      const { mesh, around, scale } = loner
      const near = Math.max(0, eye.distanceTo(around.center) - around.radius)
      if (loner.size * scale < pixel * near * ('isSkinnedMesh' in mesh ? SPECK : TINY)) {
        mesh.layers.mask = 0
        continue
      }
      mesh.frustumCulled = true
      loner.twins = this.twinsOf(loner)
      loner.used = simplest(loner.twins.seen, (UNSEEN * pixel * near) / scale, loner.used)
      if (loner.used) mesh.geometry = loner.used.geometry
    }
  }

  /** Prepares them for a shadow map that shows nothing finer than `off` metres. What the viewer sees has been listed by then and stays. */
  shade(off: number): void {
    for (const { mesh, geometry, scale, twins } of this.guests) mesh.geometry = simplest(twins.shade, off / scale, null)?.geometry ?? geometry
  }

  /** Gives them back to their owners. */
  release(): void {
    for (const { mesh, geometry, culled } of this.guests) {
      mesh.geometry = geometry
      mesh.frustumCulled = culled
      mesh.layers.mask = 1
    }
    this.guests.length = 0
  }

  /** The simpler shapes of a mesh. Once somebody rewrites its corners they are wrong, and it is drawn as it is from then on; the same while it is drawn stroke by stroke. */
  private twinsOf(loner: Loner): Twins {
    const { geometry, corners } = loner
    if (Number.isFinite(geometry.drawRange.count)) return NONE
    const twins = this.twins.get(geometry) ?? this.order(loner)
    if (twins === NONE || twins.corners === corners) return twins
    // They share its corners on the graphics card, so all of it goes there again.
    geometry.dispose()
    this.twins.set(geometry, NONE)
    return NONE
  }

  /** Has simpler shapes made of a mesh that is seen for the first time; they are there some pictures later. */
  private order({ mesh, geometry, scale }: Loner): Twins {
    this.twins.set(geometry, NONE)
    // The corners of everything else never rest.
    if (!('isSkinnedMesh' in mesh) && !('isInstancedMesh' in mesh)) return NONE
    const triangles = (geometry.index?.count ?? (geometry.attributes['position'] as THREE.BufferAttribute).count) / 3
    const shape = triangles < WORTH ? null : shapeOf(geometry, (mesh.material as THREE.ShaderMaterial).vertexColors, scale)
    if (!shape) return NONE
    const corners = versionOf(geometry)
    this.carver.order(shape, ({ seen, shade }) => {
      if (versionOf(geometry) !== corners) return
      const twins = (lists: readonly Uint32Array[], offs: readonly number[]): Twin[] => lists.map((list, i) => ({ off: (offs[i] as number) / scale, geometry: twinOf(geometry, list) }))
      const both = { seen: twins(seen, OFF.seen), shade: twins(shade, OFF.shade), corners }
      this.twins.set(geometry, both)
      geometry.addEventListener('dispose', () => {
        for (const twin of [...both.seen, ...both.shade]) twin.geometry.dispose()
      })
    })
    return NONE
  }
}

/** Brings the bounds of a mesh up to date; `lean` tells how much larger they get in the wind. False when nobody can tell how far it reaches. */
function measure(loner: Loner, lean: number): boolean {
  const { mesh, bounds } = loner
  const { geometry } = mesh
  const corners = versionOf(geometry)
  const changed = corners !== loner.corners
  if ('isInstancedMesh' in mesh) {
    const { count, instanceMatrix } = mesh as THREE.InstancedMesh
    if (count > MANY) return false
    const copies = instanceMatrix.version * (MANY + 1) + count
    if (changed || copies !== loner.copies) together(mesh as THREE.InstancedMesh, loner, lean)
    loner.copies = copies
    ;(mesh as THREE.InstancedMesh).boundingSphere = bounds
  } else if ('isSkinnedMesh' in mesh) {
    const { boundingSphere } = mesh as THREE.SkinnedMesh
    if (!boundingSphere) return false
    if (changed) loner.size = bound(geometry, PART).radius
    bounds.copy(boundingSphere)
  } else if (mesh.frustumCulled) {
    // Its owner knows how far it reaches, now and later.
    if (!geometry.boundingSphere) geometry.computeBoundingSphere()
    loner.size = bounds.copy(geometry.boundingSphere as THREE.Sphere).radius
  } else if (changed) {
    loner.size = bound(geometry, bounds, { some: shown(geometry) }).radius
    bounds.radius *= lean
    geometry.boundingSphere = bounds
  }
  loner.corners = corners
  return true
}

/** Measures all copies of a mesh together. */
function together(mesh: THREE.InstancedMesh, loner: Loner, lean: number): void {
  const { center } = loner.bounds
  loner.size = bound(mesh.geometry, ONE).radius
  ONE.radius *= lean
  loner.largest = 0
  ALL.makeEmpty()
  const each = (take: (copy: THREE.Sphere) => void): void => {
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, COPY)
      const scale = COPY.getMaxScaleOnAxis()
      if (scale === 0) continue
      loner.largest = Math.max(loner.largest, scale)
      take(PART.copy(ONE).applyMatrix4(COPY))
    }
  }
  each((copy) => ALL.expandByPoint(copy.center))
  ALL.getCenter(center)
  let radius = 0
  each((copy) => {
    radius = Math.max(radius, center.distanceTo(copy.center) + copy.radius)
  })
  loner.bounds.radius = radius
}

/** The corners of a geometry with another list of triangles. */
function twinOf(geometry: THREE.BufferGeometry, list: Uint32Array): THREE.BufferGeometry {
  const twin = new THREE.BufferGeometry()
  for (const [name, attribute] of Object.entries(geometry.attributes)) twin.setAttribute(name, attribute)
  const few = (geometry.attributes['position'] as THREE.BufferAttribute).count < 65_536
  twin.setIndex(new THREE.BufferAttribute(few ? Uint16Array.from(list) : list, 1))
  twin.boundingSphere = geometry.boundingSphere
  return twin
}
