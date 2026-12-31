import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { arcade, type Opening } from './arches'
import { lampPost } from './fittings'
import { blend, flight, limb, loaf, reshape, revolve, Skin, type Point } from './forms'
import { FINISH, Mason, type Finish } from './Mason'

const STEP = 0.18
const RUN = 0.36

export interface StairsOptions {
  width?: number
  height?: number
  body?: string
  /** Colour of the scrolls that end the cheeks. */
  trim?: string
}

export interface Stairs extends Prop {
  /** How far the foot comes out from the top edge. */
  run: number
}

/**
 * A straight outdoor stair. The top step ends at z = 0, ready to be pushed against a
 * terrace; the foot comes out towards +z between two cheeks that curl up like ferns.
 */
export function stairs(options: StairsOptions = {}): Stairs {
  const { width = 3, height = 1.8, body = PAINT.cream, trim = PAINT.gold } = options
  const m = new Mason()
  const run = straightFlight(m, { width, height, body, trim, at: [0, 0, 0], yaw: 0 })
  return { object: m.raise('stairs'), solids: m.solids, run }
}

export interface FlightSpot {
  width: number
  height: number
  body: string
  trim: string
  /** Middle of the top edge at ground level. */
  at: Point
  /** Direction in which the foot comes out. */
  yaw: number
  cheeks?: boolean
  finish?: Finish
}

/** Adds a walkable flight with cheeks to a building; returns how far it comes out. */
export function straightFlight(m: Mason, { width, height, body, trim, at, yaw, cheeks = true, finish = FINISH.treads }: FlightSpot): number {
  const count = Math.max(1, Math.round(height / STEP))
  const rise = height / count
  const length = count * RUN
  const own = new Mason()
  own.set(flight({ width, steps: count, rise, run: RUN }), body, finish)
  for (let k = 0; k < count; k++) own.crate(0, (count - k - 0.5) * RUN, [width / 2, RUN / 2 + 0.03], (k + 1) * rise, { walkable: true, bottom: -2 })
  if (cheeks) {
    const slope = rise / RUN
    const r = 0.17
    for (const s of [1, -1]) {
      const x = s * (width / 2 + 0.1)
      const on = (z: number): number => Math.max(0, (length - z) * slope) + 0.16
      const path: Point[] = [[x, on(-0.12), -0.12], [x, on(length * 0.4), length * 0.4], [x, on(length * 0.85) + 0.02, length * 0.85]]
      const cz = length + 0.42
      const cy = 0.44
      for (let i = 0; i <= 9; i++) {
        const a = -Math.PI * 0.62 + (i / 9) * Math.PI * 2.35
        const rr = 0.4 * (1 - i / 11.5)
        path.push([x, cy + Math.sin(a) * rr, cz + Math.cos(a) * rr])
      }
      own.set(limb(path, [r, r, r, r * 0.95, r * 0.8, r * 0.62, r * 0.5], { sides: 10, steps: 56, side: [1, 0, 0], flat: 1.15 }), trim)
      own.set(arcade({ length: length + 0.12, height: (u) => on(u + length / 2), foot: -1, thickness: 0.2 }), body, FINISH.earth, { at: [x, 0, length / 2], yaw: -Math.PI / 2 })
      for (let z = 0; z < length; z += 0.72) own.crate(x, Math.min(length, z + 0.36), [0.18, 0.38], on(z + 0.36) + 0.14, { walkable: true, bottom: -2 })
      own.post(x, cz, 0.42, 0.86)
    }
  }
  m.annex(own, at, yaw)
  return length
}

export interface TerraceOptions {
  /** Round platform of this radius... */
  radius?: number
  /** ...or a rectangular one with these half extents. */
  half?: readonly [number, number]
  height?: number
  /** Colour of the edge. */
  rim?: string
  body?: string
  /** Flights of steps: 1 in front, 2 also behind, 4 on all sides. */
  steps?: number | boolean
}

