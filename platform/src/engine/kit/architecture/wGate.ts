import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { dropSlab, moulding } from './arches'
import { blend, block, loaf, Skin, type Point } from './forms'
import { FINISH, Mason } from './Mason'

/** Size and colours of the W gate. */
export interface WGateOptions {
  /** Height of the whole gate; everything grows with it. */
  height?: number
  body?: string
  trim?: string
}

/** The W gate with the way through it. */
export interface WGate extends Prop {
  /** Middle of the passage a visitor takes. */
  through: THREE.Vector3
  /** Where to stand in front of it, straight ahead of `through`. */
  before: THREE.Vector3
  /** Both passages, the feet of the letter: left and right seen from the front. */
  passages: readonly [THREE.Vector3, THREE.Vector3]
}

type Flat = readonly [number, number]

const HEIGHT = 17
const DEEP = 2.8

/** Corners of the letter as [x, y, radius]: up the left arm, over three heads and two hanging blades, down the right arm. */
const LETTER: ReadonlyArray<readonly [number, number, number]> = [
  [-4.05, -2, 0],
  [-10.37, 12.4, 1.15],
  [-4.85, 12.4, 0.9],
  [-3.4, 8.24, 0.3],
  [-5.5, 3.05, 0.1],
  [-5.0, 2.85, 0.1],
  [-1.05, 12.4, 1.05],
  [1.77, 12.4, 1.05],
  [3.36, 6.6, 0.12],
  [3.76, 6.6, 0.12],
  [6.22, 12.4, 0.85],
  [10.36, 12.4, 1.2],
  [4.22, -2, 0],
]

/** The tooth of stone that parts the visitors. */
const TOOTH: ReadonlyArray<readonly [number, number, number]> = [
  [2.31, -2, 0],
  [0.08, 4.8, 0.34],
  [-2.49, -2, 0],
]

/**
 * The gate at the beginning of everything: a slab older than the desert with a letter cut
 * through it. Two passages lead through its feet; light has burnt its rays into wall and floor.
 */
