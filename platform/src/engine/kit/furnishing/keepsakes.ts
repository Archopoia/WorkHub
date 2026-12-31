import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import type { LocalSolid, Prop } from '@/engine/kit/prop'
import { hull } from '@/engine/kit/shapes'
import { CANVAS, CLOTH, FLAT, still, type Finish, type Vec } from './craft'
import { emblemFace } from './emblem'
import { band, blade, board, cellOf, curve, hoop, pillow, plate, rod, stone, surface, thrown, tube, wrapped } from './forms'
import { fruit, pot } from './goods'

const PLANTER: ReadonlyArray<readonly [number, number]> = [[0.19, 0], [0.21, 0.02], [0.29, 0.32], [0.33, 0.34], [0.33, 0.42], [0.28, 0.42], [0.27, 0.36], [0, 0.36]]
const KETTLE: ReadonlyArray<readonly [number, number]> = [[0.2, 0], [0.3, 0.06], [0.35, 0.2], [0.31, 0.34], [0.25, 0.4], [0.27, 0.43], [0.23, 0.43], [0.22, 0.37], [0, 0.37]]

/** Something green in whatever was at hand: an agave in flower, a fan palm, or a pile of cactus ears. Neighbouring seeds differ in kind. */
export function plantPot({ seed = 1 }: { seed?: number } = {}): Prop {
  const kind = Math.abs(Math.round(seed)) % 3
  return still('plantPot', { seed }, [{ x: 0, z: 0, radius: 0.28, top: 1.2 }], (a) => {
    const rng = createRng(seed)
    const [glaze, belt] = rng.pick([[PAINT.terracotta, PAINT.bone], [PAINT.azure, PAINT.gold], [PAINT.plum, PAINT.cream], [PAINT.gold, PAINT.crimson]] as const)
    if (kind === 1) {
      // An old kettle, spout and all.
      a.add(thrown(KETTLE, 22), PAINT.navy)
      a.add(band(KETTLE.slice(0, 4), 0.14, 0.25, 0.01, 22), PAINT.coral)
      a.add(tube(curve([[0.28, 0.16, 0], [0.42, 0.22, 0], [0.47, 0.36, 0], [0.55, 0.42, 0]], 6), (t) => 0.06 - 0.022 * t, 8), PAINT.navy)
      a.add(tube(curve([[-0.24, 0.36, 0], [-0.42, 0.34, 0], [-0.44, 0.16, 0], [-0.32, 0.1, 0]], 7), 0.026, 7), PAINT.gold)
    } else {
      a.add(thrown(PLANTER, 22, 0.5), glaze)
      a.add(band(PLANTER.slice(0, 3), 0.12, 0.23, 0.01, 20), (_, f) => (f % 2 ? belt : PAINT.navy))
    }
    a.add(thrown([[0.27, 0.37], [0, 0.4]], 14), PAINT.bark)
    const top = a.within({ at: [0, 0.38, 0] })
    if (kind === 0) {
      for (let i = 0; i < 15; i++) {
        const out = i < 7 ? 1.08 : i < 12 ? 0.66 : 0.24
        const p = top.within({ turn: [0, i * 2.399, 0] })
        p.add(blade(rng.range(0.56, 0.7), 0.2, 0.12, 0.42, 6), i % 3 ? PAINT.jade : PAINT.moss, CLOTH, { at: [0, 0, 0.05], turn: [out, 0, 0] })
      }
      top.add(tube(curve([[0, 0, 0], [0.02, 0.6, 0], [0.09, 1.12, 0.02]], 6), 0.022, 6), PAINT.moss)
      for (let i = 0; i < 6; i++) top.add(new THREE.SphereGeometry(0.075 - i * 0.006, 8, 6), i % 2 ? PAINT.gold : PAINT.coral, FLAT, { at: [0.03 + i * 0.012 + (i % 2 ? 0.06 : -0.05), 0.68 + i * 0.095, i % 3 ? 0.03 : -0.03] })
    } else if (kind === 1) {
      // Every leaf is a hand of five broad lobes on a long stalk.
      const lobes = 5
      const leaf = Array.from({ length: lobes * 4 + 1 }, (_, i) => {
        const t = -0.42 + (i / (lobes * 4)) * (Math.PI + 0.84)
        const r = 0.36 * (0.7 + 0.3 * Math.abs(Math.sin((i / 4) * Math.PI)))
        return [Math.cos(t) * r, 0.05 + Math.sin(t) * r] as const
      })
      for (let i = 0; i < 6; i++) {
        const long = [0.98, 0.5, 0.8, 0.42, 0.72, 0.56][i] as number
        const reach = 0.2 + (1 - long) * 0.62
        const p = top.within({ turn: [0, i * 1.05 + rng.range(-0.15, 0.15), 0] })
        p.add(tube(curve([[0, 0, 0.03], [0, long * 0.6, reach * 0.3], [0, long, reach]], 6), (t) => 0.032 - 0.012 * t, 6), PAINT.moss)
        p.add(plate([[0, -0.05], ...leaf], 0.025), i === 3 ? PAINT.gold : i % 2 ? PAINT.jade : PAINT.leaf, FLAT, { at: [0, long, reach], turn: [0.5, 0, rng.range(-0.15, 0.15)] })
      }
    } else {
      const ear = (at: Vec, turn: Vec, size: number, tint: string): void => {
        const p = top.within({ at, turn, size })
        p.add(pillow(0.38, 0.5, 0.13, 0.05, undefined, 14), tint, FLAT, { at: [0, 0.24, 0] })
        for (const t of [-0.6, 0.15, 0.75]) p.add(pillow(0.085, 0.13, 0.085, 0, undefined, 7), t > 0.5 ? PAINT.gold : PAINT.coral, FLAT, { at: [Math.sin(t) * 0.18, 0.25 + Math.cos(t) * 0.25, 0], turn: [0, 0, -t] })
      }
      ear([0, -0.02, 0], [0, 0.3, 0.05], 1.15, PAINT.jade)
      ear([-0.13, 0.44, 0.03], [0.1, -0.35, 0.42], 0.9, PAINT.moss)
      ear([0.15, 0.4, -0.02], [-0.1, 0.8, -0.5], 0.82, PAINT.jade)
      ear([-0.02, 0.5, -0.04], [0, 0.1, -0.04], 0.78, PAINT.leaf)
      ear([0.2, 0.02, 0.1], [0.3, 0.9, -0.9], 0.7, PAINT.moss)
    }
  })
}

