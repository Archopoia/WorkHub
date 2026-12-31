import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { blend, limb, loaf, Skin, type Point } from '@/engine/kit/architecture/forms'
import { FINISH, Mason } from '@/engine/kit/architecture/Mason'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { shaded } from '@/engine/kit/works/parts'
import { running } from '@/engine/kit/works/stream'
import { waterfall } from '@/engine/kit/works/water'
import { clamp, lerp } from '@/world/noise'
import { POOL, rim, type SteppedPool } from './pool'

/** Height of the parapet along the front of a terrace: too high for a step, low enough to look over. */
export const PARAPET = 0.62
/** Its thickness with the channel it carries. */
const DITCH = 1.1

/** Where everything on a terrace lies, counted from the line of its pools; +z is the front. */
export interface TerraceOptions {
  /** Half width along x. */
  half: number
  /** How far the floor reaches in front of the line of the pools, and behind it. */
  front: number
  back: number
  /** How far the land lies below the floor. */
  foot: number
  /** How deep it falls in front, onto the land or the next terrace. */
  drop: number
  pools: ReadonlyArray<{ x: number; pool: SteppedPool }>
  /** Raked sand begins this far behind the line of the pools and runs to the back. */
  sand: number
  /** Openings in the parapet, for stairs: middle and width. */
  gaps?: ReadonlyArray<readonly [number, number]>
  /** The parapet carries a channel with a golden tap above each of these places; the wall below them stays bare. */
  taps?: readonly number[]
  /** Where water may pour over the front edge. */
  pours?: readonly number[]
  /** Things standing in the sand; the lines of the rake go around them. */
  stones?: ReadonlyArray<readonly [number, number]>
  body?: string
  trim?: string
  floor?: string
}

/** One terrace of a hanging garden with its pools let into the floor. Its origin lies on the line of the pools, at the height of the floor. */
export interface GardenTerrace extends Prop {
  /** Water standing in the channel of the parapet, 0 dry to 1 full. */
  setChannel(value: number): void
  /** Water pouring over the front edge, 0 to 1. */
  setPour(value: number): void
}

/** Builds a terrace: walls, paving, raked sand, pools, and the channel along its front. */
export function gardenTerrace(options: TerraceOptions): GardenTerrace {
  const { half, front, back, foot, drop, pools, sand, gaps = [], taps = [], pours = [], stones = [], body = PAINT.sand, trim = PAINT.coral, floor = PAINT.cream } = options
  const m = new Mason()
  const deep = (front + back) / 2
  const middle = (front - back) / 2
  const earth = blend(body, PAINT.terracotta, 0.3)

  // The mass itself, leaning back a little, with a bright edge around the floor.
  m.set(loaf(half + 0.45, deep + 0.45, 1.3, [[0, -foot - 2.5], [0.02, -foot], [0.5, -0.34]], { open: true }), earth, FINISH.blocks, { at: [0, 0, middle] })
  m.set(loaf(half + 0.1, deep + 0.1, 1, [[0.2, -0.36], [0, -0.32], [0, 0], [0.55, 0]], { open: true }), trim, FINISH.plain, { at: [0, 0, middle] })
  for (let x = -half + 1.6; x <= half - 1.4; x += (2 * half - 3.2) / 8) {
    if (pours.some((p) => Math.abs(p - x) < 1.7) || taps.some((t) => Math.abs(t - x) < 2.4) || gaps.some(([g, w]) => Math.abs(g - x) < w / 2 + 0.6)) continue
    m.set(limb([[x, -drop - 0.5, front + 0.42], [x, -drop * 0.55, front + 0.2], [x, -0.3, front - 0.12]], [0.62, 0.36, 0.3], { sides: 10, steps: 10, side: [1, 0, 0] }), earth, FINISH.earth)
  }

  // Paving with a square hole for every pool, and the sand behind.
  const paving = new THREE.Shape()
  const edge = half - 0.42
  paving.moveTo(-edge, sand)
  paving.lineTo(-edge, -front + 0.42)
  paving.lineTo(edge, -front + 0.42)
  paving.lineTo(edge, sand)
  paving.closePath()
  for (const { x } of pools) {
    const hole = new THREE.Path()
    const h = POOL.half + 0.05
    hole.moveTo(x - h, -h)
    hole.lineTo(x + h, -h)
    hole.lineTo(x + h, h)
    hole.lineTo(x - h, h)
    hole.closePath()
    paving.holes.push(hole)
  }
  m.set(new THREE.ShapeGeometry(paving).rotateX(-Math.PI / 2), floor, FINISH.paving, { flat: true })
  m.set(new THREE.BoxGeometry(2 * edge, 0.16, 0.24).translate(0, -0.02, -sand), trim, FINISH.plain, { flat: true })
  m.set(raked(-edge, edge, -back, -sand - 0.1, stones), '#ffffff', { hatch: 0.55, line: 0 }, { flat: true })
  for (const { x } of pools) for (const [geometry, color, finish] of rim()) m.set(geometry, color, finish, { at: [x, 0, 0] })

  // The parapet: two kerbs with the channel between them, interrupted where stairs arrive.
  const runs = between(-half + 0.2, half - 0.2, gaps)
  const waters: THREE.Mesh[] = []
  for (const [a, b] of runs) {
    const length = b - a
    const x = (a + b) / 2
    const outer = front - 0.18
    const inner = front - DITCH + 0.16
    const blocks = Math.max(1, Math.round(length / 1.7))
    for (let i = 0; i < blocks; i++) {
      const at = a + (length * (i + 0.5)) / blocks
      m.set(loaf(length / blocks / 2 - 0.012, 0.18, 0.05, [[0, -0.05], [0, PARAPET - 0.06], [0.05, PARAPET]]), body, FINISH.earth, { at: [at, 0, outer] })
      m.set(loaf(length / blocks / 2 - 0.012, 0.15, 0.05, [[0, -0.05], [0, PARAPET - 0.12], [0.05, PARAPET - 0.06]]), body, FINISH.earth, { at: [at, 0, inner] })
    }
    for (const end of [a, b]) m.set(loaf(0.26, DITCH / 2 + 0.05, 0.12, [[0, -0.05], [0, PARAPET + 0.1], [0.12, PARAPET + 0.26]]), trim, FINISH.plain, { at: [end, 0, front - DITCH / 2] })
    m.set(new THREE.BoxGeometry(length, 0.12, DITCH - 0.4), PAINT.slate, FINISH.plain, { at: [x, 0.03, front - DITCH / 2], flat: true })
    m.crate(x, front - DITCH / 2, [length / 2 + 0.2, DITCH / 2], PARAPET + 0.06)
    if (taps.length === 0) continue
    const water = shaded(new THREE.Mesh(new THREE.PlaneGeometry(length - 0.4, DITCH - 0.62).rotateX(-Math.PI / 2), running(0.5, 0.4)), false)
    water.position.set(x, 0.1, front - DITCH / 2)
    waters.push(water)
  }
  for (const x of taps) {
    m.set(limb([[x, 0.5, front - 0.5], [x, 0.66, front - 0.12], [x, 0.5, front + 0.24], [x, 0.16, front + 0.3]], [0.13, 0.12, 0.13, 0.17], { sides: 10, steps: 12, side: [1, 0, 0] }), PAINT.gold)
  }

  const object = new THREE.Group()
  const stone = m.raise('terrace')
  object.add(stone, ...waters)
  for (const { x, pool } of pools) {
    pool.object.position.x = x
    object.add(pool.object)
  }
  const falls = pours.map((x) => {
    const fall = waterfall({ width: 2, height: drop - 0.12, body: trim, face: false })
    fall.object.position.set(x, -drop, front - 0.12)
    object.add(fall.object)
    return fall
  })

  const solids = [
    {
      x: 0,
      z: middle,
      half: [half, deep] as const,
      top: 0,
      bottom: -foot - 2,
      walkable: true,
      relief: (x: number, z: number) => {
        const on = pools.find((p) => Math.abs(x - p.x) < POOL.half && Math.abs(z + middle) < POOL.half)
        return on ? on.pool.footing(x - on.x, z + middle) : 0
      },
    },
    ...m.solids,
  ]
  const setChannel = (value: number): void => {
    const v = clamp(value, 0, 1)
    for (const w of waters) {
      w.visible = v > 0.01
      w.position.y = lerp(0.1, PARAPET - 0.14, v)
    }
  }
  setChannel(0)
  return {
    object,
    solids,
    setChannel,
    setPour(value) {
      for (const f of falls) f.setFlow(value)
    },
    update(dt, time) {
      for (const { pool } of pools) pool.update?.(dt, time)
      for (const f of falls) f.update?.(dt, time)
    },
  }
}

