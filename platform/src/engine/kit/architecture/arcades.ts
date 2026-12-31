import * as THREE from 'three'
import { createRng, type Rng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { arcade, lined, round, surround, type Opening } from './arches'
import { collar, looseStone } from './fittings'
import { blend, block, limb, loaf, polar, reshape, revolve, ring, Skin, TAU, type Point } from './forms'
import { FINISH, finishMaterial, Mason } from './Mason'

/** Size, colours and state of an aqueduct. */
export interface AqueductOptions {
  bays?: number
  bay?: number
  /** Height of the water above the ground. */
  height?: number
  body?: string
  trim?: string
  /** Whether water runs at the start. */
  water?: boolean
  /** Bay that has fallen, counted from -x; null when it is whole. */
  brokenBay?: number | null
  seed?: number
}

/** An aqueduct whose water and fallen bay take part in the story. */
export interface Aqueduct extends Prop {
  /** Lets the water in from -x or shuts it off. */
  setWater(on: boolean): void
  /** Lays a new flume across the fallen bay. */
  setRepaired(on: boolean): void
  /** Foot of the fallen bay, where the water comes down; the middle when nothing is broken. */
  breach: THREE.Vector3
}

/**
 * A channel carried by wishbones of stone. Water runs from -x to +x and shows through the
 * slots in its sides; where a bay has fallen it pours down into the sand.
 */
export function aqueduct(options: AqueductOptions = {}): Aqueduct {
  const { bays = 5, bay = 12, height = 17, body = PAINT.cream, trim = PAINT.terracotta, water = true, brokenBay = null, seed = 1 } = options
  const rng = createRng(seed)
  const length = bays * bay
  const m = new Mason()
  const pale = blend(body, PAINT.bone, 0.55)
  const foot = blend(body, PAINT.terracotta, 0.45)
  const half = 1.7
  const wall = 0.42
  const floor = height - 0.75
  const broken = brokenBay !== null && brokenBay >= 0 && brokenBay < bays ? brokenBay : null
  const from = broken === null ? 0 : -length / 2 + bay * broken + bay * 0.2
  const to = broken === null ? 0 : -length / 2 + bay * (broken + 1) - bay * 0.24
  const stretches: Array<readonly [number, number]> = broken === null ? [[-length / 2, length / 2]] : [[-length / 2, from], [to, length / 2]]

  for (const [a, b] of stretches) channel(m, a, b, { half, wall, floor, height, bay, body, pale, trim, tornLeft: a === to && broken !== null, tornRight: b === from && broken !== null, rng, origin: -length / 2 })

  // Wishbones: every pier divides into two arms that meet its neighbours half way.
  const under = floor - 1.05
  for (let i = 0; i <= bays; i++) {
    const x = -length / 2 + bay * i
    m.set(loaf(1.85, 2.15, 0.9, [[-0.25, -3], [0, 0], [0.12, 1.5], [0.42, 1.8]]), foot, FINISH.blocks, { at: [x, 0, 0] })
    m.mass(x, 0, 1.8, 2.1, 0.9, 1.8)
    for (const s of [-1, 1]) {
      if ((i === 0 && s < 0) || (i === bays && s > 0)) continue
      const gone = broken !== null && ((i === broken && s > 0) || (i === broken + 1 && s < 0))
      const reach = gone ? 0.3 : 0.5
      const tip = under - 0.35
      const path: Point[] = [[x + s * 0.5, -1, 0], [x + s * 0.42, height * 0.26, 0], [x + s * 0.62, height * 0.5, 0], [x + s * bay * 0.2, height * 0.76, 0], [x + s * bay * reach, gone ? height * 0.87 : tip, 0]]
      m.set(limb(path, [1.2, 0.86, 0.72, 0.68, gone ? 0.5 : 0.62], { sides: 14, steps: 26, side: [0, 0, 1], flat: 1.55 }), body, FINISH.earth)
      m.set(limb([[x + s * bay * 0.16, height * 0.7, 0], [x + s * bay * 0.09, height * 0.84, 0], [x + s * bay * 0.05, under + 0.1, 0]], [0.36, 0.3, 0.42], { sides: 10, steps: 8, side: [0, 0, 1], flat: 2.2 }), pale)
      if (!gone && s > 0) m.set(collarBlock(1.15, 0.72, 1.35), trim, FINISH.plain, { at: [x + bay * 0.5, tip - 0.35, 0] })
    }
    m.set(loaf(1.32, 1.52, 0.7, [[0.2, 0], [-0.12, 0.12], [-0.12, 0.44], [0.02, 0.56]], { floor: true }), trim, FINISH.plain, { at: [x, height * 0.3, 0] })
    m.crate(x, 0, [1.25, 1.2], height * 0.6)
  }
  for (const [a, b] of stretches) m.crate((a + b) / 2, 0, [(b - a) / 2, half + wall], height + 0.5, { bottom: under })

  const splash = from + 2.1
  if (broken !== null) wreckage(m, { half, wall, body, pale, trim, at: [(from + to) / 2 + 1.6, 0, 3.4], rng })
  const object = m.raise('aqueduct')
  const sheet = (geometry: THREE.BufferGeometry, kind: 'water' | 'fall', color: string): THREE.Mesh => {
    const own = new Mason()
    own.set(geometry, color, FINISH[kind], { flat: true })
    return own.raise('water').children[0] as THREE.Mesh
  }
  const run = (a: number, b: number): THREE.BufferGeometry => loaf((b - a) / 2, half - 0.06, 0.01, [[0, floor - 0.2], [0, height - 0.12]]).translate((a + b) / 2, 0, 0)
  const upper = sheet(run(-length / 2 + 0.05, broken === null ? length / 2 - 0.05 : from - 0.25), 'water', PAINT.turquoise)
  const wet: THREE.Object3D[] = [upper]
  const below: THREE.Object3D[] = []
  const spill: THREE.Object3D[] = []
  const flume = new THREE.Group()
  if (broken !== null) {
    const lower = sheet(run(to + 0.2, length / 2 - 0.05), 'water', PAINT.turquoise)
    below.push(lower)
    spill.push(sheet(cascade(from - 0.35, height - 0.12, splash, half - 0.25), 'fall', PAINT.sky))
    spill.push(sheet(ring({ inner: 0, outer: 1, bottom: -0.6, top: 0.07, sides: 40 }).scale(4.4, 1, 3.5).translate(splash + 0.6, 0, 0), 'water', PAINT.turquoise))
    const patch = new Mason()
    const span = to - from + 2
    const shape = (x: number, y: number, z: number): Point => [x, y - 0.35 * Math.sin((Math.min(1, Math.max(-1, (2 * x) / span)) * Math.PI + Math.PI) / 2) + 0.35, z]
    patch.set(reshape(trough(-span / 2, span / 2, half + 0.12, 0.12, floor - 0.3, height + 0.05, 14), shape, 0.4), PAINT.coral, FINISH.planks)
    for (let k = 0; k <= 4; k++) patch.set(trough(-0.11, 0.11, half + 0.26, 0.24, floor - 0.38, height + 0.14, 14), PAINT.gold, FINISH.plain, { at: [-span / 2 + 0.5 + ((span - 1) * k) / 4, 0, 0] })
    patch.set(reshape(loaf(span / 2, half - 0.02, 0.01, [[0, floor + 0.05], [0, height - 0.1]]), shape), PAINT.turquoise, FINISH.water, { flat: true })
    for (const s of [1, -1]) patch.set(limb([[s * span * 0.2, floor - 0.45, 0], [s * span * 0.42, height * 0.72, 0]], [0.16, 0.2], { sides: 8, steps: 4 }), PAINT.wood)
    const laid = patch.raise('flume')
    laid.position.x = (from + to) / 2
    flume.add(laid)
    object.add(flume)
  }
  for (const w of [...wet, ...below, ...spill]) object.add(w)

  let running = water
  let repaired = false
  const refresh = (): void => {
    for (const w of wet) w.visible = running
    for (const w of below) w.visible = running && repaired
    for (const w of spill) w.visible = running && !repaired
    flume.visible = repaired
    flume.traverse((o) => {
      if ((o as THREE.Mesh).material === finishMaterial(FINISH.water)) o.visible = running
    })
  }
  refresh()
  return {
    object,
    solids: m.solids,
    breach: broken === null ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(splash + 0.6, 0, 0),
    setWater(on) {
      running = on
      refresh()
    },
    setRepaired(on) {
      repaired = on && broken !== null
      refresh()
    },
  }
}

interface ChannelOptions {
  half: number
  wall: number
  floor: number
  height: number
  bay: number
  body: string
  pale: string
  trim: string
  tornLeft: boolean
  tornRight: boolean
  rng: Rng
  origin: number
}

/** Half-pipe from a to b, open above. */
function trough(a: number, b: number, half: number, wall: number, floor: number, top: number, sides: number): THREE.BufferGeometry {
  const skin = new Skin()
  const line = (r: number, down: number): Point[][] =>
    Array.from({ length: sides + 1 }, (_, k) => {
      const f = (k / sides) * Math.PI
      const z = Math.cos(f) * r
      const y = floor + 0.02 + (k === 0 || k === sides ? top - floor : -Math.sin(f) * down)
      return [[a, y, z], [b, y, z]] as Point[]
    })
  const outer = line(half + wall, 0.95)
  const inner = line(half, 0)
  skin.loft(outer.slice().reverse())
  skin.loft(inner.map((r) => r.slice().reverse()).reverse())
  for (const [i, facing] of [[0, -1], [1, 1]] as const) {
    for (let k = 0; k < sides; k++) {
      const [p, q, r, s] = [outer[k]?.[i], outer[k + 1]?.[i], inner[k + 1]?.[i], inner[k]?.[i]] as [Point, Point, Point, Point]
      if (facing === 1) skin.quad(p, q, r, s)
      else skin.quad(s, r, q, p)
    }
  }
  for (const k of [0, sides]) {
    const [p, q] = outer[k] as [Point, Point]
    const [r, s] = inner[k] as [Point, Point]
    if (k === 0) skin.quad(p, q, s, r)
    else skin.quad(r, s, q, p)
  }
  return skin.build(0.5)
}

/** The channel between two points: belly, slotted sides, coping. */
function channel(m: Mason, a: number, b: number, options: ChannelOptions): void {
  const { half, wall, floor, height, bay, body, pale, trim, tornLeft, tornRight, rng, origin } = options
  const length = b - a
  const mid = (a + b) / 2
  const slots = 4
  const pitch = bay / slots
  const openings: Opening[] = []
  for (let u = origin + pitch / 2; u < b; u += pitch) {
    if (u - pitch * 0.34 < a + 0.35 || u + pitch * 0.34 > b - 0.35) continue
    openings.push({ at: u - mid, width: pitch * 0.62, sill: floor + 0.12, spring: floor + 0.22, rise: 0.36 })
  }
  for (const s of [1, -1]) {
    m.set(arcade({ length, height: height + 0.22, foot: floor - 0.1, thickness: wall, openings, detail: 8 }), body, FINISH.earth, { at: [mid, 0, s * (half + wall / 2)] })
    m.set(arcade({ length: length - (tornLeft ? 0.5 : 0) - (tornRight ? 0.9 : 0), height: height + 0.46, foot: height + 0.22, thickness: wall + 0.26 }), trim, FINISH.plain, { at: [mid + (tornLeft ? 0.25 : 0) - (tornRight ? 0.45 : 0), 0, s * (half + wall / 2)] })
  }
  const belly = new Skin()
  const sides = 10
  const rows = Array.from({ length: sides + 1 }, (_, k) => {
    const f = Math.PI - (k / sides) * Math.PI
    const z = -Math.cos(f) * (half + wall)
    const y = floor - 0.1 - Math.pow(Math.sin(f), 0.8) * 0.95
    return [[a, y, -z], [b, y, -z]] as Point[]
  })
  belly.loft(rows, { ends: true })
  belly.part = 5
  const bed = floor - 0.1
  belly.quad([a, bed, half + wall], [b, bed, half + wall], [b, bed, -half - wall], [a, bed, -half - wall])
  m.set(belly.build(0.8), pale)
  // Saddles hold the channel over every pier and arch.
  for (let u = origin; u <= b + 0.01; u += bay / 2) {
    if (u < a - 0.01) continue
    const saddle = new Skin()
    const wide = 0.42
    const side = half + wall + 0.2
    const outline = Array.from({ length: 11 }, (_, k): readonly [number, number] => {
      const f = (k / 10) * Math.PI
      return [Math.cos(f) * side, floor - 0.02 - Math.pow(Math.sin(f), 0.8) * 1.2]
    })
    // At the ends of the aqueduct it only covers the cut.
    const ends = [u - (u === origin ? 0.02 : wide), u + (Math.abs(u - b) < 0.01 && !tornRight ? 0.02 : wide)] as const
    const closed: Array<readonly [number, number]> = [[side - 0.3, height + 0.12], [side, height + 0.12], ...outline, [-side, height + 0.12], [0.3 - side, height + 0.12]]
    saddle.loft(closed.map(([z, y]) => [[ends[1], y, z], [ends[0], y, z]] as Point[]))
    for (const [i, x] of ends.entries()) {
      for (let k = 1; k + 2 < closed.length; k++) {
        const [p, q] = [closed[k], closed[k + 1]] as [readonly [number, number], readonly [number, number]]
        const inner = (v: readonly [number, number]): Point => [x, Math.max(v[1] + 0.22, v[1]), v[0] * 0.9]
        const [o1, o2, i2, i1] = [[x, p[1], p[0]], [x, q[1], q[0]], inner(q), inner(p)] as [Point, Point, Point, Point]
        if (i === 1) saddle.quad(o1, o2, i2, i1)
        else saddle.quad(i1, i2, o2, o1)
      }
    }
    m.set(saddle.build(0.5), trim)
  }
  // Loose stones where it tore.
  const jitter = (range: number): number => rng.range(-range, range)
  for (const [torn, x, dir] of [[tornLeft, a, -1], [tornRight, b, 1]] as const) {
    if (!torn) continue
    for (let k = 0; k < 7; k++) {
      const f = (k / 6) * Math.PI
      const size = rng.range(0.5, 0.9)
      m.set(block(size * 1.2, size * 0.7, size, jitter), k % 2 ? body : pale, FINISH.plain, { at: [x + dir * rng.range(-0.25, 0.3), floor - 0.3 - Math.sin(f) * 0.72, Math.cos(f) * (half + 0.12)], yaw: jitter(0.4), roll: jitter(0.4), pitch: jitter(0.5) })
    }
  }
}

/** Keystone where two arms meet. */
function collarBlock(x: number, y: number, z: number): THREE.BufferGeometry {
  return loaf(x, z, 0.5, [[0.35, -y], [0.02, -y * 0.55], [0, y * 0.6], [0.2, y]], { floor: true })
}

/** Water leaping from a broken end in a parabola. */
function cascade(x: number, y: number, landing: number, half: number): THREE.BufferGeometry {
  const skin = new Skin()
  const steps = 14
  const curve = Array.from({ length: steps + 1 }, (_, k): readonly [number, number] => {
    const t = k / steps
    return [x + (landing - x) * Math.pow(t, 0.62), y - (y + 0.1) * Math.pow(t, 1.5)]
  })
  const thick = (k: number): number => 0.3 + 0.35 * (k / steps)
  const wide = (k: number): number => half * (1 - 0.24 * Math.sin((k / steps) * Math.PI))
  const top = curve.map(([px, py], k) => [[px, py, wide(k)], [px, py, -wide(k)]] as Point[])
  const back = curve.map(([px, py], k) => [[px - thick(k) * 0.9, py - thick(k) * 0.4, -wide(k)], [px - thick(k) * 0.9, py - thick(k) * 0.4, wide(k)]] as Point[])
  skin.loft(top.slice().reverse())
  skin.loft(back.slice().reverse())
  skin.loft(top.map((r, k) => [(back[k] as Point[])[1] as Point, r[0] as Point]).reverse())
  skin.loft(top.map((r, k) => [r[1] as Point, (back[k] as Point[])[0] as Point]).reverse())
  return skin.build(0.6)
}

/** The fallen piece of channel, half sunk, with stones around it. */
function wreckage(m: Mason, options: { half: number; wall: number; body: string; pale: string; trim: string; at: Point; rng: Rng }): void {
  const { half, wall, body, pale, trim, at, rng } = options
  m.set(trough(-2.1, 2.3, half, wall, 0, 1, 12), body, FINISH.earth, { at: [at[0], 0.75, at[2]], yaw: 0.7, roll: 0.24, pitch: 0.5 })
  m.set(trough(-0.3, 0.3, half + 0.12, wall, -0.1, 0.7, 12), trim, FINISH.plain, { at: [at[0] - 0.4, 0.62, at[2] + 0.3], yaw: 0.7, roll: 0.24, pitch: 0.5 })
  m.crate(at[0], at[2], [2.15, 2], 1.7, { yaw: 0.7 })
  for (let k = 0; k < 9; k++) looseStone(m, rng, at[0] + rng.range(-5.5, 4), at[2] + rng.range(-1, 3.4) - (k % 3 === 0 ? 6.5 : 0), rng.range(0.5, 1.3), k % 2 ? body : pale)
}

/** Size and colours of a cistern hall. */
export interface CisternHallOptions {
  /** Outer radius at the ground, at least 10. */
  radius?: number
  height?: number
  body?: string
  trim?: string
}

/** A cistern hall that tells how much room there is for machinery. */
export interface CisternHall extends Prop {
  /** Radius of the empty floor. */
  inner: number
  /** Middle of the floor, under the oculus. */
  middle: THREE.Vector3
}

/**
 * An open rotunda for great machinery: eight ribs rise from the sand, lean together and
 * hold a ring of light. Between them eight wide arches stand open, one to the front.
 */
export function cisternHall(options: CisternHallOptions = {}): CisternHall {
  const { height = 15, body = PAINT.cream, trim = PAINT.turquoise } = options
  const radius = Math.max(10, options.radius ?? 12)
  const m = new Mason()
  const ribs = 8
  const inner = radius - 1
  const pale = blend(body, PAINT.bone, 0.6)
  const earth = blend(body, PAINT.terracotta, 0.5)
  const eye = Math.max(2.6, radius * 0.3)
  const spring = height * 0.34
  const drum = spring + (height - spring) * 0.26

  // Drum: a ring wall with eight wide arches.
  const line = radius - 0.2
  const course = round(line)
  const each = (TAU * line) / ribs
  const openings: Opening[] = Array.from({ length: ribs }, (_, i) => ({ at: -Math.PI * line + each * (i + 0.5), width: each * 0.74, spring: spring * 0.76, rise: spring * 0.66 }))
  const turn = { yaw: Math.PI / ribs }
  m.set(arcade({ length: TAU * line, height: drum, foot: -2, thickness: 1, closed: true, course, openings, detail: 14, step: 1.4 }), body, FINISH.earth, turn)
  for (const o of openings) m.set(surround(lined(o), { border: 0.4, depth: 1.36, off: -0.68, course, detail: 14, free: true }), trim, FINISH.plain, turn)

  // Shell of the vault, pale on the inside, open in the middle.
  const rise = height - drum
  const arcAt = (t: number, off: number): readonly [number, number] => {
    const a = t * 0.5 * Math.PI
    return [eye + (line + 0.3 + off - eye) * Math.pow(Math.cos(a), 0.92), drum - 0.1 + (rise + off * 0.4) * Math.pow(Math.sin(a), 0.94)]
  }
  const rows = 12
  const outside = Array.from({ length: rows + 1 }, (_, k) => arcAt(k / rows, 0))
  const inside = Array.from({ length: rows + 1 }, (_, k) => arcAt(1 - k / rows, -0.55))
  const segments = 48
  m.set(revolve(outside, { sides: segments, gores: 16, from: 0, to: TAU, angle: 0.8, tints: [trim, blend(trim, PAINT.bone, 0.22)] }), '#ffffff')
  m.set(revolve(inside, { sides: segments, gores: 16, angle: 0.8, tints: [pale, blend(pale, trim, 0.16)] }), '#ffffff', FINISH.vault)
  m.set(collar(line + 0.35, 0.4, 0.7, 48), pale, FINISH.plain, { at: [0, drum, 0] })
  m.set(revolve([[line - 0.62, drum + 0.3], [line - 0.86, drum + 0.1], [line - 0.86, drum - 0.22], [line - 0.5, drum - 0.4]], { sides: segments }), pale)

  // Ring of light around the oculus.
  m.set(revolve([[eye - 0.1, height - 0.7], [eye + 0.55, height - 0.5], [eye + 0.75, height], [eye + 0.4, height + 0.55], [eye - 0.1, height + 0.6], [eye - 0.35, height], [eye - 0.1, height - 0.7]], { sides: 40, gores: 20, tints: [PAINT.gold, blend(PAINT.gold, PAINT.lemon, 0.5)] }), '#ffffff')

  // Ribs outside, thick at the foot, thin at the crown.
  for (let i = 0; i < ribs; i++) {
    const a = ((i + 0.5) / ribs) * TAU
    const p = (r: number, y: number): Point => polar(r, a, y)
    const path: Point[] = [p(radius + 1.7, -1.2), p(radius + 1.1, spring * 0.5), p(radius + 0.75, drum), p((arcAt(0.42, 0.4)[0]) + 0.25, arcAt(0.42, 0.4)[1]), p(arcAt(0.75, 0.4)[0] + 0.1, arcAt(0.75, 0.4)[1] + 0.15), p(eye + 0.6, height + 0.5)]
    m.set(limb(path, [1.05, 0.72, 0.55, 0.46, 0.38, 0.3], { sides: 10, steps: 30, side: [Math.cos(a), 0, -Math.sin(a)], flat: 1.05 }), body, FINISH.earth)
    m.set(loaf(1.05, 1.3, 0.7, [[-0.15, -2], [0, 0], [0.1, 0.9], [0.4, 1.15]]), earth, FINISH.bricks, { at: polar(radius + 1.35, a), yaw: a })
    const [px, , pz] = polar(line, a)
    m.crate(px, pz, [each * 0.13 + 0.06, 0.68], drum, { yaw: a })
    const [bx, , bz] = polar(radius + 1.35, a)
    m.crate(bx, bz, [1, 1.25], 1.15, { yaw: a })
    const [rx, , rz] = polar(radius + 1.05, a)
    m.post(rx, rz, 0.8, drum)
  }

  // Empty floor.
  m.set(ring({ inner: 0, outer: inner - 0.3, bottom: -1, top: 0.05, sides: segments }), body, FINISH.paving, { flat: true })
  m.set(ring({ inner: inner - 0.35, outer: radius + 0.75, bottom: -1.2, top: 0.12, sides: segments }), earth, FINISH.plain, { flat: true })
  m.set(ring({ inner: inner * 0.45, outer: inner * 0.45 + 0.34, bottom: 0, top: 0.07, sides: segments }), trim, FINISH.plain, { flat: true })
  m.post(0, 0, radius + 0.75, 0.12, { walkable: true })
  m.curb((eye + line) / 2 + 0.6, line - eye, 0, TAU, height, { bottom: drum + rise * 0.35, count: 10 })
  return { object: m.raise('cisternHall'), solids: m.solids, inner, middle: new THREE.Vector3(0, 0.05, 0) }
}