/** The night cloth hangs in the shade of the cage; full hatching would hide the bars before it. */
const NIGHTCLOTH: Finish = { ...CLOTH, hatch: 0.3 }

/** A cage with its night cloth thrown back and its door open. The bird has not gone far. */
export function birdcage({ color = PAINT.gold, trim = PAINT.turquoise, bird = PAINT.coral }: { color?: string; trim?: string; bird?: string } = {}): Prop {
  return still('birdcage', { color, trim, bird }, [{ x: 0, z: 0, radius: 0.38, top: 1.1 }], (whole) => {
    const a = whole.fine()
    const r = 0.36
    a.add(thrown([[0, 0.05], [0.36, 0.05], [0.43, 0.08], [0.43, 0.15], [0.37, 0.18], [0, 0.18]], 22, 0.5), trim)
    for (let i = 0; i < 3; i++) a.add(new THREE.SphereGeometry(0.065, 8, 5), color, FLAT, { at: [Math.sin(i * 2.094) * 0.3, 0.04, Math.cos(i * 2.094) * 0.3] })
    // Six bars on the open side; the widest gap is the doorway.
    for (const t of [-1.6, -1.05, -0.24, 0.36, 0.96, 1.6]) {
      const [s, c] = [Math.sin(t), Math.cos(t)]
      a.add(tube(curve([[s * r, 0.16, c * r], [s * r, 0.44, c * r], [s * r * 0.97, 0.68, c * r * 0.97], [s * r * 0.68, 0.94, c * r * 0.68], [s * 0.03, 1.06, c * 0.03]], 8), 0.03, 6), color)
    }
    a.add(hoop(r * 0.99, 0.03, 5, 22), color, FLAT, { at: [0, 0.64, 0] })
    a.add(thrown([[0.13, 1.02], [0.1, 1.1], [0.04, 1.13], [0, 1.13]], 16), trim)
    a.add(hoop(0.07, 0.024, 6, 16), color, FLAT, { at: [0, 1.2, 0], turn: [Math.PI / 2, 0, 0] })
    // The cloth hangs over the back; its edges fall in folds.
    const fall = [[0.06, 1.12], [0.27, 1.0], [0.38, 0.78], [0.42, 0.52], [0.46, 0.16]] as const
    a.add(
      surface(
        (u, v) => {
          const k = Math.min(3, Math.floor(v * 4))
          const [low, high] = [fall[k] as readonly [number, number], fall[k + 1] as readonly [number, number]]
          const f = v * 4 - k
          const t = Math.PI + (0.5 - u) * Math.PI * (0.9 + 0.1 * Math.sin(v * 5))
          const out = low[0] + (high[0] - low[0]) * f + 0.03 + 0.024 * v * Math.sin(u * Math.PI * 7)
          return [Math.sin(t) * out, low[1] + (high[1] - low[1]) * f + 0.03 * v * Math.cos(u * Math.PI * 4), Math.cos(t) * out]
        },
        20,
        8,
      ),
      (_, f) => (cellOf(f, 20)[1] >= 6 ? PAINT.plum : PAINT.cream),
      NIGHTCLOTH,
    )
    // One arched door, swung wide.
    const door = a.within({ at: [Math.sin(-1.05) * r, 0, Math.cos(-1.05) * r], turn: [0, -2.5, 0] })
    door.add(tube(curve([[0, 0.2, 0], [0, 0.44, 0], [0.14, 0.6, 0], [0.28, 0.44, 0], [0.28, 0.2, 0]], 12), 0.024, 6), PAINT.crimson)
    door.add(rod([0, 0.2, 0], [0.28, 0.2, 0], 0.024), PAINT.crimson)
    door.add(rod([0.14, 0.2, 0], [0.14, 0.58, 0], 0.022), PAINT.crimson)
    a.add(rod([-0.33, 0.42, 0.02], [0.33, 0.42, 0.02], 0.026), PAINT.bark)
    const perched = a.within({ at: [0.03, 1.24, 0], turn: [0, 0.75, 0], size: 1.3 })
    perched.add(pillow(0.2, 0.22, 0.31, 0.05, undefined, 14), bird, FLAT, { at: [0, 0.12, 0], turn: [-0.45, 0, 0] })
    perched.add(new THREE.SphereGeometry(0.095, 14, 9), bird, FLAT, { at: [0, 0.28, 0.09] })
    perched.add(new THREE.ConeGeometry(0.036, 0.12, 8).rotateX(Math.PI / 2), PAINT.gold, FLAT, { at: [0, 0.27, 0.22] })
    for (const s of [-1, 1]) {
      perched.add(new THREE.SphereGeometry(0.021, 6, 4), PAINT.night, FLAT, { at: [s * 0.078, 0.305, 0.13] })
      perched.add(pillow(0.05, 0.13, 0.27, 0.05, undefined, 8), PAINT.crimson, FLAT, { at: [s * 0.095, 0.12, -0.03], turn: [-0.6, 0, 0] })
    }
    perched.add(plate([[-0.035, 0], [0.035, 0], [0.06, 0.26], [0, 0.31], [-0.06, 0.26]], 0.025), PAINT.lemon, FLAT, { at: [0, 0.06, -0.13], turn: [-2.35, 0, 0] })
    perched.add(new THREE.ConeGeometry(0.036, 0.13, 7), PAINT.lemon, FLAT, { at: [0, 0.4, 0.05], turn: [-0.55, 0, 0] })
  })
}

