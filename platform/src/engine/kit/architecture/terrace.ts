import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { blend, limb, loaf, lump, revolve, TAU, type Point } from './forms'
import { FINISH, Mason, underside } from './Mason'
import { RUN, STEP } from './stairs'

/** Shape, colours and steps of a platform. */
export interface TerraceOptions {
  /** Round platform of this radius... */
  radius?: number
  /** ...or a rectangular one with these half extents. */
  half?: readonly [number, number]
  height?: number
  /** Colour of the edge and of the tortoises. */
  rim?: string
  body?: string
  /** Flights of steps: 1 in front, 2 also behind, 4 on all sides. */
  steps?: number | boolean
}

/** Thickness of the slab. */
const SLAB = 0.22

/**
 * A raised floor for people, machines or houses: a slab that patient tortoises carry on their
 * backs, one on top of the other where it lies high. Walkable all over; round steps lead up like ripples.
 */
export function terrace(options: TerraceOptions = {}): Prop {
  const { half, height = 0.72, rim = PAINT.jade, body = PAINT.cream, steps = 1 } = options
  const radius = options.radius ?? (half ? undefined : 6)
  const m = new Mason()
  const flights = Math.min(4, typeof steps === 'boolean' ? (steps ? 1 : 0) : steps)
  const earth = blend(body, PAINT.terracotta, 0.4)
  const [hx, hz] = half ?? [radius ?? 0, radius ?? 0]
  const corner = Math.min(1.4, hx * 0.4, hz * 0.4)
  const slab = Math.min(SLAB, height * 0.5)
  const low = height - slab
  // Deep shade under a low slab, where nobody would try to go; close to the edge under a high one.
  const recess = low > 1 ? 0.25 : Math.min(0.8, Math.min(hx, hz) * 0.25)
  if (radius !== undefined) {
    const sides = Math.max(24, Math.round(radius * 7))
    m.set(revolve([[radius - recess, -2.5], [radius - recess, low + 0.01]], { sides }), earth, FINISH.fine)
    m.set(revolve([[radius - recess - 0.1, low], [radius, low], [radius + 0.1, low + 0.06], [radius + 0.1, height - 0.04], [radius + 0.05, height], [radius - 0.4, height]], { sides }), rim, FINISH.fine)
    m.set(revolve([[radius - 0.4, height], [0, height]], { sides }), body, FINISH.floor, { flat: true })
    m.post(0, 0, radius + 0.06, height, { walkable: true })
  } else {
    m.set(loaf(hx, hz, corner, [[recess, -2.5], [recess, low + 0.01]], { open: true }), earth, FINISH.fine)
    m.set(loaf(hx + 0.1, hz + 0.1, corner + 0.1, [[recess + 0.2, low], [0.1, low], [0, low + 0.06], [0, height - 0.04], [0.05, height], [0.5, height]], { open: true }), rim, FINISH.fine)
    m.set(loaf(hx - 0.4, hz - 0.4, corner - 0.4, [[0, height - 0.01], [0, height]]), body, FINISH.floor, { flat: true })
    m.mass(0, 0, hx + 0.06, hz + 0.06, corner + 0.06, height, { walkable: true })
  }

  const width = Math.min(4.2, Math.max(1.8, Math.min(hx, hz) * 0.7))
  for (let k = 0; k < flights; k++) {
    const yaw = [0, Math.PI, Math.PI / 2, -Math.PI / 2][k] as number
    const r = k < 2 ? hz : hx
    ripples(m, { width, height, body, at: [Math.sin(yaw) * r, 0, Math.cos(yaw) * r], yaw, bulge: radius === undefined ? 0 : radius - Math.sqrt(Math.max(0, radius * radius - (width * width) / 4)) })
  }

  // Tortoises stand at the corners, between the flights of steps.
  const herd = radius === undefined ? 4 : 4 * Math.max(1, Math.round(radius / 9))
  const storeys = Math.min(4, Math.max(1, Math.round(low / 0.7)))
  const high = low / storeys
  const space = (radius === undefined ? Math.min(hx, hz) * 2 : (radius * TAU) / herd) - width - 0.6
  const wide = Math.min(1.15, 0.55 + high * 0.5, space / 2.3)
  if (wide < 0.4) return { object: m.raise('terrace'), solids: m.solids }
  const shell = blend(rim, PAINT.bone, 0.3)
  const skin = blend(body, PAINT.bone, 0.5)
  for (let i = 0; i < herd; i++) {
    const a = ((i + 0.5) / herd) * TAU
    const [sx, sz] = [Math.sign(Math.sin(a)), Math.sign(Math.cos(a))]
    const reach = (radius ?? corner) - wide * 0.72
    const at: Point = radius === undefined ? [sx * (hx - corner) + Math.sin(a) * reach, 0, sz * (hz - corner) + Math.cos(a) * reach] : [Math.sin(a) * reach, 0, Math.cos(a) * reach]
    for (let k = 0; k < storeys; k++) tortoise(m, [at[0], k * high, at[2]], a, { wide, high, shell: k % 2 ? blend(shell, PAINT.bone, 0.4) : shell, skin, pose: i + k * 3 })
  }
  return { object: m.raise('terrace'), solids: m.solids }
}

interface RippleSpot {
  width: number
  /** Height of the platform; the platform itself is the last step. */
  height: number
  body: string
  /** Middle of the edge at ground level. */
  at: Point
  /** Direction in which the foot comes out. */
  yaw: number
  /** How far the edge falls back at the ends of the steps. */
  bulge: number
}

