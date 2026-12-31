import * as THREE from 'three'
import { bake } from '@/engine/kit/bake'
import type { LocalSolid, Prop } from '@/engine/kit/prop'
import { ink, type InkOptions } from '@/engine/render/InkMaterial'
import { paint } from '@/engine/render/palette'

/** The workbench every furnishing is put together on. */

/** A point or three angles: x, y, z. */
export type Vec = readonly [number, number, number]

/** Where a piece goes: position, turn (radians, x then y then z) and stretch. */
export interface Fit {
  at?: Vec
  turn?: Vec
  size?: number | Vec
}

/** How a surface is drawn. Colour is painted into the vertices, so a prop costs one draw call per finish, not per colour. */
export type Finish = Pick<InkOptions, 'pattern' | 'scale' | 'hatch' | 'line' | 'glow' | 'side'>

/** Plain paint, the finish of most things. */
export const FLAT: Finish = {}
/** Upright boards with their seams drawn. */
export const TIMBER: Finish = { pattern: 'plank', scale: 0.21 }
/** Woven stuff in small pieces, seen from both sides. */
export const CLOTH: Finish = { pattern: 'cloth', scale: 0.3, side: THREE.DoubleSide }
/** Cloth by the sail: long folds that still read from the next dune. */
export const CANVAS: Finish = { pattern: 'cloth', scale: 0.9, side: THREE.DoubleSide }
/** Basketwork. */
export const WICKER: Finish = { pattern: 'brick', scale: 0.075 }
/** Paper and painted panels: neither they nor the drawing on them get a contour, so small signs stay clean and coloured ink stays coloured. */
export const PAPER: Finish = { line: 0 }
/** Lamp glass and flames: lit from within, never shaded. */
export const LIGHT: Finish = { glow: 1 }

/** Colours a surface face by face, from the centre of the face and its number. */
export type Painter = (centre: THREE.Vector3, face: number) => string

/** The shared material of a finish. Patterns stick to the object, so props can be turned and moved. */
export function surfaceOf(finish: Finish): THREE.ShaderMaterial {
  return ink({ ...finish, vertexColors: true, local: true })
}

const triangle = new THREE.Triangle()

/** The corners of all triangles that have an area. The others have no direction and would leave black specks. */
function sound(geometry: THREE.BufferGeometry): number[] {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  const order = geometry.index
  const corners: number[] = []
  for (let i = 0; i < (order ?? position).count; i += 3) {
    const a = order ? order.getX(i) : i
    const b = order ? order.getX(i + 1) : i + 1
    const c = order ? order.getX(i + 2) : i + 2
    if (triangle.setFromAttributeAndIndices(position, a, b, c).getArea() > 5e-8) corners.push(a, b, c)
  }
  return corners
}

/** Returns the same shape with colours painted into it; the source geometry stays untouched. */
export function dye(geometry: THREE.BufferGeometry, color: string | Painter): THREE.BufferGeometry {
  const source = typeof color === 'string' || !geometry.index ? geometry : geometry.toNonIndexed()
  const position = source.getAttribute('position') as THREE.BufferAttribute
  const tint = new Float32Array(position.count * 3)
  if (typeof color === 'string') {
    const c = paint(color)
    for (let i = 0; i < position.count; i++) tint.set([c.r, c.g, c.b], i * 3)
  } else {
    const centre = new THREE.Vector3()
    const p = new THREE.Vector3()
    for (let f = 0; f < position.count / 3; f++) {
      centre.set(0, 0, 0)
      for (let k = 0; k < 3; k++) centre.add(p.fromBufferAttribute(position, f * 3 + k))
      const c = paint(color(centre.divideScalar(3), f))
      for (let k = 0; k < 3; k++) tint.set([c.r, c.g, c.b], (f * 3 + k) * 3)
    }
  }
  const out = new THREE.BufferGeometry()
  out.setIndex(sound(source))
  for (const name of ['position', 'normal', 'part']) {
    const attribute = source.getAttribute(name)
    if (attribute) out.setAttribute(name, attribute)
  }
  out.setAttribute('color', new THREE.BufferAttribute(tint, 3))
  return out
}

/** Collects painted pieces, then collapses them into one object. */
export class Assembly {
  constructor(
    readonly root: THREE.Group = new THREE.Group(),
    private readonly line = 1,
    private readonly hatch = 1,
  ) {}

  add(geometry: THREE.BufferGeometry, color: string | Painter, finish: Finish = FLAT, fit: Fit = {}): THREE.Mesh {
    const mesh = new THREE.Mesh(dye(geometry, color), surfaceOf({ ...finish, line: (finish.line ?? 1) * this.line, hatch: (finish.hatch ?? 1) * this.hatch }))
    settle(mesh, fit)
    this.root.add(mesh)
    return mesh
  }

  /** A part with its own place and turn; pieces added to it follow. */
  within(fit: Fit): Assembly {
    const group = new THREE.Group()
    settle(group, fit)
    this.root.add(group)
    return new Assembly(group, this.line, this.hatch)
  }

  /** The same place with lighter contours, for heaps of small things that would otherwise turn black from afar. */
  fine(): Assembly {
    return new Assembly(this.root, 0.5, this.hatch)
  }

  /** The same place hatched sparingly, for rooms and hoods that lie in shade all day: their colours stay readable. */
  shaded(): Assembly {
    return new Assembly(this.root, this.line, 0.3)
  }

  bake(name: string): THREE.Group {
    return bake(this.root, { name })
  }
}

function settle(object: THREE.Object3D, { at, turn, size }: Fit): void {
  if (at) object.position.set(...at)
  if (turn) object.rotation.set(...turn)
  if (typeof size === 'number') object.scale.setScalar(size)
  else if (size) object.scale.set(...size)
}

/** Puts a finished moving or changing part together and marks it for shadows. */
export function assemble(name: string, build: (a: Assembly) => void): THREE.Group {
  const a = new Assembly()
  build(a)
  return a.bake(name)
}

/** A straight wall for `solids`, from one point (x, z) to another. */
export function wall(from: readonly [number, number], to: readonly [number, number], thickness: number, top: number, bottom?: number): LocalSolid {
  const dx = to[0] - from[0]
  const dz = to[1] - from[1]
  return { x: (from[0] + to[0]) / 2, z: (from[1] + to[1]) / 2, half: [Math.hypot(dx, dz) / 2, thickness / 2], yaw: Math.atan2(-dz, dx), top, ...(bottom === undefined ? {} : { bottom }) }
}

const shelf = new Map<string, THREE.Group>()

/**
 * A prop without moving parts. It is built once per set of options; further copies share the geometry.
 * `solids` stay empty for loose things below the knee: nobody should be stopped by a bowl.
 */
export function still(name: string, options: object, solids: LocalSolid[], build: (a: Assembly) => void): Prop {
  const key = name + JSON.stringify(options)
  let first = shelf.get(key)
  if (!first) shelf.set(key, (first = assemble(name, build)))
  return { object: first.clone(), solids }
}