/** Somebody's satchel, dropped in a hurry: letter, flask and lunch have rolled out of it. */
export function lostBag({ color = PAINT.crimson, trim = PAINT.gold }: { color?: string; trim?: string } = {}): Prop {
  return still('lostBag', { color, trim }, [], (a) => {
    const bag = a.within({ at: [0, 0.24, -0.1], turn: [-0.42, 0.12, 0.08] })
    bag.add(pillow(0.8, 0.54, 0.34, 0.75), color, CLOTH)
    bag.add(pillow(0.66, 0.1, 0.2, 0.4), PAINT.night, CLOTH, { at: [0, 0.25, 0.03] })
    // The flap is thrown back, its emblem to the sky.
    bag.add(
      surface(
        (u, v) => {
          const round = 1 - 0.32 * Math.pow(v, 3)
          return [(0.5 - u) * 0.76 * round, 0.25 + 0.16 * Math.sin(v * 2.2) - 0.3 * v * v, -0.13 - 0.44 * v]
        },
        8,
        7,
      ),
      (_, f) => {
        const [column, row] = cellOf(f, 8)
        return column === 0 || column === 7 || row === 6 ? trim : color
      },
      CLOTH,
    )
    for (const s of [-1, 1]) bag.add(board(0.075, 0.5, 0.03, 0.006), PAINT.bark, FLAT, { at: [s * 0.22, -0.02, 0.17] })
    for (const s of [-1, 1]) bag.add(board(0.12, 0.09, 0.04, 0.004), trim, FLAT, { at: [s * 0.22, 0.02, 0.19] })
    bag.add(emblemFace('shell', 0.3), trim, FLAT, { at: [0, -0.03, 0.183] })
    a.add(tube(curve([[-0.34, 0.36, -0.1], [-0.56, 0.2, 0.02], [-0.62, 0.035, 0.22], [-0.36, 0.03, 0.5], [0.02, 0.03, 0.44], [0.3, 0.03, 0.62], [0.62, 0.03, 0.46], [0.6, 0.03, 0.12], [0.4, 0.28, -0.12]], 34), 0.03, 6), PAINT.bark)
    const letter = a.within({ at: [-0.18, 0.045, 0.72], turn: [0.06, 0.5, 0.04] })
    letter.add(board(0.44, 0.02, 0.3, 0.004), PAINT.bone)
    letter.add(plate([[-0.21, 0.14], [0, -0.03], [0.21, 0.14]], 0.012).rotateX(-Math.PI / 2), PAINT.cream, FLAT, { at: [0, 0.014, 0], turn: [0, 0, 0] })
    letter.add(new THREE.CylinderGeometry(0.052, 0.052, 0.025, 12), PAINT.crimson, FLAT, { at: [0, 0.025, 0.02] })
    pot(a, { at: [0.36, 0.1, 0.86], turn: [0, 0.7, Math.PI / 2 - 0.12] }, 'flask', 0.4, PAINT.turquoise, PAINT.cream)
    fruit(a, 'pomegranate', [0.62, 0, 0.72], 0.085, 16)
    fruit(a, 'orange', [-0.62, 0, 0.62], 0.08, 16)
  })
}