/** A raised floor for people, machines or houses, open on top and walkable all over. */
export function terrace(options: TerraceOptions = {}): Prop {
  const { half, height = 0.72, rim = PAINT.gold, body = PAINT.cream, steps = 1 } = options
  const radius = options.radius ?? (half ? undefined : 6)
  const m = new Mason()
  const flights = typeof steps === 'boolean' ? (steps ? 1 : 0) : steps
  const earth = blend(body, PAINT.terracotta, 0.45)
  const lip = Math.min(0.16, height * 0.4)
  if (radius !== undefined) {
    const sides = Math.max(24, Math.round(radius * 7))
    m.set(revolve([[radius + 0.1, -2.5], [radius + 0.06, 0], [radius - 0.08, height - lip]], { sides }), earth, FINISH.bricks)
    m.set(revolve([[radius - 0.1, height - lip], [radius + 0.12, height - lip + 0.02], [radius + 0.12, height], [radius - 0.32, height]], { sides }), rim)
    m.set(revolve([[radius - 0.32, height], [0, height]], { sides }), body, FINISH.paving, { flat: true })
    m.post(0, 0, radius, height, { walkable: true })
  } else if (half) {
    const [hx, hz] = half
    const corner = Math.min(1.1, hx * 0.4, hz * 0.4)
    m.set(loaf(hx + 0.1, hz + 0.1, corner, [[0, -2.5], [0.04, 0], [0.18, height - lip]], { open: true }), earth, FINISH.bricks)
    m.set(loaf(hx + 0.12, hz + 0.12, corner, [[0.22, height - lip], [0, height - lip + 0.02], [0, height], [0.44, height]], { open: true }), rim)
    m.set(loaf(hx - 0.32, hz - 0.32, corner - 0.4, [[0, height - 0.01], [0, height]]), body, FINISH.paving, { flat: true })
    m.mass(0, 0, hx, hz, corner, height, { walkable: true })
  }
  const reach = (yaw: number): number => (radius !== undefined ? radius : Math.abs(Math.cos(yaw)) > 0.5 ? (half?.[1] ?? 0) : (half?.[0] ?? 0))
  const room = radius !== undefined ? radius : Math.min(half?.[0] ?? 1, half?.[1] ?? 1)
  const width = Math.min(4.2, Math.max(1.8, room * 0.7))
  for (let k = 0; k < Math.min(4, flights); k++) {
    const yaw = [0, Math.PI, Math.PI / 2, -Math.PI / 2][k] as number
    const back = radius !== undefined ? radius - Math.sqrt(Math.max(0, radius * radius - (width * width) / 4)) : 0
    const r = reach(yaw) - back + 0.04
    straightFlight(m, { width, height: height - 0.005, body, trim: rim, at: [Math.sin(yaw) * r, 0, Math.cos(yaw) * r], yaw, finish: FINISH.plain })
  }
  return { object: m.raise('terrace'), solids: m.solids }
}

export interface BridgeOptions {
  /** Span along z between the ends of the deck. */
  length?: number
  width?: number
  /** Height of the deck in the middle. */
  rise?: number
  rail?: boolean
  body?: string
  trim?: string
}

export interface Bridge extends Prop {
  /** Height of the deck at a position along the bridge. */
  deckAt(z: number): number
}

/**
 * A bridge along z built like a spine: a paved deck on two ribs and a row of vertebrae.
 * People walk over it, and under it once it is high enough.
 */