/** What is left of a line once openings (middle and width) are taken out of it. */
function between(from: number, to: number, gaps: ReadonlyArray<readonly [number, number]>): Array<[number, number]> {
  const out: Array<[number, number]> = []
  let at = from
  for (const [middle, width] of [...gaps].sort((a, b) => a[0] - b[0])) {
    if (middle - width / 2 > at + 0.4) out.push([at, middle - width / 2])
    at = Math.max(at, middle + width / 2)
  }
  if (to > at + 0.4) out.push([at, to])
  return out
}

/** Sand drawn with a rake: lines across, which part before everything that stands in it. */
function raked(x0: number, x1: number, z0: number, z1: number, stones: ReadonlyArray<readonly [number, number]>): THREE.BufferGeometry {
  const lines = Math.max(4, Math.round((z1 - z0) / 0.36))
  const steps = Math.round((x1 - x0) / 0.42)
  const rng = createRng('rake')
  const waves = Array.from({ length: 3 }, () => ({ long: rng.range(6, 14), phase: rng.range(0, 6), high: rng.range(0.02, 0.05) }))
  const line = (k: number): Point[] =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const x = lerp(x0, x1, i / steps)
      const base = lerp(z1, z0, k / lines)
      if (k === 0 || k === lines) return [x, 0.004, base]
      let z = base + waves.reduce((sum, w) => sum + w.high * Math.sin(x / w.long * 6.3 + w.phase), 0)
      for (const [sx, sz] of stones) {
        const away = Math.hypot(x - sx, (base - sz) * 1.15)
        z += (base >= sz ? 1 : -1) * 0.34 * Math.exp(-((away / 0.75) ** 2))
      }
      return [x, 0.004, z]
    })
  const skin = new Skin()
  const [light, dark] = [blend(PAINT.sand, PAINT.cream, 0.7), blend(PAINT.sand, PAINT.ochre, 0.3)]
  for (let k = 0; k < lines; k++) {
    skin.part = k
    skin.tint(k % 2 ? light : dark)
    skin.loft([line(k), line(k + 1)])
  }
  return skin.build(3)
}