const SKIN: ReadonlyArray<readonly [number, number]> = [[0, -0.02], [0.2, -0.02], [0.3, 0.05], [0.335, 0.17], [0.31, 0.3], [0.22, 0.43], [0.12, 0.53], [0.075, 0.6], [0.066, 0.7]]

/** Two days of water: a fat skin that slumps where it is put down, its neck drooping to one side. The wave says what is in it. */
export function waterskin({ color = PAINT.ochre, trim = PAINT.crimson }: { color?: string; trim?: string } = {}): Prop {
  return still('waterskin', { color, trim }, [], (a) => {
    const slump = (p: THREE.Vector3): void => {
      const up = Math.max(0, p.y - 0.36) / 0.34
      p.x = p.x * 1.1 + 0.2 * up * up
      p.y -= 0.06 * up * up
      p.z *= 0.86
    }
    a.add(thrown(SKIN, 24, 1.1, slump), color, CLOTH)
    a.add(wrapped(emblemFace('wave', 0.36), SKIN, 0.2, -0.08, slump), PAINT.turquoise, CLOTH)
    const neck = a.within({ at: [0.2, 0.64, 0], turn: [0, 0, -1.05] })
    neck.add(hoop(0.082, 0.032, 7, 16), trim, FLAT, { at: [0, -0.03, 0] })
    neck.add(thrown([[0.07, -0.02], [0.052, 0.06], [0.05, 0.13], [0.078, 0.16], [0.078, 0.19], [0, 0.19]], 16), PAINT.bone)
    neck.add(new THREE.CylinderGeometry(0.045, 0.038, 0.09, 10), PAINT.gold, FLAT, { at: [0, 0.22, 0] })
    // The strap runs from the neck to a ring on the shoulder and lies in a loop between them.
    a.add(tube(curve([[0.13, 0.6, 0.06], [0.28, 0.5, 0.2], [0.46, 0.2, 0.26], [0.5, 0.025, 0.42], [0.2, 0.025, 0.58], [0.02, 0.025, 0.46], [-0.26, 0.025, 0.6], [-0.5, 0.05, 0.36], [-0.46, 0.22, 0.12], [-0.34, 0.33, 0.04]], 36), 0.024, 6), trim)
    a.add(hoop(0.05, 0.02, 6, 12), PAINT.gold, FLAT, { at: [-0.33, 0.34, 0.03], turn: [Math.PI / 2, 0, 0.5] })
  })
}