export function bridge(options: BridgeOptions = {}): Bridge {
  const { length = 16, width = 3, rise = 2.4, rail = true, body = PAINT.cream, trim = PAINT.coral } = options
  const m = new Mason()
  const half = length / 2
  const deck = (z: number): number => 0.06 + (rise - 0.06) * Math.cos((Math.min(1, Math.abs(z) / half) * Math.PI) / 2)
  const earth = blend(body, PAINT.terracotta, 0.45)
  const steps = Math.max(10, Math.round(length / 0.9))
  const station = (k: number): number => half - (length * k) / steps

  // Deck: paving between two bright edges, and the shell underneath.
  const strip = (section: ReadonlyArray<readonly [number, number]>): THREE.BufferGeometry => {
    const skin = new Skin()
    const rows = section.map(([x, y]) => Array.from({ length: steps + 1 }, (_, k) => [x, deck(station(k)) + y, station(k)] as Point))
    skin.loft(rows)
    for (const [k, facing] of [[0, -1], [steps, 1]] as const) {
      const outline = rows.map((r) => r[k] as Point)
      skin.fan(facing === 1 ? outline : outline.slice().reverse())
    }
    return skin.build(0.45)
  }
  const w = width / 2
  m.set(strip([[-w, 0], [-w, -0.2], [w, -0.2], [w, 0]].map(([x, y]) => [-(x as number), y as number] as const).reverse()), earth, FINISH.paving)
  for (const s of [1, -1]) {
    const inner = s * (w - 0.08)
    const outer = s * (w + 0.26)
    const section: Array<readonly [number, number]> = [[inner, -0.42], [outer, -0.34], [outer, 0.13], [inner, 0.13]]
    m.set(strip(s === 1 ? section : section.slice().reverse()), trim)
  }

  // Two ribs carry the deck, vertebrae tie them together.
  const under = (z: number): number => {
    const t = Math.abs(z) / half
    return deck(z) - 0.55 - Math.min(1.3, rise * 0.35) * Math.pow(t, 3)
  }
  const thick = Math.min(0.42, 0.2 + length * 0.011)
  for (const s of [1, -1]) {
    const path = Array.from({ length: 13 }, (_, k) => {
      const z = half * 0.99 - (length * 0.99 * k) / 12
      return [s * w * 0.66, under(z), z] as Point
    })
    m.set(limb(path, [thick * 1.5, thick, thick * 0.8, thick, thick * 1.5], { sides: 10, steps: 30, side: [1, 0, 0], flat: 0.9 }), body, FINISH.earth)
  }
  const bones = Math.max(2, Math.round(length / 2.4))
  for (let k = 0; k < bones; k++) {
    const z = half - (length * (k + 0.5)) / bones
    const y = under(z)
    if (y < 0.1) continue
    m.set(limb([[-w - 0.2, y + 0.3, z], [-w * 0.5, y - 0.12, z], [0, y - 0.3, z], [w * 0.5, y - 0.12, z], [w + 0.2, y + 0.3, z]], [0.1, 0.17, 0.24, 0.17, 0.1], { sides: 8, steps: 12, side: [0, 0, 1], flat: 1.2 }), body)
  }

  // Parapets with drop-shaped holes that let the rain out.
  if (rail) {
    const bays = Math.max(3, Math.round(length / 1.7))
    const each = length / bays
    const openings: Opening[] = Array.from({ length: bays }, (_, i) => ({ at: -half + each * (i + 0.5), width: each * 0.42, sill: 0.2, spring: 0.38, rise: 0.3 }))
    for (const s of [1, -1]) {
      const ridge = (z: number): number => deck(z) + 0.05
      const wall = arcade({ length, height: 0.92, foot: 0.02, thickness: 0.2, openings, detail: 6, step: 0.9 })
      m.set(reshape(wall, (x, y, z) => [s * (w + 0.09) + z, y + ridge(x), -x], 0.55), body, FINISH.earth)
      const path = Array.from({ length: 11 }, (_, k) => {
        const z = half - (length * k) / 10
        return [s * (w + 0.09), ridge(z) + 0.95, z] as Point
      })
      m.set(limb(path, [0.13, 0.13], { sides: 8, steps: 26, side: [1, 0, 0], flat: 1.25 }), trim)
    }
  }
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
    const x = sx * (w + 0.1)
    const z = sz * (half + 0.1)
    m.set(revolve([[0.52, -1.5], [0.46, 0], [0.34, 0.5], [0.33, 1.0], [0.46, 1.18], [0.46, 1.3], [0.2, 1.36]], { sides: 16 }), body, FINISH.earth, { at: [x, 0, z] })
    m.post(x, z, 0.46, 1.3)
    if (sx === sz || length > 12) lampPost(m, [x, 1.3, z], 1.15, trim)
  }

  const slabs = Math.max(6, Math.round(length / 0.55))
  for (let k = 0; k < slabs; k++) {
    const z = half - (length * (k + 0.5)) / slabs
    const top = deck(z)
    const reach = length / slabs / 2 + 0.03
    m.crate(0, z, [w + 0.1, reach], top, { walkable: true, bottom: top < 1.2 ? -2 : top - 0.75 })
    if (rail && k % 2 === 0) for (const s of [1, -1]) m.crate(s * (w + 0.12), z - reach, [0.16, reach * 2], top + 0.95, { bottom: top < 1.2 ? -2 : top - 0.6 })
  }
  return { object: m.raise('bridge'), solids: m.solids, deckAt: deck }
}
