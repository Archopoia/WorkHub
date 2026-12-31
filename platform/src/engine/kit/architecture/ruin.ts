import * as THREE from 'three'
import { createRng, type Rng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import type { LocalSolid, Prop } from '@/engine/kit/prop'
import { turned } from '@/engine/kit/shapes'
import { arcade, dropSlab, surround, type Opening } from './arches'
import { collar } from './fittings'
import { blend, block, coil, crust, limb, loaf, lump, polar, reshape, revolve, ring, Skin, smoothProfile, TAU, type Point } from './forms'
import { FINISH, Mason } from './Mason'
import { tree } from './planting'

export type RuinKind = 'column' | 'dome' | 'colossus' | 'obelisk' | 'arch' | 'stair' | 'bell'

export const RUIN_KINDS: readonly RuinKind[] = ['column', 'dome', 'colossus', 'obelisk', 'arch', 'stair', 'bell']

export interface RuinOptions {
  kind?: RuinKind
  /** 1 is the size to walk around; landmarks for the horizon take 2 or 3. */
  size?: number
  seed?: number
  body?: string
  accent?: string
}

/** Something the lost civilisation left behind, half sunk into the desert. */
export function ruin(options: RuinOptions = {}): Prop {
  const { kind = 'colossus', size = 1, seed = 1 } = options
  const body = options.body ?? BODY[kind]
  const accent = options.accent ?? PAINT.gold
  const m = new Mason()
  const work: Work = { m, rng: createRng(seed), body, pale: blend(body, PAINT.bone, 0.6), earth: blend(body, PAINT.terracotta, 0.5), accent }
  const update = BUILDERS[kind](work)
  const object = m.raise(`ruin-${kind}`)
  if (update) object.add(update.object)
  if (size === 1) return { object, solids: m.solids, ...(update ? { update: update.update } : {}) }
  const whole = new THREE.Group()
  whole.name = object.name
  object.scale.setScalar(size)
  whole.add(object)
  return { object: whole, solids: m.solids.map((s) => grown(s, size)), ...(update ? { update: update.update } : {}) }
}

function grown(s: LocalSolid, k: number): LocalSolid {
  return {
    ...s,
    x: s.x * k,
    z: s.z * k,
    top: s.top * k,
    ...(s.radius !== undefined ? { radius: s.radius * k } : {}),
    ...(s.half ? { half: [s.half[0] * k, s.half[1] * k] as [number, number] } : {}),
    ...(s.bottom !== undefined ? { bottom: s.bottom * k } : {}),
  }
}

const BODY: Record<RuinKind, string> = {
  column: PAINT.cream,
  dome: PAINT.turquoise,
  colossus: PAINT.sand,
  obelisk: PAINT.rose,
  arch: PAINT.cream,
  stair: PAINT.sand,
  bell: PAINT.jade,
}

interface Work {
  m: Mason
  rng: Rng
  body: string
  pale: string
  earth: string
  accent: string
}

interface Living {
  object: THREE.Object3D
  update(dt: number, time: number): void
}

/** Blocks lying around, the larger ones good to climb. */
function strewn({ m, rng, body, pale }: Work, count: number, near: number, far: number, size: number): void {
  const jitter = (range: number): number => rng.range(-range, range)
  for (let k = 0; k < count; k++) {
    const [x, , z] = polar(rng.range(near, far), rng.range(0, TAU))
    const s = size * rng.range(0.5, 1.15)
    m.set(block(s * 1.4, s * 0.85, s, jitter), k % 3 ? body : pale, FINISH.ashlar, { at: [x, -s * 0.3, z], yaw: rng.range(0, TAU), pitch: jitter(0.3), roll: jitter(0.3) })
    if (s > 0.7) m.post(x, z, s * 0.6, s * 0.45, { walkable: true })
  }
}

const BUILDERS: Record<RuinKind, (work: Work) => Living | undefined> = {
  /** A bone column whose upper drums have slid half off and still stand. */
  column(work) {
    const { m, rng, body, pale, earth, accent } = work
    const own = new Mason()
    const drums = [[0, 1.75, 1.5, 3.1, 0, 0], [3.1, 1.5, 1.3, 2.5, 0.12, 0.3], [5.6, 1.3, 1.2, 2.3, 0.78, 0.1], [7.9, 1.2, 1.32, 1.9, 0.55, -0.35]] as const
    const flutes = 12
    for (const [i, [y, r0, r1, h, shift, turn]] of drums.entries()) {
      const profile = [[r0 * 0.97, y - (i ? 0 : 2.5)], [r0, y + 0.12], [(r0 + r1) / 2 - 0.05, y + h / 2], [r1, y + h - 0.12], [r1 * 0.97, y + h], [0, y + h]] as const
      own.set(revolve(profile, { sides: flutes * 3, gores: flutes, shape: (a, t) => (t > 0.98 ? 1 : 1 - 0.055 * Math.pow(Math.abs(Math.cos((a * flutes) / 2)), 2)), tints: [body, pale], angle: 0.5 }), '#ffffff', FINISH.plain, { at: [shift, 0, turn], yaw: turn })
    }
    own.set(collar(1.42, 0.24, 0.6, 28), accent, FINISH.plain, { at: [0.1, 3.1, 0.15] })
    own.post(0, 0, 1.75, 6)
    own.post(0.75, 0, 1.3, 9.5, { bottom: 5 })
    m.annex(own, [0, -0.4, 0], 0.4, [0, rng.range(0.07, 0.12)])
    // The basin capital lies in the sand, a tree has moved in.
    const top = new Mason()
    top.set(revolve([[1.2, -0.6], [1.4, 0.2], [2.3, 1.2], [3.05, 1.7], [3.1, 2.05], [2.75, 2.05], [2.2, 1.5], [0, 1.2]], { sides: 32, gores: 8, tints: [pale, body], angle: 0.6 }), '#ffffff', FINISH.plain, { pitch: 0.34, roll: -0.2 })
    top.set(revolve([[2.4, 1.62], [1.2, 1.74], [0, 1.78]], { sides: 20 }), PAINT.sand, FINISH.plain, { pitch: 0.34, roll: -0.2, flat: true })
    tree(top, [0.5, 1.55, 0.5], 2.8, PAINT.moss, 4)
    top.post(0, 0.4, 2.2, 1.4)
    m.annex(top, [5.2, -0.7, 2.4], 0.6)
    strewn(work, 6, 3.4, 6.5, 1)
    m.set(loaf(2.7, 2.6, 0.7, [[0.1, -2], [0, 0], [0.12, 0.42]]), earth, FINISH.blocks, { roll: 0.05 })
    return undefined
  },

  /** A dome like a broken egg: the skin is gone in places, the ribs still hold. */
  dome(work) {
    const { m, rng, body, pale, earth, accent } = work
    const r = 6.4
    const h = 7.4
    const rows = 9
    const profile = Array.from({ length: rows + 1 }, (_, j) => {
      const t = j / rows
      return [r * Math.pow(Math.max(0, 1 - Math.pow(t, 2.2)), 0.55) + 0.02, -1.6 + (h + 1.6) * t] as const
    })
    const sides = 36
    const hole = rng.int(0, sides - 1)
    const second = (hole + 15) % sides
    const far = (i: number, c: number): number => Math.min((i - c + sides) % sides, (c - i + sides) % sides)
    const keep = (i: number, j: number): boolean => {
      const a = far(i, hole) / 6.4
      const b = (j - 3.6) / 3.9
      const c = far(i, second) / 3.4
      const d = (j - 6.2) / 2
      return a * a + b * b > 1 && c * c + d * d > 1
    }
    const own = new Mason()
    own.set(crust(profile, { sides, thickness: 0.34, keep, ragged: 0.3, gores: 12, tints: [body, blend(body, PAINT.bone, 0.25)], lining: pale, angle: 0.7 }), '#ffffff')
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU
      const path = [0, 0.3, 0.6, 0.85, 1].map((t): Point => polar((r - 0.3) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.2)), 0.55), a, -1.6 + (h + 1.3) * t))
      own.set(limb(path, [0.3, 0.25, 0.2, 0.16], { sides: 8, steps: 14, side: [Math.cos(a), 0, -Math.sin(a)] }), blend(pale, earth, 0.3))
    }
    own.set(turned([[0.9, h - 0.35], [1.25, h - 0.1], [1.2, h + 0.35], [0.5, h + 0.75], [0.62, h + 1.2], [0.4, h + 1.65], [0.06, h + 2], [0.03, h + 3.4]], 20), accent)
    own.set(revolve([[r + 0.5, -1.5], [r + 0.55, 0.3], [r + 0.1, 0.62], [r - 0.2, 0.62]], { sides: 40, gores: 20, tints: [pale, blend(pale, earth, 0.25)] }), '#ffffff')
    m.annex(own, [0, 0, 0], 0, [0.2, 0.06])
    const count = 14
    for (let i = 0; i < count; i++) {
      const a = ((i + 0.5) / count) * TAU
      if (far(Math.round((a / TAU) * sides), hole) < 4.5) continue
      const [x, , z] = polar(r - 0.2, a)
      m.crate(x, z, [(Math.PI * r) / count + 0.1, 0.6], h * 0.72, { yaw: a })
    }
    m.post(0, 0, r * 0.6, h + 0.5, { bottom: h * 0.62 })
    const [fx, , fz] = polar(r + 2.4, (hole / sides) * TAU + 0.35)
    m.set(crust(profile.slice(2, 6), { sides, thickness: 0.34, keep: (i) => i < 6, gores: 12, ragged: 0.25, tints: [body, blend(body, PAINT.bone, 0.25)], lining: pale }), '#ffffff', FINISH.plain, { at: [fx - 3.6, -4.9, fz - 1.8], pitch: -0.9, yaw: 0.5, roll: 0.3 })
    strewn(work, 5, r + 1.2, r + 3.5, 0.9)
    return undefined
  },

  /** A water bearer asleep in the sand; something has taken root in the bowl on its head. */
  colossus(work) {
    const { m, body, pale, accent } = work
    const teal = PAINT.turquoise
    const own = new Mason()
    const dark = blend(body, PAINT.plum, 0.7)
    // Head and neck of the bowl.
    own.set(loaf(3, 3.25, 2.5, [[0.55, -3.4], [0.2, -1.4], [0, 1], [0.02, 3.4], [0.3, 5.4], [0.75, 6.3], [1.15, 6.7]], { perCorner: 8, angle: 0.9 }), body, FINISH.earth)
    // Nose: one clean wedge.
    const nose = new Skin()
    const bridge: Point = [0, 5.05, 3.18]
    const tip: Point = [0, 1.75, 4.55]
    const [nl, nr, nb]: [Point, Point, Point] = [[-0.62, 1.62, 3.1], [0.62, 1.62, 3.1], [0, 1.4, 3.1]]
    nose.triangle(bridge, nl, tip)
    nose.triangle(bridge, tip, nr)
    nose.triangle(nl, nb, tip)
    nose.triangle(nb, nr, tip)
    own.set(nose.build(0.2), pale)
    for (const s of [1, -1]) {
      own.set(limb([[s * 0.12, 4.95, 3.28], [s * 0.95, 5.32, 3.3], [s * 1.9, 5.12, 3.0], [s * 2.55, 4.5, 2.35]], [0.24, 0.27, 0.22, 0.1], { sides: 8, steps: 14 }), pale)
      own.set(lump([0.92, 0.5, 0.42], 0, { sides: 16, rows: 9, bumps: 0 }), pale, FINISH.plain, { at: [s * 1.38, 3.95, 2.98], yaw: s * 0.24 })
      own.set(limb([[s * 0.5, 3.9, 3.4], [s * 0.95, 3.62, 3.46], [s * 1.6, 3.6, 3.38], [s * 2.25, 3.86, 3.0]], [0.05, 0.09, 0.09, 0.04], { sides: 6, steps: 12 }), dark)
      // Ears are snails.
      own.set(coil({ mouth: 0.42, reach: 0.62, spire: 0.42, turns: 2.1, decay: 0.42, ribs: 9, groove: 0.08, sides: 12 }), pale, FINISH.plain, { at: [s * 2.95, 3.4, 0.1], roll: s * -1.5708, scale: [1.2, 1.2, s * 1.2] })
      own.set(ring({ inner: 0.42, outer: 0.62, bottom: -0.09, top: 0.09, sides: 22 }), accent, FINISH.plain, { at: [s * 3.3, 1.9, 0.35], pitch: 1.5708, yaw: 1.2 * s })
    }
    own.set(limb([[-0.95, 0.72, 3.12], [-0.42, 0.86, 3.42], [0, 0.78, 3.5], [0.42, 0.86, 3.42], [0.95, 0.72, 3.12]], [0.08, 0.2, 0.22, 0.2, 0.08], { sides: 8, steps: 16 }), blend(body, PAINT.coral, 0.45))
    own.set(limb([[-0.8, 0.5, 3.1], [0, 0.32, 3.44], [0.8, 0.5, 3.1]], [0.08, 0.26, 0.08], { sides: 8, steps: 12 }), blend(body, PAINT.coral, 0.45))
    own.set(dropSlab(0.62, 1.05, 0.3), PAINT.crimson, FINISH.plain, { at: [0, 5.35, 2.92], pitch: -0.16 })
    // The bowl, a piece of its rim gone.
    const gores = 14
    own.set(collar(2.35, 0.3, 0.7, 30), accent, FINISH.plain, { at: [0, 6.45, 0] })
    own.set(crust([[2.1, 6.6], [3.3, 7.05], [4.5, 7.75], [5.35, 8.75], [5.6, 9.3]], { sides: gores * 3, thickness: 0.34, gores, tints: [teal, blend(teal, PAINT.bone, 0.55)], lining: pale, ragged: 0.12, keep: (i, j) => j < 2 || Math.abs(i - 34) > (j === 2 ? 2 : 4) }), '#ffffff')
    own.set(revolve([[4.4, 7.95], [3, 8.12], [0, 8.2]], { sides: 28 }), PAINT.sand, FINISH.plain, { flat: true })
    tree(own, [-0.8, 8, 0.2], 4.4, PAINT.moss, 3)
    own.post(0, 0, 3.15, 6.6)
    own.post(0, 0, 4.9, 9, { bottom: 7 })
    m.annex(own, [0, -0.15, 0], 0, [-0.1, 0.13])
    // A cupped hand a few steps away.
    const hand = new Mason()
    for (let f = 0; f < 4; f++) {
      const x = -1.05 + f * 0.7
      const tall = [2.5, 3, 2.9, 2.3][f] as number
      hand.set(limb([[x * 0.8, -1, -0.6], [x, tall * 0.42, -1], [x * 1.04, tall * 0.8, -0.5], [x * 1.02, tall, 0.25]], [0.42, 0.37, 0.33, 0.22], { sides: 9, steps: 14, joints: 3 }), body, FINISH.earth)
      hand.set(lump([0.18, 0.26, 0.1], 0, { sides: 8, rows: 5, bumps: 0 }), pale, FINISH.plain, { at: [x * 1.03, tall * 0.94, -0.12], pitch: 0.9 })
    }
    hand.set(limb([[1.5, -0.8, 0.5], [1.95, 0.6, 0.6], [1.6, 1.5, 0.95], [1, 1.9, 1.1]], [0.5, 0.42, 0.36, 0.24], { sides: 9, steps: 12, joints: 2 }), body, FINISH.earth)
    hand.set(lump([1.6, 0.8, 1.3], 2, { sides: 14, rows: 7, bumps: 0.04 }), body, FINISH.earth, { at: [0, -0.15, 0.2] })
    hand.set(ring({ inner: 0.4, outer: 0.56, bottom: -0.14, top: 0.14, sides: 18 }), accent, FINISH.plain, { at: [-0.36, 1.1, -0.95], pitch: -0.12 })
    hand.post(0, -0.5, 1.4, 2.4)
    hand.post(1.7, 0.6, 0.5, 1.8)
    m.annex(hand, [6.9, 0, 3.2], -0.7)
    strewn({ ...work, body: teal, pale: blend(teal, PAINT.bone, 0.55) }, 3, 5.5, 7.5, 0.8)
    return undefined
  },

  /** A leaning needle with an eye, a gold ring still turning in it. */
  obelisk(work) {
    const { m, body, pale, earth, accent } = work
    const own = new Mason()
    const wide = 1.5
    const eye = 12.4
    const at = (t: number): number => wide * (1 - 0.36 * t)
    // The shaft divides around the eye and closes again to a point.
    own.set(loaf(at(0), at(0) * 0.72, 0.28, [[0, -3], [0, 0], [wide * 0.13, 4], [wide * 0.26, 8], [wide * 0.36, 10.6]], { perCorner: 2, angle: 0.4 }), body, FINISH.earth)
    for (const s of [1, -1]) {
      own.set(limb([[s * 0.5, 9.9, 0], [s * 0.92, 11.2, 0], [s * 1.12, eye, 0], [s * 0.8, 13.9, 0], [s * 0.16, 16.6, 0]], [0.5, 0.42, 0.36, 0.36, 0.1], { sides: 8, steps: 18, side: [0, 0, 1], flat: 1.35 }), pale)
    }
    own.set(loaf(at(0.62) + 0.16, at(0.62) * 0.72 + 0.16, 0.3, [[0.1, 10.1], [0, 10.25], [0, 10.7], [0.18, 10.86]], { perCorner: 2 }), accent)
    own.set(turned([[0.1, 16.2], [0.34, 16.6], [0.2, 17.1], [0, 18.6]], 10), accent)
    // Signs of the water people: drop, eye, valley.
    const face = (y: number): number => at(0) * 0.72 - (wide * 0.36 * y) / 10.6 + 0.02
    own.set(dropSlab(0.85, 1.25, 0.16), earth, FINISH.plain, { at: [0, 7.7, face(8.2)], pitch: -0.036 })
    own.set(ring({ inner: 0.3, outer: 0.52, bottom: -0.1, top: 0.1, sides: 22 }), earth, FINISH.plain, { at: [0, 6.6, face(6.6)], pitch: 1.535 })
    const valley: Point[] = [[-0.62, 5.6, 0], [-0.32, 4.7, 0], [0, 5.35, 0], [0.32, 4.7, 0], [0.62, 5.6, 0]]
    for (let k = 0; k + 1 < valley.length; k++) own.set(limb([valley[k] as Point, valley[k + 1] as Point], [0.12, 0.12], { sides: 6, steps: 2 }), earth, FINISH.plain, { at: [0, 0, face(5.2)] })
    for (const [k, y] of [3.7, 3.1, 2.5].entries()) own.set(loaf(at(0) * 0.7 - k * 0.12, 0.06, 0.05, [[0, 0], [0, 0.24]], { perCorner: 1 }), earth, FINISH.plain, { at: [0, y, face(y)], pitch: -0.036 })
    own.post(0, 0, 1.5, 8)
    const lean = [0.04, 0.19] as const
    m.annex(own, [0, 0, 0], 0, lean)
    m.set(loaf(2.6, 2.2, 0.5, [[0.1, -2], [0, 0.1], [0.2, 0.55]], { perCorner: 3 }), earth, FINISH.blocks, { yaw: 0.2, roll: 0.09, pitch: 0.05 })
    m.crate(0, 0, [2.5, 2.1], 0.5, { yaw: 0.2, walkable: true })
    // A rib of something older props it up.
    m.set(limb([[-6.4, -1.4, 0.6], [-6.2, 2.4, 0.5], [-4.6, 5.4, 0.3], [-2.2, 7.1, 0.1], [-1.1, 7.3, 0]], [0.62, 0.52, 0.42, 0.3, 0.16], { sides: 10, steps: 18 }), PAINT.bone, FINISH.bone)
    m.set(limb([[-7.6, -1.2, 3.4], [-7.6, 1.6, 3.2], [-6.6, 3.5, 2.8], [-5.4, 4.2, 2.4]], [0.52, 0.42, 0.3, 0.1], { sides: 10, steps: 14 }), PAINT.bone, FINISH.bone)
    m.post(-6.3, 0.5, 0.6, 3)
    m.post(-7.6, 3.3, 0.5, 2.5)
    strewn(work, 4, 3.4, 6, 0.8)
    const halo = new Mason()
    halo.set(ring({ inner: 0.42, outer: 0.62, bottom: -0.08, top: 0.08, sides: 26 }), accent)
    const spinner = halo.raise('halo')
    spinner.position.set(0, eye, 0).applyEuler(new THREE.Euler(lean[0], 0, lean[1], 'YXZ'))
    return {
      object: spinner,
      update(_, time) {
        spinner.rotation.set(Math.PI / 2, 0, time * 0.7, 'YXZ')
      },
    }
  },

  /** An arch that broke at its crown; nobody told the keystone. */
  arch(work) {
    const { m, rng, body, pale, earth, accent } = work
    const o: Opening = { at: 0, width: 7.4, spring: 4.4, rise: 5 }
    const gap = 2.5
    const crest = (u: number): number => 10.9 + 0.34 * Math.sin(Math.floor(Math.abs(u) * 1.3) * 7.3) - Math.max(0, Math.abs(u) - 5.4) * 1.25
    const own = new Mason()
    for (const s of [1, -1]) {
      const length = 6.6
      const mid = s * (gap / 2 + length / 2)
      own.set(arcade({ length, height: (u) => crest(u + mid), foot: -3, thickness: 2.3, batter: 1, openings: [{ ...o, at: -mid }], detail: 18, step: 0.55 }), body, FINISH.ashlar, { at: [mid, 0, 0], roll: s * -0.012 })
      own.set(limb([[s * 7.6, -1.2, 0], [s * 6.5, 2.2, 0], [s * 5.7, 6, 0], [s * 5.1, 9.6, 0]], [1.05, 0.8, 0.6, 0.4], { sides: 10, steps: 12, side: [0, 0, 1], flat: 1.2 }), pale, FINISH.earth)
      own.set(loaf(1.2, 1.5, 0.5, [[0.12, 0], [0, 0.1], [0, 0.42], [0.14, 0.52]]), earth, FINISH.plain, { at: [s * 4.75, 4.15, 0] })
      own.crate(s * 5.4, 0, [1.6, 1.4], 9)
      own.post(s * 7, 0, 0.9, 3)
      own.crate(s * 2.9, 0, [1.6, 1.15], 10.8, { bottom: 7.9 })
    }
    m.annex(own, [0, -0.6, 0], 0, [0.03, 0.035])
    // The neighbour is only a stub.
    m.set(arcade({ length: 4.2, height: (u) => 3.4 + 0.5 * Math.sin(Math.floor((u + 9) * 1.6) * 5.1) - Math.max(0, u) * 1.1, foot: -2, thickness: 2.2, batter: 0.8, step: 0.5 }), body, FINISH.ashlar, { at: [12.4, -0.4, 0.5], yaw: 0.12 })
    m.crate(12.4, 0.5, [2.1, 1.4], 2.6, { yaw: 0.12 })
    strewn(work, 7, 2.6, 8, 1.15)
    const stone = new Mason()
    const wedge = reshape(block(1.25, 1.9, 2.1, (r) => rng.range(-r, r) * 0.5), (x, y, z) => [x * (0.72 + 0.3 * y), y, z], 0.2)
    stone.set(wedge, pale, FINISH.plain)
    stone.set(dropSlab(0.62, 0.95, 2.34), accent, FINISH.plain, { at: [0, 0.42, 0] })
    const floating = stone.raise('keystone')
    const height = 8.9
    floating.position.set(0, height, 0)
    return {
      object: floating,
      update(_, time) {
        floating.position.y = height + Math.sin(time * 0.8) * 0.16
        floating.rotation.set(Math.sin(time * 0.5) * 0.04, 0, Math.sin(time * 0.37) * 0.06)
      },
    }
  },

  /** A winding stair that has lost its tower and leads to a door in the sky. */
  stair(work) {
    const { m, body, pale, earth, accent } = work
    const rise = 0.21
    const count = 34
    const per = 0.21
    const inner = 0.75
    const outer = 3.1
    const wall = 0.34
    const steps = new Skin()
    const under = new Skin()
    for (let k = 0; k < count; k++) {
      const [a0, a1] = [0.5 + k * per, 0.5 + (k + 1) * per]
      const y = (k + 1) * rise
      const wide = outer - (k > count - 6 ? 0 : 0.05 * ((k * 7) % 3))
      steps.quad(polar(wide, a0, y), polar(wide, a1, y), polar(inner, a1, y), polar(inner, a0, y))
      steps.quad(polar(inner, a0, y - rise), polar(wide, a0, y - rise), polar(wide, a0, y), polar(inner, a0, y))
      const low = (kk: number): number => Math.max(-1.5, kk * rise - 0.75)
      under.quad(polar(wide, a0, low(k)), polar(wide, a1, low(k + 1)), polar(wide, a1, y), polar(wide, a0, y))
      under.quad(polar(inner, a0, low(k) - 0.35), polar(inner, a1, low(k + 1) - 0.35), polar(wide, a1, low(k + 1)), polar(wide, a0, low(k)))
      const mid = (a0 + a1) / 2
      const [x, , z] = polar((inner + outer) / 2, mid)
      m.crate(x, z, [(per * outer) / 2 + 0.04, (outer - inner) / 2], y, { yaw: mid, walkable: true, bottom: y < 1.6 ? -2 : y - 0.9 })
    }
    const last = 0.5 + count * per
    const top = count * rise
    under.quad(polar(outer, last, top - 0.75), polar(inner, last, top - 1.1), polar(inner, last, top), polar(outer, last, top))
    m.set(steps.build(0.3), body, FINISH.treads)
    m.set(under.build(0.7), pale, FINISH.vault)
    // Core: a bone broken off above the last step.
    const core = Array.from({ length: 13 }, (_, j) => [0.86 + 0.42 * Math.pow(1 - j / 12, 5), -2 + ((top + 5.2) * j) / 12] as const)
    m.set(crust(core, { sides: 20, thickness: 0.3, ragged: 0.3, lining: earth, tints: [body], keep: (i, j) => j < 10 || (j === 10 ? i % 20 < 13 : i % 20 > 2 && i % 20 < 9) }), '#ffffff', FINISH.earth)
    for (const t of [0.34, 0.72]) m.set(collar(0.9, 0.12, 0.34, 20), accent, FINISH.plain, { at: [0, top * t, 0] })
    m.post(0, 0, 0.9, top + 2.6)
    // What is left of the outer wall.
    const rim = outer + wall / 2
    m.set(arcade({ length: rim * 2.9, height: (u) => 2.5 + 0.42 * Math.sin(Math.floor(u * 1.5) * 9.1) - Math.abs(u) * 0.34, foot: -2, thickness: wall, course: (u, off) => polarFlat(rim + off, u / rim + 3.4), step: 0.45 }), body, FINISH.ashlar)
    m.curb(rim, wall, 3.4 - 1.35, 3.4 + 1.35, 1.7, { count: 6 })
    // The door at its end.
    const o: Opening = { at: 0, width: 1.5, spring: 1.35, rise: 1.25 }
    const d = polar((inner + outer) / 2 + 0.1, last - 0.1, top)
    m.set(surround(o, { border: 0.3, depth: 0.6, off: -0.3, detail: 14, free: true }), blend(body, PAINT.turquoise, 0.75), FINISH.plain, { at: [d[0], d[1] - 0.02, d[2]], yaw: last - 0.1 + Math.PI / 2 })
    for (const s of [1, -1]) {
      const [px, , pz] = polar((inner + outer) / 2 + 0.1 + s * 0.92, last - 0.1)
      m.crate(px, pz, [0.3, 0.17], top + 2.6, { yaw: last - 0.1, bottom: top - 0.6 })
    }
    strewn(work, 6, 4, 6.5, 0.9)
    return undefined
  },

  /** A bell as large as a house, cracked, with its tongue in the sand. */
  bell(work) {
    const { m, body, pale, earth, accent } = work
    const sides = 40
    const shape = smoothProfile([[4.7, 0], [4.35, 0.5], [3.7, 1.7], [3.2, 3.3], [2.95, 5], [2.5, 6.3], [1.5, 7.1], [0.5, 7.35]], 14)
    const crack = 4
    const keep = (i: number, j: number): boolean => j > 9 || Math.abs(i - crack - ((j >> 1) % 2)) > 1.6 - j * 0.16
    const own = new Mason()
    own.set(crust(shape, { sides, thickness: 0.36, keep, ragged: 0.14, tints: [body, blend(body, PAINT.bone, 0.16)], gores: 10, lining: blend(body, PAINT.navy, 0.45), angle: 0.9 }), '#ffffff')
    const band = (y: number, r: number, h: number, color: string): void => own.set(collar(r, 0.16, h, 40), color, FINISH.plain, { at: [0, y, 0] })
    band(5.45, 2.78, 0.5, accent)
    band(6.05, 2.58, 0.24, blend(body, PAINT.bone, 0.5))
    const drops = 9
    for (let k = 0; k < drops; k++) {
      const a = (k / drops) * TAU + 0.2
      if (Math.abs(a - (crack / sides) * TAU) < 0.35) continue
      own.set(dropSlab(0.66, 1.1, 0.2), blend(body, PAINT.bone, 0.5), FINISH.plain, { at: polar(3.16, a, 3.3), yaw: a, pitch: -0.14 })
    }
    // Yoke: two horns that once hung from a beam.
    for (const s of [1, -1]) own.set(limb([[s * 0.5, 7, 0], [s * 1.35, 7.9, 0], [s * 1.05, 8.9, 0], [0, 9.2, 0]], [0.34, 0.32, 0.28, 0.26], { sides: 10, steps: 14, side: [0, 0, 1], flat: 1.3 }), pale)
    m.annex(own, [0, -1.15, 0], 0, [-0.42, 0.24])
    // The tongue has come to rest outside.
    m.set(limb([[0.9, 3.4, 0.6], [2.1, 1.5, 3.6], [3, 0.6, 5.9]], [0.2, 0.22, 0.28], { sides: 8, steps: 12 }), blend(accent, PAINT.bark, 0.55))
    m.set(lump([1.05, 0.95, 1.05], 0, { sides: 18, rows: 10, bumps: 0 }), accent, FINISH.plain, { at: [3.3, 0.5, 6.6] })
    m.post(3.3, 6.6, 1, 1.4)
    for (let i = 0; i < 9; i++) {
      const a = ((i + 0.5) / 9) * TAU
      if (Math.cos(a - 0.45) > 0.55) continue
      const [x, , z] = polar(3.6, a)
      m.crate(x, z - 0.8, [1.3, 0.55], 5, { yaw: a })
    }
    m.post(1.4, -3.6, 1.6, 7, { bottom: 2 })
    strewn({ ...work, body: earth }, 4, 6, 8, 0.8)
    return undefined
  },
}

function polarFlat(radius: number, angle: number): readonly [number, number] {
  return [Math.sin(angle) * radius, Math.cos(angle) * radius]
}