/** Sealed tube in which letters travel; it lies along x and is as light as it looks. */
export function letterCase({ color = PAINT.turquoise, trim = PAINT.gold }: { color?: string; trim?: string } = {}): Prop {
  return still('letterCase', { color, trim }, [], (a) => {
    const r = 0.085
    const p = a.within({ at: [0, r + 0.012, 0], turn: [0, 0, -Math.PI / 2] })
    p.add(new THREE.CylinderGeometry(r, r, 0.5, 18), color)
    // A ribbon of paint winds around the tube.
    p.add(
      surface(
        (u, v) => {
          const t = v * Math.PI * 3.2
          return [Math.sin(t) * (r + 0.004), -0.2 + v * 0.34 + u * 0.075, Math.cos(t) * (r + 0.004)]
        },
        1,
        34,
      ),
      PAINT.cream,
      CLOTH,
    )
    for (const s of [-1, 1]) {
      p.add(thrown([[r + 0.012, -0.045], [r + 0.018, 0.0], [r + 0.012, 0.045], [r * 0.6, 0.085], [0, 0.09]], 18, 0.5), trim, FLAT, { at: [0, s * 0.245, 0], turn: [s > 0 ? 0 : Math.PI, 0, 0] })
      p.add(new THREE.SphereGeometry(0.03, 9, 7), PAINT.crimson, FLAT, { at: [0, s * 0.345, 0] })
    }
    // Seal and cord across the lid.
    a.add(new THREE.CylinderGeometry(0.058, 0.064, 0.03, 14), PAINT.crimson, FLAT, { at: [0.15, r * 2 + 0.02, 0] })
    a.add(emblemFace('feather', 0.08).rotateX(-Math.PI / 2), PAINT.rose, FLAT, { at: [0.15, r * 2 + 0.037, 0] })
    a.add(tube(curve([[-0.21, 0.09, r], [-0.24, 0.02, 0.2], [0, 0.014, 0.28], [0.24, 0.02, 0.2], [0.21, 0.09, r]], 14), 0.014, 5), PAINT.bark)
  })
}

