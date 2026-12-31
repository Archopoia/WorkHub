import * as THREE from 'three'
import type { Rng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { turned } from '@/engine/kit/shapes'
import { pane, surround, type Opening } from './arches'
import { block, revolve, ring, TAU, type Point } from './forms'
import { FINISH, type Mason } from './Mason'

/** Doors, windows, lamps, basins: the small things that every building shares. */

/** Turns a point given in the frame of a wall fitting (x right, y up, z out) into the frame of the building. */
export function onWall(at: Point, yaw: number, p: Point): Point {
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  return [at[0] + p[0] * c + p[2] * s, at[1] + p[1], at[2] - p[0] * s + p[2] * c]
}

interface WindowOptions {
  width?: number
  height?: number
  trim: string
  /** Somebody is at home: the window shines. */
  lit?: boolean
  /** How far the hood stands out of the wall. */
  depth?: number
}

/** A deep-set water-drop window. `at` is the middle of its sill on the face of the wall. */
export function dropWindow(m: Mason, at: Point, yaw: number, options: WindowOptions): void {
  const { width = 0.7, height = 1.5, trim, lit = false, depth = 0.34 } = options
  const o: Opening = { at: 0, width, spring: height * 0.5, rise: height * 0.5, sill: 0 }
  m.set(surround(o, { border: width * 0.24, depth: depth + 0.25, off: -0.25, detail: 8, free: true }), trim, FINISH.plain, { at, yaw })
  m.set(pane(o, { detail: 8 }), lit ? PAINT.lemon : PAINT.night, lit ? FINISH.lamp : FINISH.plain, { at: onWall(at, yaw, [0, 0, depth * 0.3]), yaw, flat: lit })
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
  m.set(glass, lit ? PAINT.lemon : PAINT.night, lit ? FINISH.lamp : FINISH.plain, { at, yaw, pitch: Math.PI / 2 + pitch, flat: lit })
}

interface DoorOptions {
  width?: number
  /** Clear height in the middle. */
  height?: number
  trim: string
  leaf: string
  /** How far the porch stands out of the wall. */
  depth?: number
}

/** A door under a water-drop porch with a low step in front. `at` is the middle of its threshold; the leaf and the jambs block the way. */
export function dropDoor(m: Mason, at: Point, yaw: number, options: DoorOptions): void {
  const { width = 1.25, height = 2.5, trim, leaf, depth = 0.5 } = options
  const o: Opening = { at: 0, width, spring: height * 0.55, rise: height * 0.45 }
  const border = 0.26
  // Deep enough to end inside a wall that is round or leans back.
  const back = 0.95
  m.set(surround(o, { border, depth: depth + back, off: -back, detail: 10, free: true }), trim, FINISH.plain, { at, yaw })
  m.set(pane(o, { detail: 10, boards: 4 }), leaf, FINISH.plain, { at: onWall(at, yaw, [0, 0, depth * 0.3]), yaw })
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
  m.set(knob, trim, FINISH.plain, { at: onWall(at, yaw, [width * 0.24, 1.05, depth * 0.3]), yaw, pitch: Math.PI / 2 })
  const step = { radius: width * 0.95, top: 0.12 }
  m.set(ring({ inner: 0, outer: step.radius, bottom: -0.5, top: step.top, from: -Math.PI / 2, to: Math.PI / 2, sides: 12 }), trim, FINISH.plain, { at: onWall(at, yaw, [0, 0, depth]), yaw })
  const under = { bottom: at[1] - 0.5 }
  const fill = (x: number, z: number, half: readonly [number, number]): void => {
    const [bx, , bz] = onWall(at, yaw, [x, 0, z])
    m.crate(bx, bz, half, at[1] + height, { yaw, ...under })
  }
  fill(0, depth * 0.3 - 0.2, [width / 2, 0.2])
  for (const s of [1, -1]) fill(s * (width + border) * 0.5, depth / 2, [border / 2, depth / 2])
  const [sx, , sz] = onWall(at, yaw, [0, 0, depth])
  m.post(sx, sz, step.radius, at[1] + step.top, { walkable: true, ...under })
}

/** A lamp shaped like a drop of light, hanging or standing, held by a small metal cup. */
export function dropLamp(m: Mason, at: Point, size: number, metal: string, hanging = false): void {
  const s = hanging ? -1 : 1
  const sides = Math.round(8 + size * 6)
  const cup = turned(
    [
      [0, -0.02],
      [0.4, 0.08],
      [0.48, 0.26],
      [0.34, 0.28],
    ],
    sides,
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
    sides,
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

interface BasinOptions {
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

/** A cut stone lying about, half sunk; all but the smallest can be stepped or climbed on. */
export function looseStone(m: Mason, rng: Rng, x: number, z: number, size: number, color: string): void {
  const jitter = (range: number): number => rng.range(-range, range)
  const yaw = rng.range(0, TAU)
  const tilt = size > 0.45 ? 0.09 : 0.3
  m.set(block(size * 1.4, size * 0.85, size, jitter), color, FINISH.plain, { at: [x, -size * 0.3, z], yaw, pitch: jitter(tilt), roll: jitter(tilt) })
  if (size > 0.45) m.crate(x, z, [size * 0.68, size * 0.48], size * 0.55, { yaw, walkable: true })
}