/** Steps that spread from the edge like rings in water. */
function ripples(m: Mason, { width, height, body, at, yaw, bulge }: RippleSpot): void {
  const count = Math.max(1, Math.round(height / STEP))
  const rise = height / count
  const own = new Mason()
  for (let k = 1; k < count; k++) {
    const y = k * rise
    const out = (count - k) * RUN + 0.1
    const back = 0.9 + bulge + k * 0.06
    const halfX = width / 2 + (count - 1 - k) * 0.17
    const halfZ = (out + back) / 2
    const corner = Math.min(1.2, halfX * 0.7, halfZ)
    own.set(loaf(halfX, halfZ, corner, [[0, -1], [0, y - 0.05], [0.04, y]], { perCorner: 5 }), k % 2 ? body : blend(body, PAINT.bone, 0.6), FINISH.fine, { at: [0, 0, (out - back) / 2] })
    own.mass(0, (out - back) / 2, halfX, halfZ, corner, y, { walkable: true, bottom: -2 })
  }
  m.annex(own, at, yaw)
}

interface TortoiseLook {
  /** Half width of the shell. */
  wide: number
  /** Height of its back. */
  high: number
  shell: string
  skin: string
  /** Picks what the head does. */
  pose: number
}

/** How far a head stretches out, how high it is lifted and where it turns. */
const POSES: ReadonlyArray<readonly [number, number, number]> = [[0.75, 1.25, 0.35], [0.95, 0.5, -0.3], [0.7, 1.5, 0], [0.85, 0.95, 0.6], [0.8, 0.3, 0.15]]

/** The front half of a stone tortoise; the rest is under what it carries. It looks along `yaw`. */
function tortoise(m: Mason, at: Point, yaw: number, { wide, high, shell, skin, pose }: TortoiseLook): void {
  const own = new Mason()
  const w = wide
  const plates = (geometry: ReturnType<typeof revolve>): ReturnType<typeof revolve> => geometry.scale(w, high, w * 1.1)
  const [reach, lift, turn] = POSES[pose % POSES.length] as readonly [number, number, number]
  own.set(plates(revolve([[1, 0.2], [1.1, 0.24], [1.08, 0.4], [0.96, 0.44], [0.86, 0.68], [0.6, 0.9], [0.3, 1.02]], { sides: 15, from: -1.75, to: 1.75, gores: 5, bands: [3], tints: [shell, blend(shell, PAINT.bone, 0.24)], angle: 0.5 })), '#ffffff', FINISH.fine)
  own.set(plates(revolve([[0.92, -0.4], [0.98, 0.26]], { sides: 12, from: -1.75, to: 1.75 })), blend(skin, PAINT.terracotta, 0.35), FINISH.fine)
  const foot = at[1] < 0.1 ? [0.86, -0.1, 1.12] as const : [0.7, -high * 0.5, 0.84] as const
  for (const x of [1, -1]) own.set(limb([[x * w * 0.55, high * 0.45, w * 0.62], [x * w * 0.8, high * 0.34, w * 0.98], [x * w * foot[0], foot[1], w * foot[2]]], [w * 0.2, w * 0.21, w * 0.23], { sides: 9, steps: 3 }), skin, FINISH.fine)

  // Neck and head; the lids are half closed.
  const base: Point = [0, high * 0.42, w * 0.9]
  const s = w * 0.92
  const head: Point = [Math.sin(turn) * s * reach, high * 0.42 + s * 0.62 * lift, w * 0.95 + s * reach]
  own.set(limb([base, [head[0] * 0.25, base[1] - s * 0.02, w * 1.0 + s * reach * 0.45], [head[0] * 0.75, (base[1] + head[1]) / 2 - s * 0.04, head[2] - s * 0.16], [head[0], head[1], head[2]]], [s * 0.22, s * 0.17, s * 0.15, s * 0.17], { sides: 10, steps: 6 }), skin, FINISH.fine)
  const face = new Mason()
  face.set(lump([s * 0.21, s * 0.17, s * 0.3], 1, { sides: 11, rows: 5, bumps: 0 }), skin, FINISH.fine, { at: [0, s * 0.05, s * 0.12] })
  face.set(lump([s * 0.17, s * 0.09, s * 0.25], 1, { sides: 9, rows: 3, bumps: 0 }), blend(skin, PAINT.terracotta, 0.2), FINISH.fine, { at: [0, -s * 0.07, s * 0.12] })
  for (const x of [1, -1]) {
    face.set(lump([s * 0.05, s * 0.06, s * 0.06], 1, { sides: 6, rows: 3, bumps: 0 }), PAINT.night, FINISH.fine, { at: [x * s * 0.17, s * 0.07, s * 0.2] })
    face.set(lump([s * 0.065, s * 0.05, s * 0.08], 1, { sides: 6, rows: 3, bumps: 0 }), shell, FINISH.fine, { at: [x * s * 0.165, s * 0.115, s * 0.2] })
  }
  own.annex(face, head, turn * 1.3)
  // The lowest shell is a step for whoever finds it.
  if (at[1] < 0.1) own.post(0, 0, w * 1.06, high * 0.5, { walkable: true })
  else own.post(0, 0, w * 1.06, high * 0.95, { bottom: underside(at[1]) - at[1] })
  own.post(head[0], head[2] + s * 0.1, s * 0.27, head[1] + s * 0.2, { bottom: underside(at[1] + head[1] - s * 0.2) - at[1] })
  own.post(head[0] * 0.4, w + s * reach * 0.4, s * 0.18, high * 0.42 + s * 0.2, { bottom: underside(at[1] + high * 0.42 - s * 0.2) - at[1] })
  m.annex(own, at, yaw)
}