/** A sand skiff that did not get home. It slid stern first into the dune, and now it looks like a beast: an eye on the bow, bare ribs behind it. */
export function wreckedSkiff({ seed = 1 }: { seed?: number } = {}): Prop {
  const rng = createRng(seed)
  const paintwork = rng.pick([PAINT.turquoise, PAINT.coral, PAINT.gold, PAINT.azure])
  const canvas = rng.pick([PAINT.cream, PAINT.rose, PAINT.lemon])
  const stripe = rng.pick([PAINT.crimson, PAINT.plum, PAINT.navy])
  const roll = rng.range(0.16, 0.26)
  const rise = rng.range(0.2, 0.26)
  const solids: LocalSolid[] = [
    { x: 0, z: 2.0, half: [0.24, 0.4], top: 1.3 },
    { x: -0.05, z: 0.8, half: [0.58, 0.8], top: 0.95 },
    { x: 0, z: -1.4, half: [0.5, 1.4], top: 0.5 },
  ]
  return still('wreckedSkiff', { seed }, solids, (a) => {
    const boat = a.within({ at: [0, -0.14, 0.1], turn: [-rise, 0, roll] })
    const planks: Finish = { pattern: 'plank', scale: 0.18 }
    const bow = [
      { z: 0.1, w: 0.58, top: 0.56, bottom: 0.0 },
      { z: 0.9, w: 0.54, top: 0.6, bottom: 0.05 },
      { z: 1.65, w: 0.36, top: 0.72, bottom: 0.22 },
      { z: 2.2, w: 0.16, top: 0.94, bottom: 0.56 },
      { z: 2.55, w: 0.045, top: 1.24, bottom: 1.1 },
    ]
    const rail = (s: { z: number; w: number; top: number; bottom: number }): { z: number; w: number; top: number; bottom: number } => ({ z: s.z, w: s.w + 0.03, bottom: s.top - 0.1, top: s.top + 0.03 })
    boat.add(hull(bow), paintwork, planks)
    boat.add(hull(bow.map(rail)), PAINT.cream)
    boat.add(new THREE.SphereGeometry(0.1, 14, 9), PAINT.gold, FLAT, { at: [0, 1.28, 2.6] })
    for (const s of [-1, 1]) {
      const eye = boat.within({ at: [s * 0.315, 0.53, 1.78], turn: [0, s * (Math.PI / 2 - 0.36), 0] })
      eye.add(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 20).rotateX(Math.PI / 2), PAINT.bone)
      eye.add(new THREE.CylinderGeometry(0.072, 0.072, 0.08, 14).rotateX(Math.PI / 2), PAINT.night)
    }
    // The planks end raggedly where the hull broke.
    boat.add(board(0.96, 0.4, 0.05), PAINT.bark, FLAT, { at: [0, 0.3, 0.08] })
    for (const [i, [x, y]] of ([[-0.5, 0.42], [-0.44, 0.16], [0.47, 0.44], [0.5, 0.2]] as const).entries()) boat.add(board(0.06, 0.2, 0.5 + (i % 3) * 0.28, 0.02), paintwork, planks, { at: [x, y, -0.12 - (i % 3) * 0.12], turn: [0, 0.05 * (i - 1.5), 0] })
    // Bare ribs, a keel, and one rail that still ties them to the stern.
    for (let i = 0; i < 5; i++) {
      const z = -0.32 - i * 0.4
      const w = 0.6 - i * 0.045
      for (const s of [-1, 1]) {
        const h = (0.98 - i * 0.05) * (s > 0 ? 0.84 : 1) * rng.range(0.92, 1.06)
        boat.add(tube(curve([[0, 0.02, z], [s * w * 0.72, 0.1, z], [s * w, 0.45, z], [s * w * 0.94, h, z - 0.04]], 9), (t) => 0.062 - 0.024 * t, 7), PAINT.bone)
      }
    }
    boat.add(tube([[0, 0.02, 0.2], [0, 0.0, -1.2], [0, 0.06, -2.3]], 0.075, 7), PAINT.bark)
    boat.add(tube(curve([[-0.62, 0.68, 0.1], [-0.63, 0.84, -0.9], [-0.5, 0.96, -1.9], [-0.3, 1.08, -2.45]], 10), 0.045, 6), PAINT.cream)
    const stern = [
      { z: -2.75, w: 0.3, top: 1.16, bottom: 0.62 },
      { z: -2.4, w: 0.42, top: 1.06, bottom: 0.3 },
      { z: -2.05, w: 0.46, top: 0.96, bottom: 0.12 },
    ]
    boat.add(hull(stern), paintwork, planks)
    boat.add(hull(stern.map(rail)), PAINT.cream)
    // The mast still leans over it all, with what the wind has left of the sail.
    a.add(rod([0.02, 0.1, -0.35], [-0.72, 3.15, -0.85], 0.075, 0.05), PAINT.bark)
    a.add(new THREE.SphereGeometry(0.085, 12, 8), PAINT.gold, FLAT, { at: [-0.74, 3.2, -0.86] })
    const [low, high] = [[-1.75, 2.1, -0.35], [0.75, 2.95, -1.05]] as const
    a.add(rod(low, high, 0.05, 0.04), PAINT.wood)
    a.add(hoop(0.09, 0.034, 6, 14), PAINT.crimson, FLAT, { at: [-0.6, 2.55, -0.7], turn: [0.3, 0, 0.3] })
    a.add(
      surface(
        (u, v) => {
          // Torn into four tongues, the longest at the low end.
          const drop = (1.5 - 0.75 * u) * (0.62 + 0.38 * Math.abs(Math.sin(u * Math.PI * 4 + 0.5)))
          const at = low.map((from, k) => from + ((high[k] as number) - from) * (0.03 + 0.94 * u)) as [number, number, number]
          return [at[0] + 0.05 * v, at[1] - 0.03 - v * drop, at[2] + 0.07 + 0.1 * Math.sin(v * 3 + u * 7) * v + 0.14 * v]
        },
        24,
        8,
      ),
      (_, f) => {
        const [column, row] = cellOf(f, 24)
        if (column >= 5 && column < 8 && row >= 2 && row < 5) return PAINT.turquoise
        return Math.floor(column / 4) % 2 ? stripe : canvas
      },
      CANVAS,
    )
    // One runner lies where it came off.
    const runner = hull([{ z: -1.5, w: 0.05, top: 0.13, bottom: 0.03 }, { z: -1.2, w: 0.1, top: 0.14, bottom: 0 }, { z: 0.7, w: 0.11, top: 0.14, bottom: 0 }, { z: 1.2, w: 0.1, top: 0.18, bottom: 0.05 }, { z: 1.55, w: 0.08, top: 0.3, bottom: 0.19 }, { z: 1.85, w: 0.04, top: 0.52, bottom: 0.44 }], 8)
    a.add(runner, PAINT.crimson, FLAT, { at: [1.3, -0.05, 0.3], turn: [-0.03, -0.2, 0.08] })
    if (rng.chance(0.5)) pot(a, { at: [-1.25, 0.12, 0.6], turn: [0.1, 0.8, 1.35] }, 'round', 0.42, PAINT.terracotta, PAINT.bone)
    else a.add(stone(seed + 3, 0.5, 0.34, 0.44), PAINT.clay, FLAT, { at: [-1.2, 0.04, 0.6] })
  })
}
