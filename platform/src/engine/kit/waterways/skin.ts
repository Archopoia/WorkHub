import * as THREE from 'three'
import type { Bed } from './spread'

/** One corner of a bed and of the water that lies on it when it is full. */
export interface Corner {
  /** On the dry bed. */
  x: number
  y: number
  z: number
  /** Way in which the water gets thicker: up from a floor, outwards from the wall of a step. */
  normal: readonly [number, number, number]
  /** Metres of water here when all is full; below 0 it never gets wet. */
  deep: number
  /** The same where it is deepest hereabouts: water comes and goes there first. */
  most: number
  /** Metres to the nearest bank or stone; below 0 nothing is drawn. */
  shore: number
  /** Metres across the way of the water, so that its drawing differs from bank to bank. */
  side: number
  /** How white it is always beaten, 0..1: at the foot of a fall. */
  churn?: number
  /** Metres behind its edge over which the water rises to its full depth. */
  swell: number
  /** Metres from one line of the drawing to the next. */
  grain: number
  /** 0 lying, 1 falling. */
  fall?: number
  /** Paint of the dry bed; null where there is none, over a floor that is drawn already or in the air. */
  color: THREE.Color | null
  /** See `Bed`. */
  drag?: number
  pause?: number
  fill?: number
}

/** Corners in one line along the way of the water. Its edge is looked for along them. */
export interface Lane {
  readonly corners: readonly number[]
  /** Metres of edge for which it speaks: from bank to bank in a channel, a share of a wide floor. */
  readonly width: number
}

/** How fast water runs over the drawing of a fall compared to the drawing of a channel. */
const RACE = 4

/** Collects the corners and triangles of a bed with everything the water needs to know about them. */
export class Skin {
  private readonly corners: Corner[] = []
  private readonly faces: number[] = []
  private readonly leaps: Array<readonly [number, number, number]> = []
  readonly lanes: Lane[] = []
  /** For every corner that lies in a line from bank to bank, that whole line. */
  readonly rows = new Map<number, readonly number[]>()

  get count(): number {
    return this.corners.length
  }

  get triangles(): number {
    return this.faces.length / 3
  }

  /** Returns the number of the corner. */
  corner(corner: Corner): number {
    return this.corners.push(corner) - 1
  }

  at(index: number): Corner {
    return this.corners[index] as Corner
  }

  /** Counted against the clock seen from the side on which the water is. */
  face(a: number, b: number, c: number): void {
    this.faces.push(a, b, c)
  }

  /** Joins two lines of equally many corners; the second lies ahead when the first runs from left to right. */
  strip(near: readonly number[], far: readonly number[]): void {
    for (let i = 1; i < near.length; i++) {
      const [a, b, c, d] = [near[i - 1], near[i], far[i], far[i - 1]] as [number, number, number, number]
      // The shorter diagonal keeps triangles round where a row is much wider than the next.
      if (this.apart(a, c) <= this.apart(b, d)) {
        this.face(a, b, c)
        this.face(a, c, d)
      } else {
        this.face(a, b, d)
        this.face(b, c, d)
      }
    }
  }

  leap(from: number, to: number, metres: number): void {
    this.leaps.push([from, to, metres])
  }

  lane(corners: readonly number[], width: number): void {
    if (corners.length > 1) this.lanes.push({ corners, width })
  }

  /** Names a line from bank to bank: where a gate can hold the water up. */
  row(corners: readonly number[]): readonly number[] {
    for (const corner of corners) this.rows.set(corner, corners)
    return corners
  }

  private apart(a: number, b: number): number {
    const p = this.at(a)
    const q = this.at(b)
    return Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)
  }

  /** What the water has to know. With `drawing` metres count as they do for the lines drawn on it, which race down a fall. */
  bed(drawing = false): Bed {
    const { corners, leaps } = this
    const at = new Float32Array(corners.length * 3)
    corners.forEach(({ x, y, z }, i) => at.set([x, y, z], i * 3))
    return {
      at,
      faces: Uint32Array.from(this.faces),
      drag: Float32Array.from(corners, ({ fall = 0, drag = 1 }) => (drawing ? 1 / (1 + (RACE - 1) * fall) : drag)),
      pause: Float32Array.from(corners, ({ pause = 0 }) => (drawing ? 0 : pause)),
      fill: Float32Array.from(corners, ({ fill = 0 }) => (drawing ? 0 : fill)),
      leaps,
    }
  }

  /** `along` is the number of metres to every corner as the drawing on the dry bed counts them. */
  geometry(along: ArrayLike<number>): THREE.BufferGeometry {
    const { corners } = this
    const n = corners.length
    const position = new Float32Array(n * 3)
    const normal = new Float32Array(n * 3)
    const shape = new Float32Array(n * 4)
    const way = new Float32Array(n * 4)
    const place = new Float32Array(n * 2)
    const color = new Uint8Array(n * 4)
    corners.forEach((c, i) => {
      position.set([c.x, c.y, c.z], i * 3)
      const l = Math.hypot(...c.normal) || 1
      normal.set([c.normal[0] / l, c.normal[1] / l, c.normal[2] / l], i * 3)
      shape.set([c.deep, c.most, c.shore, c.churn ?? 0], i * 4)
      way.set([0, c.swell, c.grain, c.fall ?? 0], i * 4)
      place.set([along[i] as number, c.side], i * 2)
      if (c.color) color.set([c.color.r * 255, c.color.g * 255, c.color.b * 255, 255].map(Math.round), i * 4)
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(position, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
    g.setAttribute('shape', new THREE.BufferAttribute(shape, 4))
    g.setAttribute('way', new THREE.BufferAttribute(way, 4))
    g.setAttribute('place', new THREE.BufferAttribute(place, 2))
    g.setAttribute('ground', new THREE.BufferAttribute(color, 4, true))
    g.setIndex(n < 65_536 ? new THREE.Uint16BufferAttribute(this.faces, 1) : new THREE.Uint32BufferAttribute(this.faces, 1))
    g.computeBoundingSphere()
    return g
  }
}
