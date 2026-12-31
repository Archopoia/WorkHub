import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import { turned } from '@/engine/kit/shapes'
import { pane, surround, type Opening } from './arches'
import { FINISH, type Finish, type Mason } from './Mason'
import { limb, polar, revolve, ring, TAU, type Point } from './forms'

/** Doors, windows, lamps, basins: the small things that every building shares. */

/** Turns a point given in the frame of a wall fitting (x right, y up, z out) into the frame of the building. */
export function onWall(at: Point, yaw: number, p: Point): Point {
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  return [at[0] + p[0] * c + p[2] * s, at[1] + p[1], at[2] - p[0] * s + p[2] * c]
}

export interface WindowOptions {
  width?: number
  height?: number
  trim: string
  /** Somebody is at home: the window shines. */
  lit?: boolean
  /** How far the hood stands out of the wall. */
  depth?: number
  finish?: Finish
}

/** A deep-set water-drop window. `at` is the middle of its sill on the face of the wall. */
export function dropWindow(m: Mason, at: Point, yaw: number, options: WindowOptions): void {
  const { width = 0.7, height = 1.5, trim, lit = false, depth = 0.34, finish = FINISH.plain } = options
  const o: Opening = { at: 0, width, spring: height * 0.5, rise: height * 0.5, sill: 0 }
  m.set(surround(o, { border: width * 0.24, depth: depth + 0.25, off: -0.25, detail: 8 }), trim, finish, { at, yaw })
  m.set(pane(o, { detail: 8 }), lit ? PAINT.lemon : PAINT.night, lit ? FINISH.lamp : FINISH.plain, { at: onWall(at, yaw, [0, 0, depth * 0.3]), yaw, flat: true })
}

/** A round porthole with a thick rim. `at` is its middle on the face of the wall. */
export function eyeWindow(m: Mason, at: Point, yaw: number, options: { radius?: number; trim: string; lit?: boolean; depth?: number; pitch?: number }): void {
  const { radius = 0.42, trim, lit = false, depth = 0.26, pitch = 0 } = options
  const rim = turned(
    [
      [radius * 1.36, -0.3],
      [radius * 1.36, depth * 0.7],
      [radius * 1.24, depth],
      [radius * 1.02, depth],
      [radius, depth * 0.8],
      [radius, 0],
    ],
    18,
  )
  m.set(rim, trim, FINISH.plain, { at, yaw, pitch: Math.PI / 2 + pitch })
  const glass = new THREE.CircleGeometry(radius * 1.01, 18).rotateX(-Math.PI / 2).translate(0, depth * 0.3, 0)
  m.set(glass, lit ? PAINT.lemon : PAINT.night, lit ? FINISH.lamp : FINISH.plain, { at, yaw, pitch: Math.PI / 2 + pitch, flat: true })
}

export interface DoorOptions {
  width?: number
  /** Clear height in the middle. */
  height?: number
  trim: string
  leaf: string
  /** How far the porch stands out of the wall. */
  depth?: number
  finish?: Finish
}

/** A door under a water-drop porch, 2.3 m high unless asked otherwise. `at` is the middle of its threshold. */
export function dropDoor(m: Mason, at: Point, yaw: number, options: DoorOptions): void {
  const { width = 1.25, height = 2.5, trim, leaf, depth = 0.5, finish = FINISH.plain } = options
  const o: Opening = { at: 0, width, spring: height * 0.55, rise: height * 0.45 }
  m.set(surround(o, { border: 0.26, depth: depth + 0.4, off: -0.4, detail: 10 }), trim, finish, { at, yaw })
  m.set(pane(o, { detail: 10 }), leaf, FINISH.planks, { at: onWall(at, yaw, [0, 0, depth * 0.3]), yaw, flat: true })
  const knob = turned(
    [
      [0.16, 0],
      [0.16, 0.05],
      [0.07, 0.08],
      [0.06, 0.13],
      [0, 0.15],
    ],
    12,
  )
  m.set(knob, trim, FINISH.plain, { at: onWall(at, yaw, [width * 0.24, 1.05, depth * 0.3]), yaw, pitch: Math.PI / 2, flat: true })
  m.set(ring({ inner: 0, outer: width * 0.95, bottom: -0.5, top: 0.12, from: -Math.PI / 2, to: Math.PI / 2, sides: 12 }), trim, FINISH.plain, { at: onWall(at, yaw, [0, 0, depth]), yaw })
}

/** A lamp shaped like a drop of light, hanging or standing, held by a small metal cup. */
export function dropLamp(m: Mason, at: Point, size: number, metal: string, hanging = false): void {
  const s = hanging ? -1 : 1
  const cup = turned(
    [
      [0.1, -0.02],
      [0.4, 0.08],
      [0.48, 0.26],
      [0.4, 0.27],
    ],
    12,
  )
  const drop = turned(
    [
      [0.28, 0.1],
      [0.42, 0.34],
      [0.42, 0.62],
      [0.3, 0.92],
      [0.13, 1.2],
      [0, 1.46],
    ],
    14,
    1,
  )
  m.set(cup, metal, FINISH.plain, { at, scale: [size, size * s, size] })
  m.set(drop, PAINT.lemon, FINISH.lamp, { at, scale: [size, size * s, size], flat: true })
}

