import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { hull } from '@/engine/kit/shapes'
import { CANVAS, CLOTH, FLAT, still, wall, type Vec } from './craft'
import { emblemFace } from './emblem'
import { band, blade, board, cellOf, curve, feather, hoop, pillow, plate, radiusAt, rod, stone, surface, thrown, tube } from './forms'
import { fruit, pot } from './goods'

const PLANTER: ReadonlyArray<readonly [number, number]> = [[0.19, 0], [0.21, 0.02], [0.29, 0.32], [0.33, 0.34], [0.33, 0.42], [0.28, 0.42], [0.27, 0.36], [0, 0.36]]
const KETTLE: ReadonlyArray<readonly [number, number]> = [[0.2, 0], [0.3, 0.06], [0.35, 0.2], [0.31, 0.34], [0.25, 0.4], [0.27, 0.43], [0.23, 0.43], [0.22, 0.37], [0, 0.37]]

/** Something green in whatever was at hand: an agave in flower, a fan palm, or a pile of cactus ears. Neighbouring seeds differ in kind. */
export function plantPot({ seed = 1 }: { seed?: number } = {}): Prop {
  const kind = Math.abs(Math.round(seed)) % 3
  return still('plantPot', { seed }, [{ x: 0, z: 0, radius: 0.32, top: 0.42 }], (a) => {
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
      const fronds = 8
      const fan = Array.from({ length: fronds * 2 + 1 }, (_, i) => {
        const t = -0.55 + (i / (fronds * 2)) * (Math.PI + 1.1)
        const r = i % 2 ? 0.38 : 0.25
        return [Math.cos(t) * r, 0.05 + Math.sin(t) * r] as const
      })
      for (let i = 0; i < 6; i++) {
        const long = rng.range(0.55, 1.0)
        const p = top.within({ turn: [0, i * 1.05 + rng.range(-0.2, 0.2), 0] })
        const reach = 0.16 + (1 - long) * 0.75
        p.add(tube(curve([[0, 0, 0.03], [0, long * 0.6, reach * 0.35], [0, long, reach]], 6), 0.02, 6), PAINT.moss)
        p.add(plate([[0, -0.04], ...fan], 0.02), i === 4 ? PAINT.gold : i % 2 ? PAINT.jade : PAINT.leaf, FLAT, { at: [0, long, reach], turn: [0.55, 0, rng.range(-0.2, 0.2)] })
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

/** A cage with its night cloth thrown back and its door open. The bird has not gone far. */
export function birdcage({ color = PAINT.gold, trim = PAINT.turquoise, bird = PAINT.coral }: { color?: string; trim?: string; bird?: string } = {}): Prop {
  return still('birdcage', { color, trim, bird }, [{ x: 0, z: 0, radius: 0.32, top: 0.95 }], (a) => {
    const r = 0.31
    a.add(thrown([[0, 0.05], [0.29, 0.05], [0.35, 0.08], [0.35, 0.13], [0.3, 0.15], [0, 0.15]], 24, 0.5), trim)
    for (let i = 0; i < 3; i++) a.add(new THREE.SphereGeometry(0.055, 10, 7), color, FLAT, { at: [Math.sin(i * 2.094) * 0.24, 0.035, Math.cos(i * 2.094) * 0.24] })
    for (const t of [-1.6, -1.1, -0.6, 0.34, 0.88, 1.42]) {
      const [s, c] = [Math.sin(t), Math.cos(t)]
      a.add(tube(curve([[s * r, 0.13, c * r], [s * r, 0.36, c * r], [s * r * 0.97, 0.56, c * r * 0.97], [s * r * 0.68, 0.76, c * r * 0.68], [s * 0.03, 0.86, c * 0.03]], 8), 0.018, 6), color)
    }
    a.add(hoop(r * 0.99, 0.02, 6, 26), color, FLAT, { at: [0, 0.5, 0] })
    a.add(thrown([[0.1, 0.84], [0.08, 0.9], [0.03, 0.92], [0, 0.92]], 14), color)
    a.add(hoop(0.06, 0.02, 6, 16), color, FLAT, { at: [0, 0.965, 0], turn: [Math.PI / 2, 0, 0] })
    // The cloth hangs over the back; its edges fall in folds.
    const fall = [[0.04, 0.9], [0.2, 0.82], [0.31, 0.64], [0.345, 0.44], [0.38, 0.13]] as const
    a.add(
      surface(
        (u, v) => {
          const k = Math.min(3, Math.floor(v * 4))
          const [low, high] = [fall[k] as readonly [number, number], fall[k + 1] as readonly [number, number]]
          const f = v * 4 - k
          const t = Math.PI + (0.5 - u) * Math.PI * (1.02 + 0.12 * Math.sin(v * 5))
          const out = low[0] + (high[0] - low[0]) * f + 0.022 * v * Math.sin(u * Math.PI * 9)
          return [Math.sin(t) * out, low[1] + (high[1] - low[1]) * f + 0.03 * v * Math.cos(u * Math.PI * 4), Math.cos(t) * out]
        },
        20,
        8,
      ),
      (_, f) => (cellOf(f, 20)[1] === 7 ? trim : PAINT.cream),
      CLOTH,
    )
    const door = a.within({ at: [-0.17, 0, r * 0.86], turn: [0, -2.0, 0] })
    for (const [x, y, w, h] of [[0.11, 0.18, 0.24, 0.032], [0.11, 0.46, 0.24, 0.032], [0.0, 0.32, 0.032, 0.31], [0.22, 0.32, 0.032, 0.31], [0.11, 0.32, 0.026, 0.27]] as const) door.add(board(w, h, 0.03, 0.002), PAINT.crimson, FLAT, { at: [x, y, 0] })
    a.add(rod([-0.27, 0.36, 0.02], [0.27, 0.36, 0.02], 0.02), PAINT.bark)
    const perched = a.within({ at: [0.05, 0.995, 0], turn: [0, 0.7, 0] })
    perched.add(pillow(0.19, 0.21, 0.28, 0.05, undefined, 14), bird, FLAT, { at: [0, 0.12, 0], turn: [-0.35, 0, 0] })
    perched.add(new THREE.SphereGeometry(0.085, 12, 8), bird, FLAT, { at: [0, 0.26, 0.08] })
    perched.add(new THREE.ConeGeometry(0.032, 0.1, 7).rotateX(Math.PI / 2), PAINT.gold, FLAT, { at: [0, 0.25, 0.19] })
    for (const s of [-1, 1]) {
      perched.add(new THREE.SphereGeometry(0.018, 7, 5), PAINT.night, FLAT, { at: [s * 0.07, 0.28, 0.115] })
      perched.add(blade(0.26, 0.13, 0.1, 0.2, 4), PAINT.navy, CLOTH, { at: [s * 0.095, 0.2, 0.03], turn: [-2.2, 0, s * 0.12] })
    }
    perched.add(feather(0.32, 0.09, 0), PAINT.lemon, CLOTH, { at: [0, 0.1, -0.09], turn: [-1.9, 0, 0] })
    perched.add(blade(0.13, 0.07, 0.4, 0.1, 3), PAINT.lemon, CLOTH, { at: [0, 0.33, 0.07], turn: [-0.4, 0, 0] })
  })
}

/** Somebody's satchel, dropped in a hurry: letter, flask and lunch have rolled out of it. */
export function lostBag({ color = PAINT.crimson, trim = PAINT.gold }: { color?: string; trim?: string } = {}): Prop {
  return still('lostBag', { color, trim }, [{ x: 0, z: -0.08, half: [0.4, 0.24], top: 0.42 }], (a) => {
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

/** Two days of water in a skin that sits like a sleeping bird: its neck is the spout. */
export function waterskin({ color = PAINT.ochre, trim = PAINT.crimson }: { color?: string; trim?: string } = {}): Prop {
  return still('waterskin', { color, trim }, [{ x: -0.04, z: 0, radius: 0.24, top: 0.36 }], (a) => {
    // From the pinched tail over the full belly to the neck, sagging where it touches the ground.
    const spine = curve([[-0.44, 0.3, 0], [-0.32, 0.2, 0], [-0.08, 0.17, 0], [0.16, 0.2, 0], [0.29, 0.36, 0], [0.29, 0.5, 0]], 26)
    const girth = [[0, 0.03], [0.1, 0.085], [0.24, 0.17], [0.42, 0.215], [0.58, 0.19], [0.72, 0.105], [0.84, 0.06], [1, 0.05]] as const
    const body = tube(spine, (t) => radiusAt(girth.map(([at, r]) => [r, at] as const), t), 18)
    const position = body.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < position.count; i++) if (position.getY(i) < 0.05) position.setXYZ(i, position.getX(i), 0.012 + (position.getY(i) + 0.05) * 0.2, position.getZ(i) * 1.1)
    body.computeVertexNormals()
    a.add(body, color)
    a.add(tube(curve([[0.29, 0.48, 0], [0.31, 0.58, 0], [0.38, 0.65, 0], [0.47, 0.65, 0]], 9), (t) => 0.05 - 0.014 * t, 10), PAINT.bone)
    a.add(new THREE.CylinderGeometry(0.034, 0.044, 0.07, 10).rotateZ(Math.PI / 2), PAINT.gold, FLAT, { at: [0.5, 0.65, 0] })
    for (const [x, y, tilt] of [[0.29, 0.49, 0], [-0.41, 0.28, 0.9]] as const) a.add(hoop(0.052, 0.024, 6, 14), trim, FLAT, { at: [x, y, 0], turn: [0, 0, tilt] })
    // The tail end is left long, like feathers.
    for (const [i, tint] of [color, trim, color].entries()) a.add(blade(0.2, 0.09, 0.25, 0.1, 3), tint, CLOTH, { at: [-0.43, 0.29, (i - 1) * 0.02], turn: [(i - 1) * 0.35, 0, 0.95 + i * 0.1] })
    // A wing-shaped patch where it once leaked.
    for (const s of [-1, 1]) {
      a.add(
        surface(
          (u, v) => {
            const t = -0.62 + u * 1.24
            const x = -0.2 + v * 0.3
            const wide = Math.sin(Math.PI * Math.min(1, 0.22 + v * 0.78))
            const y = 0.2 + t * 0.15 * wide - 0.05 * v
            return [x, y, s * (Math.sqrt(Math.max(0.0004, 0.052 - (y - 0.18) ** 2 - 0.24 * (x + 0.03) ** 2)) + 0.006)]
          },
          6,
          6,
        ),
        PAINT.turquoise,
        CLOTH,
      )
    }
    a.add(tube(curve([[-0.38, 0.27, 0.03], [-0.52, 0.1, 0.18], [-0.34, 0.026, 0.4], [0.04, 0.026, 0.42], [0.38, 0.026, 0.34], [0.44, 0.2, 0.14], [0.31, 0.47, 0.05]], 30), 0.022, 6), PAINT.bark)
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

/** A sand skiff that did not get home: the ribs stand out of the dune like those of an animal, and somebody planted one runner as a sign. */
export function wreckedSkiff({ seed = 1 }: { seed?: number } = {}): Prop {
  const rng = createRng(seed)
  const paintwork = rng.pick([PAINT.turquoise, PAINT.coral, PAINT.gold, PAINT.azure])
  const canvas = rng.pick([PAINT.cream, PAINT.rose, PAINT.lemon])
  const stripe = rng.pick([PAINT.crimson, PAINT.plum, PAINT.navy])
  const roll = rng.range(0.26, 0.42)
  const rise = rng.range(0.2, 0.3)
  const solids = [
    { x: 0.05, z: 1.0, half: [0.55, 1.1] as const, top: 0.85, walkable: true },
    { x: 0, z: -0.75, half: [0.55, 0.62] as const, top: 0.5 },
    { x: 0.25, z: -2.05, half: [0.5, 0.6] as const, yaw: 0.5, top: 0.42, walkable: true },
    { x: 1.45, z: -0.5, radius: 0.14, top: 2.1 },
    wall([-0.25, 0.6], [-2.3, -0.1], 0.3, 0.7),
  ]
  return still('wreckedSkiff', { seed }, solids, (a) => {
    const bow = a.within({ at: [0, -0.02, 0.1], turn: [-rise, 0.06, roll] })
    const sections = [
      { z: 0, w: 0.46, top: 0.46, bottom: 0.1 },
      { z: 0.8, w: 0.42, top: 0.48, bottom: 0.13 },
      { z: 1.55, w: 0.27, top: 0.56, bottom: 0.24 },
      { z: 2.05, w: 0.12, top: 0.76, bottom: 0.5 },
      { z: 2.35, w: 0.035, top: 1.02, bottom: 0.92 },
    ]
    bow.add(hull(sections), paintwork, { pattern: 'plank', scale: 0.15 })
    bow.add(hull(sections.map((s) => ({ ...s, w: s.w + 0.02, bottom: s.top - 0.09, top: s.top + 0.02 }))), PAINT.cream)
    bow.add(board(0.74, 0.27, 0.04), PAINT.night, FLAT, { at: [0, 0.28, -0.03] })
    for (const [i, x] of [-0.36, -0.12, 0.14, 0.36].entries()) bow.add(board(0.2, 0.06, 0.5 + (i % 3) * 0.2, 0.02), i % 2 ? PAINT.wood : paintwork, FLAT, { at: [x, 0.42 - (i % 2) * 0.27, -0.12 - (i % 3) * 0.08], turn: [0.05 * (i - 1), 0.04 * (i - 2), 0] })
    bow.add(new THREE.SphereGeometry(0.075, 12, 8), PAINT.gold, FLAT, { at: [0, 1.04, 2.4] })
    // One runner still holds on.
    const runner = (): THREE.BufferGeometry => hull([{ z: -1.2, w: 0.03, top: 0.2, bottom: 0.15 }, { z: -0.9, w: 0.07, top: 0.13, bottom: 0.02 }, { z: 0.5, w: 0.08, top: 0.12, bottom: 0 }, { z: 1.2, w: 0.07, top: 0.16, bottom: 0.05 }, { z: 1.65, w: 0.03, top: 0.44, bottom: 0.38 }], 8)
    bow.add(runner(), PAINT.gold, FLAT, { at: [0.95, 0, 0.6] })
    for (const z of [0.1, 1.05]) bow.add(tube(curve([[0.3, 0.36, z], [0.66, 0.38, z], [0.95, 0.1, z]], 6), 0.034, 7), PAINT.bark)
    // Ribs behind the break.
    for (let i = 0; i < 4; i++) {
      const w = 0.52 - i * 0.035
      const lean = rng.range(-0.12, 0.12)
      for (const s of [-1, 1]) {
        const h = (0.86 - i * 0.12) * (s > 0 ? 1 : 0.78) * rng.range(0.85, 1.1)
        a.add(tube(curve([[s * w * 0.5, -0.4, -0.28 - i * 0.36], [s * w * 1.05, 0.0, -0.3 - i * 0.36], [s * w * 1.12, h * 0.55, -0.32 - i * 0.36 + lean * 0.4], [s * w * 0.74, h, -0.34 - i * 0.36 + lean]], 9), (t) => 0.056 - 0.026 * t, 7), PAINT.bone)
      }
    }
    a.add(tube([[0, 0.02, 0.0], [0.02, -0.02, -1.2], [0.08, -0.12, -1.9]], 0.07, 7), PAINT.bark)
    // The stern lies apart, on its side.
    const stern = a.within({ at: [0.2, 0.0, -2.35], turn: [0.14, 0.5, -0.85] })
    stern.add(hull([{ z: -0.55, w: 0.05, top: 0.56, bottom: 0.46 }, { z: -0.3, w: 0.26, top: 0.44, bottom: 0.18 }, { z: 0.15, w: 0.38, top: 0.34, bottom: 0.03 }, { z: 0.75, w: 0.43, top: 0.32, bottom: 0 }]), paintwork, { pattern: 'plank', scale: 0.15 })
    stern.add(board(0.68, 0.24, 0.04), PAINT.night, FLAT, { at: [0, 0.16, 0.77] })
    stern.add(board(0.2, 0.05, 0.62, 0.02), PAINT.wood, FLAT, { at: [-0.18, 0.3, 0.95], turn: [0.06, 0.1, 0] })
    // The other runner stands upright in the sand, with a ribbon.
    a.add(runner(), PAINT.gold, FLAT, { at: [1.45, 0.72, -0.5], turn: [-Math.PI / 2 + 0.1, 0.2, 0.07] })
    a.add(hoop(0.1, 0.035, 6, 14), PAINT.crimson, FLAT, { at: [1.46, 1.62, -0.42] })
    for (const s of [0, 1]) a.add(surface((u, v) => [1.5 + v * (0.3 + s * 0.12) + u * 0.02, 1.62 - v * (0.42 - s * 0.16) + u * 0.09, -0.4 + s * 0.05 + 0.05 * Math.sin(v * 5 + s)], 1, 5), PAINT.crimson, CLOTH)
    // Mast and sail came down over the side.
    const [step, knee] = [[-0.12, 0.3, 0.55], [-0.34, 1.12, 0.42]] as const
    a.add(rod(step, knee, 0.055, 0.05), PAINT.bark)
    a.add(plate([[-0.05, 0], [0.05, 0], [0.035, 0.2], [0.005, 0.07], [-0.02, 0.16]], 0.06), PAINT.wood, FLAT, { at: [knee[0], knee[1] - 0.02, knee[2]], turn: [0, 0.3, 0.26] })
    const head: Vec = [-2.75, -0.05, -0.3]
    a.add(rod([-0.28, 0.98, 0.46], head, 0.048, 0.032), PAINT.bark)
    a.add(
      surface(
        (u, v) => {
          const x = -0.42 + (head[0] + 0.32) * u
          const y = 0.92 * (1 - u) + 0.04
          // Torn along the lower edge, deeper near the head.
          const rag = 0.8 + 0.2 * Math.abs(Math.sin(u * 11)) - 0.34 * Math.max(0, Math.sin(u * 5.2 - 0.6))
          const out = v * rag
          return [x + 0.12 * v, Math.max(0.035 + 0.05 * Math.sin(u * 14 + v * 5) * Math.sin(Math.PI * v), y * Math.pow(1 - out, 1.7)), 0.44 - 0.74 * u + 0.02 + 1.35 * out]
        },
        20,
        8,
      ),
      (_, f) => {
        const [column, row] = cellOf(f, 20)
        if (column >= 6 && column < 9 && row >= 3 && row < 6) return PAINT.turquoise
        return Math.floor(column / 4) % 2 ? stripe : canvas
      },
      CANVAS,
    )
    if (rng.chance(0.5)) pot(a, { at: [-1.0, 0.12, -1.15], turn: [0.1, 0.8, 1.35] }, 'round', 0.42, PAINT.terracotta, PAINT.bone)
    else a.add(stone(seed + 3, 0.5, 0.34, 0.44), PAINT.clay, FLAT, { at: [-0.95, 0.04, -1.2] })
  })
}
