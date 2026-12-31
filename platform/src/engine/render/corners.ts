import * as THREE from 'three'

const BOX = new THREE.Box3()
const CORNER = new THREE.Vector3()

/** How often the corners of a geometry have been rewritten. */
export function versionOf(geometry: THREE.BufferGeometry): number {
  let sum = geometry.index?.version ?? 0
  for (const name of ['position', 'normal', 'color', 'part']) {
    const attribute = geometry.attributes[name]
    if (attribute) sum += attribute instanceof THREE.InterleavedBufferAttribute ? attribute.data.version : attribute.version
  }
  return sum
}

/** The ball around the corners of a geometry as they are now, or around some of them, and the box if it is asked for. */
export function bound(geometry: THREE.BufferGeometry, into: THREE.Sphere, { some, box = BOX }: { some?: ArrayLike<number>; box?: THREE.Box3 } = {}): THREE.Sphere {
  const at = geometry.attributes['position'] as THREE.BufferAttribute
  const count = some?.length ?? at.count
  const { center } = into
  box.makeEmpty()
  for (let i = 0; i < count; i++) box.expandByPoint(CORNER.fromBufferAttribute(at, some ? (some[i] as number) : i))
  box.getCenter(center)
  let most = 0
  for (let i = 0; i < count; i++) most = Math.max(most, center.distanceToSquared(CORNER.fromBufferAttribute(at, some ? (some[i] as number) : i)))
  into.radius = Math.sqrt(most)
  return into
}

/** Corners that lie together in the middle: more than this are not part of anything, somebody has put them away there. */
const PUT_AWAY = 30

/** The corners that show, of a geometry that puts away what is hidden just now by shrinking it to its middle; undefined when all do. */
export function shown(geometry: THREE.BufferGeometry): number[] | undefined {
  const at = geometry.attributes['position'] as THREE.BufferAttribute
  const there: number[] = []
  for (let i = 0; i < at.count; i++) if (at.getX(i) !== 0 || at.getY(i) !== 0 || at.getZ(i) !== 0) there.push(i)
  return at.count - there.length > PUT_AWAY ? there : undefined
}

/** How much larger the ball around something is that leans in the wind. */
export function leaning(sway: number): number {
  return 1 + 2.5 * sway
}

/** Size of a pixel at a distance of one metre, for a picture of so many lines. */
export function pixelOf(camera: THREE.Camera, lines: number): number {
  return 2 / ((camera.projectionMatrix.elements[5] as number) * lines)
}

/** A share of a pixel by which a simpler shape may be off without anybody seeing it. */
export const UNSEEN = 0.5
/** Smaller things than this many pixels, measured from their middle, do not show. */
export const TINY = 0.45

/** The simplest of some versions that may be so far off, metres. The one in use is kept a little longer, so that nothing goes to and fro. */
export function simplest<V extends { readonly off: number }>(versions: readonly V[], off: number, used: V | null): V | null {
  let best: V | null = null
  for (const version of versions) {
    if (version.off > (version === used ? off * 1.2 : off)) break
    best = version
  }
  return best
}