/** A slim post with a drop lamp on top; blocks its foot. */
export function lampPost(m: Mason, at: Point, height: number, metal: string): void {
  m.set(
    turned(
      [
        [0.2, -0.8],
        [0.2, 0.18],
        [0.09, 0.42],
        [0.06, height * 0.6],
        [0.09, height - 0.05],
        [0.16, height],
      ],
      10,
    ),
    metal,
    FINISH.plain,
    { at },
  )
  dropLamp(m, [at[0], at[1] + height, at[2]], 0.34, metal)
  m.post(at[0], at[2], 0.2, at[1] + height)
}

/** A string of beads and a needle: the tip of roofs. Returns the height of its point. */
export function finial(m: Mason, at: Point, size: number, metal: string, beads = 2): number {
  const profile: Array<[number, number]> = [[0.2, -0.3]]
  let y = 0
  for (let k = 0; k < beads; k++) {
    const r = 0.34 * Math.pow(0.72, k)
    profile.push([r * 0.5, y], [r, y + r * 0.62], [r * 0.9, y + r * 1.15], [r * 0.4, y + r * 1.7])
    y += r * 1.7
  }
  profile.push([0.07, y + 0.12], [0.035, y + 0.9], [0, y + 1.7])
  m.set(turned(profile, 10, 0.9), metal, FINISH.plain, { at, scale: size })
  return at[1] + (y + 1.7) * size
}

/** Turned collar around a shaft: the joints of the civilisation's bones. */
export function collar(radius: number, thickness: number, height: number, sides = 28): THREE.BufferGeometry {
  return turned(
    [
      [radius * 0.96, -height * 0.5],
      [radius + thickness * 0.75, -height * 0.36],
      [radius + thickness, -height * 0.05],
      [radius + thickness, height * 0.16],
      [radius + thickness * 0.6, height * 0.42],
      [radius * 0.96, height * 0.5],
    ],
    sides,
    0.9,
  )
}

/** Ribs under an overhang, like the gills of a mushroom. */
export function gills(inner: number, outer: number, bottom: number, top: number, count: number): THREE.BufferGeometry {
  return revolve(
    [
      [inner * 0.98, bottom],
      [inner + (outer - inner) * 0.3, bottom + (top - bottom) * 0.42],
      [outer, top],
    ],
    { sides: count * 2, shape: (a, t) => 1 - 0.1 * t * (Math.round((a / TAU) * count * 2) % 2), angle: 0.25 },
  )
}

export interface BasinOptions {
  radius: number
  /** Height of the kerb. */
  height?: number
  depth?: number
  body: string
  trim: string
  /** Number of lobes of the kerb; 0 is a plain circle. */
  lobes?: number
  sides?: number
}

/** Kerb and floor of a pool; people can step onto the kerb and wade inside. Water is added by the owner. */
export function basin(m: Mason, at: Point, options: BasinOptions): void {
  const { radius, height = 0.5, depth = 0.05, body, trim, lobes = 0, sides = 40 } = options
  const shape = lobes ? (a: number): number => 1 + 0.07 * Math.pow(Math.abs(Math.sin((a * lobes) / 2)), 0.7) : undefined
  m.set(
    revolve(
      [
        [radius + 0.16, -1],
        [radius + 0.12, height * 0.55],
        [radius + 0.3, height * 0.72],
        [radius + 0.3, height],
        [radius - 0.12, height],
        [radius - 0.14, -depth],
      ],
      { sides, shape, gores: lobes || undefined },
    ),
    body,
    FINISH.plain,
    { at },
  )
  m.set(revolve([[radius, -depth], [0, -depth]], { sides, shape }), trim, FINISH.paving, { at, flat: true })
  m.curb(radius + 0.09, 0.44, 0, TAU, at[1] + height, { at: [at[0], at[2]], walkable: true })
}

/** Flat sheet of water for a basin of the given radius. */
export function pool(radius: number, lobes = 0, sides = 40): THREE.BufferGeometry {
  const shape = lobes ? (a: number): number => 1 + 0.07 * Math.pow(Math.abs(Math.sin((a * lobes) / 2)), 0.7) : undefined
  return revolve([[radius, 0], [0, 0]], { sides, shape })
}

/** A curved bracket or flagpole that starts on a wall and ends in the air; returns where a banner hangs. */
export function bannerMast(m: Mason, at: Point, height: number, metal: string, accent: string): Point {
  m.set(limb([[at[0], -0.8, at[2]], [at[0], height * 0.5, at[2]], [at[0], height, at[2]]], [0.13, 0.1, 0.06], { sides: 8, steps: 6 }), metal)
  const [bx, by, bz] = polar(0.16, 0, 0)
  m.set(turned([[0.02, 0], [bz + 0.02, 0.14], [bz * 0.8, 0.3], [0.03, 0.52], [0, 0.6]], 10, 0.9), accent, FINISH.plain, { at: [at[0] + bx, height + by - 0.05, at[2]] })
  m.post(at[0], at[2], 0.16, height)
  return [at[0], height - 0.35, at[2]]
}