export function wGate(options: WGateOptions = {}): WGate {
  const { height = HEIGHT, body = blend(PAINT.navy, PAINT.plum, 0.5), trim = PAINT.gold } = options
  const k = height / HEIGHT
  const m = new Mason()
  const z = DEEP / 2
  const letter = rounded(LETTER)
  const tooth = rounded(TOOTH)
  const mauve = blend(body, PAINT.mauve, 0.45)

  // The slab, one corner lost.
  const outer: Flat[] = [[13.7, -2], [13.35, 12.6], [12.2, 13.3], [11.9, 14.9], [9.7, 15.6], [9.2, HEIGHT], [-13.2, HEIGHT], [-13.7, -2]]
  m.set(slab([...letter, ...outer], z, letter.length - 1), body, FINISH.monolith, { scale: k })
  m.set(slab(tooth, z, tooth.length - 1), body, FINISH.monolith, { scale: k })
  const light = new Skin()
  for (const edge of [letter, tooth]) light.loft([edge.map(([x, y]) => [x, y, 0.05 - z] as Point), edge.map(([x, y]) => [x, y, z - 0.05] as Point)])
  m.set(light.build(0.4), PAINT.lemon, FINISH.lamp, { scale: k, flat: true })

  // Gold follows the letter on both faces, stepped frames hold it.
  for (const off of [z - 0.05, -z - 0.23]) {
    for (const edge of [letter, tooth]) m.set(moulding(edge, { border: 0.3, depth: 0.28, off, free: true }), trim, FINISH.plain, { scale: k, flat: true })
    m.set(moulding([[-11.2, -2], [-11.2, 13.25], [11.2, 13.25], [11.2, -2]], { border: 0.42, depth: 0.28, off, free: true }), trim, FINISH.plain, { scale: k, flat: true })
  }
  for (const off of [z - 0.05, -z - 0.5]) m.set(moulding([[-11.62, -2], [-11.62, 13.67], [9.4, 13.67], [9.75, 13.67], [11.62, 13.4], [11.62, -2]], { border: 0.95, depth: 0.55, off, free: true }), mauve, FINISH.plain, { scale: k })
  // Two prows turn a walker aside, left or right.
  for (const s of [1, -1]) {
    const prow = new Skin()
    const [l, r, top, nose]: [Point, Point, Point, Point] = [[-2.1, -1, s * z], [1.92, -1, s * z], [0.08, 4.1, s * z], [-0.06, -1, s * (z + 1.55)]]
    if (s === 1) {
      prow.triangle(l, nose, top)
      prow.triangle(nose, r, top)
    } else {
      prow.triangle(nose, l, top)
      prow.triangle(r, nose, top)
    }
    m.set(prow.build(0.2), mauve, FINISH.plain, { scale: k })
  }

  echoes(m, k, body)
  floor(m, k)

  // The lost corner lies in the sand beside the gate.
  m.set(block(3.4, 1.9, 2.3), body, FINISH.monolith, { at: [17.6 * k, -0.35 * k, 6.4 * k], yaw: 0.7, roll: 0.3, pitch: 0.12, scale: k })
  m.set(block(1.6, 1.1, 1.3), mauve, FINISH.monolith, { at: [15.4 * k, -0.2 * k, 7.9 * k], yaw: 2.1, roll: -0.2, scale: k })
  m.post(17.6 * k, 6.4 * k, 1.9 * k, 1.7 * k)
  m.post(15.4 * k, 7.9 * k, 0.9 * k, 0.8 * k)

  const crate = (x0: number, x1: number, bottom: number, top: number): void => m.crate(((x0 + x1) / 2) * k, 0, [((x1 - x0) / 2) * k, z * k], top * k, { bottom: bottom * k })
  crate(-13.7, -4.95, -3, HEIGHT)
  crate(5.1, 13.7, -3, 13)
  crate(-5.5, -3.4, 3.2, 12.6)
  crate(2.4, 5.2, 6.6, 12.6)
  crate(-13.2, 11.8, 12.4, HEIGHT)
  m.crate(-0.05 * k, 0, [1.36 * k, 1.36 * k], 4 * k, { yaw: Math.PI / 4 })
  m.crate(-0.05 * k, 0, [1.55 * k, z * 0.8 * k], 3 * k)

  const passages = [new THREE.Vector3(-3.4 * k, 0, 0), new THREE.Vector3(3.5 * k, 0, 0)] as const
  return { object: m.raise('wGate'), solids: m.solids, passages, through: passages[1].clone(), before: new THREE.Vector3(3.5 * k, 0, 15 * k) }
}

/** Standing stones that step down to both sides; the light has coloured them, the farther the paler. */
function echoes(m: Mason, k: number, body: string): void {
  const colors = [blend(body, PAINT.mauve, 0.6), PAINT.mauve, PAINT.coral, PAINT.rose, PAINT.cream]
  for (const s of [1, -1]) {
    let x = 12.9
    colors.forEach((color, i) => {
      const wide = 4.5 - i * 0.42
      const tall = (s === 1 ? 13.2 : 14.6) * Math.pow(0.76, i)
      const deep = 2.3 - i * 0.22
      const z = i % 2 ? -0.55 : 0.45
      const leaning = s === 1 && i === 3
      x += wide / 2
      const spot = { at: [s * x * k, -1.5 * k, z * k], roll: leaning ? -0.13 : 0, scale: k } as const
      m.set(dropSlab(wide, tall + 1.5, deep, 16), color, FINISH.plain, spot)
      // A blind door in each, on both sides: nobody remembers where they led.
      m.set(dropSlab(wide * 0.66, tall * 0.8 + 1.5, deep + 0.26, 14), blend(color, PAINT.bone, 0.32), FINISH.plain, spot)
      m.crate((s * x + (leaning ? 0.4 : 0)) * k, z * k, [wide * 0.48 * k, (deep / 2) * k], tall * 0.8 * k)
      x += wide / 2 - 0.55
    })
  }
}

