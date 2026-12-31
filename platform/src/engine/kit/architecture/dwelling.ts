import * as THREE from 'three'
import { createRng, type Rng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { turned } from '@/engine/kit/shapes'
import { arcade, pane, surround, type Opening } from './arches'
import { collar, dropDoor, dropLamp, dropWindow, eyeWindow, finial } from './fittings'
import { blend, block, canopy, limb, loaf, polar, revolve, TAU, type Point } from './forms'
import { jar } from './jars'
import { FINISH, Mason } from './Mason'

/** What covers the main room of a dwelling. */
export type DwellingRoof = 'terrace' | 'dome' | 'vault'

/** Size, roof and comforts of a dwelling. */
export interface DwellingOptions {
  /** Size of the main room. */
  width?: number
  depth?: number
  height?: number
  /** Rooms grown together: 1 to 3. */
  volumes?: 1 | 2 | 3
  roof?: DwellingRoof
  body?: string
  trim?: string
  /** Colour of the cloth in front of the door; null for none. */
  awning?: string | null
  windCatcher?: boolean
  seed?: number
}

/** A dwelling with the place in front of its door. */
export interface Dwelling extends Prop {
  /** In front of the door. */
  door: THREE.Vector3
}

/**
 * A rounded earth house: battered walls, soft corners, deep windows. Terraces can be
 * reached over an outside stair; vaulted houses turn their arch to the street.
 */
export function dwelling(options: DwellingOptions = {}): Dwelling {
  const { width = 7, depth = 6, height = 3.6, volumes = 2, roof = 'terrace', body = PAINT.cream, trim = PAINT.turquoise, awning = PAINT.coral, windCatcher = false, seed = 1 } = options
  const rng = createRng(seed)
  const m = new Mason()
  const look: Look = { body, trim, earth: blend(body, PAINT.terracotta, 0.5), pale: blend(body, PAINT.bone, 0.65), rng }
  const side = rng.chance(0.5) ? 1 : -1
  const street = roof === 'vault' ? vault(m, look, width, depth, height, [0, 0, 0], true) : room(m, look, { width, depth, height, at: [0, 0, 0], roof, stair: roof === 'terrace' ? (volumes > 1 ? -side : side) : 0, door: true })

  if (volumes >= 2) {
    const w = width * rng.range(0.52, 0.64)
    const d = depth * rng.range(0.6, 0.78)
    const h = height * rng.range(0.66, 0.78)
    const x = side * (width / 2 + w / 2 - 0.9)
    const z = rng.range(-0.1, 0.12) * depth
    if (roof === 'vault') vault(m, look, w, d * 1.05, h, [x + side * 0.55, 0, z - depth * 0.08], false)
    else room(m, look, { width: w, depth: d, height: h, at: [x, 0, z], roof: roof === 'dome' ? 'terrace' : 'dome', stair: 0, door: false })
  }
  if (volumes >= 3) {
    if (roof === 'vault') room(m, look, { width: width * 0.5, depth: depth * 0.5, height: height * 1.5, at: [-side * width * 0.42, 0, -depth * 0.5], roof: 'dome', stair: 0, door: false })
    else {
      const w = width * 0.46
      const lift = roof === 'terrace' ? height : 0
      const at: Point = roof === 'terrace' ? [side * width * 0.17, lift, -depth * 0.2] : [-side * (width / 2 + w * 0.32), 0, -depth * 0.16]
      room(m, look, { width: w, depth: depth * 0.48, height: roof === 'terrace' ? 2.7 : height * 1.35, at, roof: 'dome', stair: 0, door: false })
    }
  }
  if (windCatcher) {
    const y = roof === 'terrace' ? height : height * 0.75
    windScoop(m, look, [side * width * (roof === 'terrace' ? -0.24 : 0.34), y - 0.3, -depth * 0.3], 2.9 + height * 0.25, rng.range(-0.5, 0.5))
  }
  if (awning) shade(m, look, awning, street, height, side)
  const spot: Point = [-side * (width * 0.5 - 1.2), 0, street.front + 0.72]
  jar(m, spot, 1.4, { shape: 1, color: look.earth, glaze: look.trim })
  m.post(spot[0], spot[2], 0.5, 1.4)
  return { object: m.raise('dwelling'), solids: m.solids, door: new THREE.Vector3(0, 0, street.front + 1.5) }
}

/** Where the front of a room stands: at the ground, and its wall at any height. */
interface Street {
  front: number
  wallAt(height: number): number
}

interface Look {
  body: string
  trim: string
  /** Fired earth of plinths and floors. */
  earth: string
  pale: string
  rng: Rng
}

interface Room {
  width: number
  depth: number
  height: number
  at: Point
  roof: 'terrace' | 'dome'
  /** Side of the outside stair, 0 for none. */
  stair: number
  door: boolean
}

/** One soft-cornered room. */
function room(m: Mason, look: Look, { width, depth, height, at, roof, stair, door }: Room): Street {
  const { body, trim, earth, pale, rng } = look
  const [x, y, z] = at
  const hx = width / 2
  const hz = depth / 2
  const corner = Math.min(hx, hz) * 0.42
  // The plinth of the main room lies on top where two meet.
  const foot = y > 0 ? 0 : door ? 0.62 : 0.56
  if (foot) m.set(loaf(hx + 0.14, hz + 0.14, corner + 0.14, [[-0.1, -2], [0, 0], [0.04, foot - 0.08], [0.12, foot]]), earth, FINISH.bricks, { at })
  const parapet = roof === 'terrace' ? 0.62 : 0.12
  m.set(
    loaf(
      hx,
      hz,
      corner,
      [
        [0, foot ? foot - 0.2 : -0.1],
        [0.1, height * 0.55],
        [0.2, height],
        [0.23, height + parapet - 0.1],
        [0.32, height + parapet],
        [0.48, height + parapet],
        [0.55, height + parapet - 0.1],
        [0.56, height - 0.02],
      ],
      { angle: 0.75 },
    ),
    body,
    FINISH.earth,
    { at },
  )
  m.set(loaf(hx - 0.5, hz - 0.5, corner - 0.4, [[0, height - 0.2], [0, height + 0.01]]), earth, FINISH.bricks, { at })
  m.mass(x, z, hx - 0.08, hz - 0.08, corner, y + height, { walkable: roof === 'terrace', bottom: y - (y > 0 ? 0.1 : 3) })
  const front = z + hz
  /** How far the wall leans back at a height. */
  const batter = (h: number): number => 0.1 * Math.min(1, h / (height * 0.55)) + 0.1 * Math.max(0, (h - height * 0.55) / (height * 0.45))

  if (roof === 'terrace') {
    const rim = y + height + parapet
    const t = 0.13
    m.crate(x, front - 0.4, [hx - corner * 0.5, t], rim, { walkable: true, bottom: y + height - 0.5 })
    m.crate(x, z - hz + 0.4, [hx - corner * 0.5, t], rim, { walkable: true, bottom: y + height - 0.5 })
    for (const s of [1, -1]) {
      m.crate(x + s * (hx - 0.4), z, [t, hz - corner * 0.5], rim, { walkable: true, bottom: y + height - 0.5 })
    }
    if (stair) outsideStair(m, look, { wall: x + stair * hx, side: stair, back: z - hz + corner - 0.3, depth, height })
    dewDish(m, look, [x - (stair || 1) * hx * 0.38, y + height, z - hz * 0.3])
    for (const s of [-1, 1]) spout(m, pale, [x + s * hx * 0.5, y + height + 0.06, front - 0.32], 0)
  } else {
    const r = Math.min(hx, hz) * 0.9
    m.set(collar(r, 0.16, 0.36), pale, FINISH.plain, { at: [x, y + height + 0.16, z] })
    const h = r * 1.02
    const rows = Array.from({ length: 10 }, (_, i) => {
      const t = i / 9
      return [r * Math.pow(Math.max(0, 1 - Math.pow(t, 2)), 0.55), h * t] as const
    })
    m.set(revolve(rows, { sides: 28, gores: 7, bands: [6], angle: 1 }), trim, FINISH.plain, { at: [x, y + height + 0.2, z] })
    finial(m, [x, y + height + 0.18 + h, z], 0.5, PAINT.gold, 1)
    m.post(x, z, r * 0.93, y + height + h * 0.6, { bottom: y + height - 0.1 })
    m.post(x, z, r * 0.62, y + height + h, { bottom: y + height + h * 0.6 })
  }

  if (door) {
    dropDoor(m, [x, y, front - batter(1) - 0.1], 0, { trim: pale, leaf: trim, depth: 0.42, width: 1.2, height: 2.45 })
    const w = width * 0.32
    dropWindow(m, [x + w, y + height * 0.36, front - batter(1.6) - 0.03], 0, { trim: pale, lit: rng.chance(0.4), width: 0.62, height: 1.2 })
    eyeWindow(m, [x - w, y + height * 0.62, front - batter(2.2) - 0.03], 0, { radius: 0.34, trim, lit: rng.chance(0.4) })
  } else {
    dropWindow(m, [x, y + height * 0.34, front - batter(1.4) - 0.03], 0, { trim: pale, lit: rng.chance(0.5), width: 0.62, height: 1.15 })
  }
  for (const s of [1, -1]) {
    if (s === stair) continue
    eyeWindow(m, [x + s * (hx - batter(2) - 0.03), y + height * 0.6, z + rng.range(-0.2, 0.2) * depth], (s * Math.PI) / 2, { radius: 0.32, trim: pale, lit: rng.chance(0.3) })
  }
  dropWindow(m, [x + width * 0.14, y + height * 0.38, z - hz + batter(1.5) + 0.03], Math.PI, { trim: pale, lit: rng.chance(0.3), width: 0.6, height: 1.1 })
  return { front, wallAt: (h) => front - batter(h) }
}

interface StairSpot {
  /** Foot of the side wall. */
  wall: number
  side: number
  /** Where the straight part of the wall begins at the back. */
  back: number
  /** Depth of the house. */
  depth: number
  height: number
}

/** A stair along the side wall on three arches, each smaller than the last; at its head people step over the parapet. */
function outsideStair(m: Mason, { earth, pale, trim }: Look, { wall, side, back, depth, height }: StairSpot): void {
  const top = height + 0.36
  const count = Math.round(top / 0.22)
  const rise = top / count
  const run = Math.min(0.34, Math.max(0.27, (depth - 0.6) / count))
  const wide = 1.2
  const cx = wall + side * (wide / 2 - 0.24)
  const landing = 0.95
  const long = landing + run * count
  /** Height of the steps at a distance from the back. */
  const line = (d: number): number => top - Math.max(0, ((d - landing) / run) * rise)
  const middle = back + long / 2
  const openings: Opening[] = [[0.98, 1.24, 1.45, 0.72], [2.42, 0.94, 0.86, 0.52], [3.5, 0.64, 0.42, 0.34]].map(([d = 0, width = 0, spring = 0, crown = 0]) => ({ at: d - long / 2, width, spring, rise: crown }))
  m.set(arcade({ length: long - 0.1, height: (u) => Math.max(0.02, line(u + long / 2) - 0.12), thickness: wide, openings, course: (along, off) => [cx - off, middle + along], step: 0.8, detail: 8 }), pale, FINISH.earth)
  // The landing is the last step.
  for (let k = 0; k < count; k++) {
    const deep = k === count - 1 ? run + landing : run
    const z = back + landing + (count - k) * run - deep / 2
    m.set(block(wide + 0.1, rise + 0.08, deep), pale, FINISH.plain, { at: [cx, k * rise - 0.08, z] })
    m.crate(cx, z, [wide / 2 + 0.05, deep / 2 + 0.03], (k + 1) * rise, { walkable: true })
  }
  // Inside, a block takes the last step down to the roof.
  const inner = wall - side * 0.85
  m.set(block(0.7, 0.34, landing), pale, FINISH.plain, { at: [inner, height, back + landing / 2] })
  m.crate(inner, back + landing / 2, [0.35, landing / 2], height + 0.34, { walkable: true, bottom: height - 0.5 })
  // A jar to each arch.
  jar(m, [cx + side * 0.1, 0, back + 0.96], 1.32, { shape: 1, color: earth, glaze: trim })
  jar(m, [cx + side * 0.16, 0, back + 2.42], 0.9, { shape: 1, color: pale, glaze: earth })
  jar(m, [cx + side * 0.24, 0, back + 3.5], 0.6, { shape: 0, color: earth, glaze: trim })
}

/** A vaulted room whose drop-shaped arch faces the street. */
function vault(m: Mason, look: Look, width: number, depth: number, height: number, at: Point, door: boolean): Street {
  const { trim, body, earth, pale, rng } = look
  const [x, y, z] = at
  const shell = 0.42
  const crown = height * 1.42
  const o: Opening = { at: 0, width: width - shell * 2, spring: crown * 0.34, rise: crown * 0.66 - shell }
  const back = z - depth / 2
  m.set(surround({ ...o, sill: undefined }, { border: shell, depth: depth - 0.6, off: 0, detail: 18, free: true }), body, FINISH.earth, { at: [x, y, back] })
  m.set(surround(o, { border: shell + 0.2, depth: 0.62, off: 0, detail: 18, free: true }), pale, FINISH.plain, { at: [x, y, back + depth - 0.6] })
  const recess = 0.95
  const face = back + depth - recess
  m.set(pane(o, { detail: 18 }), body, FINISH.earth, { at: [x, y, face] })
  m.set(pane({ ...o, width: o.width + 0.2 }, { detail: 18 }), body, FINISH.earth, { at: [x, y, back + 0.05], yaw: Math.PI })
  m.set(block(width + 0.36, 2.35, depth + 0.2), earth, FINISH.bricks, { at: [x, y - 2, z] })
  m.crate(x, z, [width / 2 + 0.18, depth / 2 + 0.1], y + 0.35, { walkable: true })
  m.crate(x, z - recess / 2, [width / 2, (depth - recess) / 2], y + crown * 0.8)
  for (const s of [1, -1]) m.crate(x + s * (width / 2 - 0.25), z + depth / 2 - recess / 2, [0.33, recess / 2], y + height)
  if (door) {
    dropDoor(m, [x, y + 0.35, face], 0, { trim: pale, leaf: trim, depth: 0.22, width: 1.2, height: 2.3 })
    eyeWindow(m, [x, y + crown * 0.76, face], 0, { radius: Math.min(0.5, width * 0.07), trim, lit: true })
    for (const s of [1, -1]) dropWindow(m, [x + s * width * 0.28, y + 1.1, face], 0, { trim, lit: rng.chance(0.4), width: 0.5, height: 1.1, depth: 0.2 })
  } else {
    dropWindow(m, [x, y + 1, face], 0, { trim, lit: rng.chance(0.5), width: 0.8, height: 1.5, depth: 0.2 })
  }
  eyeWindow(m, [x, y + crown * 0.5, back + 0.05], Math.PI, { radius: 0.4, trim: pale, lit: rng.chance(0.4) })
  // A keel of patinated metal along the ridge.
  m.set(limb([[0, crown + 0.02, -0.1], [0, crown + 0.02, depth * 0.5], [0, crown + 0.02, depth - 0.1], [0, crown + 0.55, depth + 0.45]], [0.2, 0.2, 0.2, 0.06], { sides: 10, steps: 14 }), trim, FINISH.plain, { at: [x, y, back] })
  return { front: z + depth / 2, wallAt: () => face }
}

/** A horn that catches the wind and leads it into the house. */
function windScoop(m: Mason, look: Look, at: Point, height: number, yaw: number): void {
  const [x, y, z] = at
  const r = 0.46
  const p = (off: number, h: number): Point => [x + Math.sin(yaw) * off, y + h, z + Math.cos(yaw) * off]
  const side: Point = [Math.cos(yaw), 0, -Math.sin(yaw)]
  m.set(limb([p(0, 0), p(0, height * 0.4), p(0.02, height * 0.72), p(0.3, height * 0.93), p(0.95, height)], [r * 1.15, r * 0.9, r * 0.92, r * 1.25, r * 1.75], { sides: 18, steps: 18, side, joints: 3, open: true }), look.body, FINISH.earth)
  const mouth = p(0.99, height + 0.01)
  m.set(turned([[r * 1.5, -0.12], [r * 1.98, -0.04], [r * 1.98, 0.12], [r * 1.6, 0.12], [r * 1.5, -0.12]], 20), look.trim, FINISH.plain, { at: mouth, yaw, pitch: Math.PI / 2 - 0.12 })
  m.set(new THREE.CircleGeometry(r * 1.62, 20).rotateX(-Math.PI / 2), PAINT.night, FINISH.plain, { at: p(0.92, height - 0.01), yaw, pitch: Math.PI / 2 - 0.12 })
}

/** A cloth over the door on two poles. */
function shade(m: Mason, look: Look, color: string, { front, wallAt }: Street, height: number, side: number): void {
  const reach = 2.5
  const w = 1.75
  const high = Math.min(height - 0.1, 3.3)
  const low = Math.min(2.7, high - 0.35)
  const lean = side * 0.25
  const a: Point = [-w, high, wallAt(high) - 0.05]
  const b: Point = [w, high, wallAt(high) - 0.05]
  const c: Point = [w * 1.12 + lean, low, front + reach]
  const d: Point = [-w * 1.12 + lean, low + 0.15, front + reach]
  m.set(canopy([a, b, c, d], { sag: 0.24, stripes: 6, tints: [color, blend(color, PAINT.bone, 0.75)], hem: 0.3 }), '#ffffff', FINISH.cloth)
  for (const [px, py, pz] of [c, d]) {
    m.set(limb([[px + 0.06, -0.6, pz + 0.12], [px, py * 0.5, pz + 0.03], [px, py + 0.22, pz]], [0.085, 0.075, 0.06], { sides: 8, steps: 6 }), PAINT.wood)
    m.post(px, pz, 0.12, py)
  }
  dropLamp(m, [w * 0.5 + lean * 0.5, high - 0.42, front + reach * 0.45], 0.26, look.trim, true)
}

/** A shallow dish that gathers dew at night. */
function dewDish(m: Mason, look: Look, at: Point): void {
  const [x, y, z] = at
  m.set(turned([[0.12, 0.82], [0.62, 0.98], [0.98, 1.26], [1.02, 1.24], [1.0, 1.3], [0.6, 1.06], [0, 0.98]], 24, 0.5), look.trim, FINISH.plain, { at })
  for (let i = 0; i < 3; i++) {
    const [px, , pz] = polar(0.62, (i / 3) * TAU)
    m.set(limb([[x + px, y - 0.05, z + pz], [x + px * 0.5, y + 0.5, z + pz * 0.5], [x + px * 0.3, y + 0.92, z + pz * 0.3]], [0.05, 0.04, 0.06], { sides: 6, steps: 4 }), PAINT.bark)
  }
  m.post(x, z, 0.75, y + 1.28, { bottom: y })
}

/** A stub that throws rain off the roof. */
function spout(m: Mason, color: string, at: Point, yaw: number): void {
  m.set(limb([[0, 0, -0.1], [0, -0.02, 0.35], [0, -0.1, 0.8]], [0.13, 0.12, 0.1], { sides: 8, steps: 6 }), color, FINISH.plain, { at, yaw })
}