/** The threshold and long rays of pale stone running out of the light. */
function floor(m: Mason, k: number): void {
  const half = DEEP / 2 + 2.6
  m.set(loaf(14.6, half, 1.2, [[-0.3, -2], [0, 0.02], [0, 0.12]]), blend(PAINT.cream, PAINT.rose, 0.35), FINISH.paving, { scale: k, flat: true })
  m.crate(0, 0, [14.4 * k, half * k], 0.12 * k, { walkable: true })
  // Few and broad: a fan of thin ones would close up to a black tangle when seen from afar.
  const rays = [[-0.5, 0.034, 9], [-0.33, 0.026, 15], [-0.17, 0.036, 21], [0, 0.03, 27], [0.17, 0.036, 22], [0.33, 0.026, 14], [0.5, 0.034, 10]] as const
  const source = 17
  const colors = [blend(PAINT.sand, PAINT.lemon, 0.75), blend(PAINT.cream, PAINT.lemon, 0.4)]
  for (const [i, [a, wide, reach]] of rays.entries()) {
    const near = (source + half + 0.25) / Math.cos(a)
    const far = source + half + reach
    const plan = (y: number): Point[] => ([[a - wide, near], [a - wide, far], [a + wide, far], [a + wide, near]] as const).map(([angle, r]) => [Math.sin(angle) * r, y, Math.cos(angle) * r - source] as Point)
    const skin = new Skin()
    skin.loft([plan(-0.5), plan(0.05)], { closed: true })
    skin.fan(plan(0.05))
    m.set(skin.build(0.3), colors[i % 2] as string, FINISH.inlay, { scale: k, flat: true })
  }
}

/** Replaces corners by arcs of the given radius. */
function rounded(corners: ReadonlyArray<readonly [number, number, number]>, detail = 7): Flat[] {
  const out: Flat[] = []
  corners.forEach(([x, y, r], i) => {
    const before = corners[i - 1]
    const after = corners[i + 1]
    if (!before || !after || r === 0) {
      out.push([x, y])
      return
    }
    const a = new THREE.Vector2(before[0] - x, before[1] - y).normalize()
    const b = new THREE.Vector2(after[0] - x, after[1] - y).normalize()
    const half = Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1)) / 2
    const reach = r / Math.tan(half)
    const start: Flat = [x + a.x * reach, y + a.y * reach]
    const end: Flat = [x + b.x * reach, y + b.y * reach]
    for (let k = 0; k <= detail; k++) {
      const t = k / detail
      const u = 1 - t
      const w = Math.sin(half)
      const total = u * u + 2 * u * t * w + t * t
      out.push([(u * u * start[0] + 2 * u * t * w * x + t * t * end[0]) / total, (u * u * start[1] + 2 * u * t * w * y + t * t * end[1]) / total])
    }
  })
  return out
}

/** A plate cut to an outline that runs counter-clockwise; the first `open` edges stay without a side. */
function slab(outline: readonly Flat[], z: number, open: number): THREE.BufferGeometry {
  const skin = new Skin()
  const at = (i: number, zz: number): Point => {
    const [x, y] = outline[i % outline.length] as Flat
    return [x, y, zz]
  }
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline.map(([x, y]) => new THREE.Vector2(x, y)), []) as Array<[number, number, number]>) {
    skin.triangle(at(a, z), at(b, z), at(c, z))
    skin.triangle(at(c, -z), at(b, -z), at(a, -z))
  }
  for (let i = open; i < outline.length; i++) skin.quad(at(i, z), at(i, -z), at(i + 1, -z), at(i + 1, z))
  return skin.build(0.3)
}
