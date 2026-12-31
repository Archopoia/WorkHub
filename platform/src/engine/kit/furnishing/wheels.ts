import * as THREE from 'three'
import type { EmblemId } from '@/data/emblems'
import { PAINT } from '@/engine/kit/paint'
import type { LocalSolid, Prop } from '@/engine/kit/prop'
import { coat, hat, type HatShape } from './clothes'
import { buildCrate, buildSack } from './containers'
import { CANVAS, CLOTH, FLAT, LIGHT, still, TIMBER, wall, type Assembly, type Fit, type Painter, type Vec } from './craft'
import { emblemFace } from './emblem'
import { board, cellOf, curve, feather, hoop, pillow, plate, rod, stone, sunburst, surface, thrown, tube } from './forms'
import { pot } from './goods'

/** A wheel whose spokes are the rays of a sun; its axle runs along x. */
function wheel(a: Assembly, fit: Fit, r: number, color: string, trim: string): void {
  const p = a.within(fit).within({ turn: [0, 0, -Math.PI / 2] })
  p.add(thrown([[r - 0.1, -0.055], [r, -0.055], [r, 0.055], [r - 0.1, 0.055], [r - 0.1, -0.055]], 26, 0.5), color)
  p.add(sunburst(r - 0.05, r * 0.3, 0.05).rotateX(Math.PI / 2), trim)
  p.add(new THREE.CylinderGeometry(r * 0.21, r * 0.21, 0.22, 14), color)
  p.add(new THREE.CylinderGeometry(r * 0.1, r * 0.13, 0.32, 10), PAINT.gold)
}

/** What a cart carries. */
export type CartLoad = 'sacks' | 'jars' | 'crates'

/** State, load and colours of a handcart. */
export interface CartOptions {
  /** One wheel off, the load spilled. */
  broken?: boolean
  load?: CartLoad | null
  color?: string
  trim?: string
}

/** Hand cart with the lines of a boat, resting on its shafts; they point to +z. */
export function cart({ broken = false, load = 'sacks', color = PAINT.coral, trim = PAINT.turquoise }: CartOptions = {}): Prop {
  const r = 0.62
  const gauge = 0.86
  // Without its left wheel the cart lies on the end of the axle.
  const roll = broken ? 0.33 : 0
  const pitch = broken ? 0.07 : 0.2
  const axle = broken ? r * Math.cos(roll) - gauge * Math.sin(roll) : r
  const solids: LocalSolid[] = [{ x: 0, z: -0.05, half: [0.94, 1.08], top: load ? 1.35 : 1.0 }, { x: 0, z: 1.35, half: [0.42, 0.32], top: 0.5 }]
  if (broken) solids.push({ x: -1.3, z: 0.75, half: [0.6, 0.2], top: 1.1 })
  return still('cart', { broken, load, color, trim }, solids, (a) => {
    const body = a.within({ at: [0, axle, 0], turn: [0, 0, roll] }).within({ turn: [pitch, 0, 0] })
    body.add(rod([-gauge - 0.14, 0, 0], [gauge + 0.14, 0, 0], 0.055), PAINT.bark)
    wheel(body, { at: [gauge, 0, 0] }, r, trim, PAINT.gold)
    if (!broken) wheel(body, { at: [-gauge, 0, 0] }, r, trim, PAINT.gold)
    for (let i = 0; i < 4; i++) body.add(board(0.27, 0.05, 2.0 - Math.abs(i - 1.5) * 0.06, 0.008), i === 1 ? PAINT.ochre : PAINT.wood, FLAT, { at: [(i - 1.5) * 0.28, 0.13, 0] })
    // Sides cut to the sheer line of a skiff.
    const sheer = curve([[-1.16, 0.66, 0], [-0.6, 0.47, 0], [0, 0.4, 0], [0.6, 0.45, 0], [1.2, 0.68, 0]], 12)
    for (const s of [-1, 1]) {
      const plank = (low: number, high: number): THREE.BufferGeometry => plate([...sheer.map(([x, y]) => [x * 0.93, low * y] as const), ...sheer.map(([x, y]) => [x * (0.93 + 0.07 * high), high * y] as const).reverse()], 0.05).rotateY(-Math.PI / 2)
      const side = body.within({ at: [s * 0.575, 0.14, 0], turn: [0, 0, -s * 0.2] })
      side.add(plank(0, 0.56), color)
      side.add(plank(0.54, 1), PAINT.cream, FLAT, { at: [s * 0.025, 0, 0] })
      side.add(tube(sheer.map(([x, y]) => [0.02 * s, y + 0.02, x] as const), 0.036, 7), trim)
      for (const z of [-0.62, 0, 0.62]) side.add(board(0.05, 0.44, 0.09), PAINT.bark, FLAT, { at: [s * 0.055, 0.2, z] })
    }
    for (const s of [-1, 1]) body.add(plate([[-0.55, 0], [0.55, 0], [0.64, 0.42], [0, 0.54], [-0.64, 0.42]], 0.05), color, FLAT, { at: [0, 0.14, s * 1.02], turn: [s * 0.18, 0, 0] })
    for (const s of [-1, 1]) body.add(tube(curve([[s * 0.44, 0.07, -0.7], [s * 0.44, 0.07, 0.9], [s * 0.41, 0.06, 1.6], [s * 0.34, -0.03, 2.15], [s * 0.33, broken ? -0.1 : -0.075, 2.52]], 12), (t) => 0.05 - 0.012 * t, 8), PAINT.wood)
    body.add(rod([-0.42, -0.01, 2.2], [0.42, -0.01, 2.2], 0.034), PAINT.bark)
    for (const s of [-1, 1]) body.add(hoop(0.062, 0.03, 6, 12), PAINT.crimson, FLAT, { at: [s * 0.34, -0.02, 2.2], turn: [Math.PI / 2 - 0.2, 0, 0] })
    if (load) pack(body.within({ at: [0, 0.16, 0] }), load, broken)
    if (!broken) return
    wheel(a, { at: [-1.28, 0.55, 0.78], turn: [0, Math.PI / 2 - 0.35, 0.3] }, r, trim, PAINT.gold)
    if (load) spill(a, load)
    a.add(stone(5, 0.5, 0.3, 0.42), PAINT.clay, FLAT, { at: [-0.72, 0.02, 1.35] })
  })
}

function pack(p: Assembly, load: CartLoad, less: boolean): void {
  if (load === 'sacks') {
    buildSack(p, { at: [0.18, 0, -0.5], turn: [0, 0.4, 0] }, PAINT.cream, PAINT.coral)
    if (less) return
    buildSack(p, { at: [-0.2, 0, 0.1], turn: [0, 2, 0], size: 0.95 }, PAINT.bone, PAINT.azure)
    buildSack(p, { at: [0.2, 0, 0.62], turn: [0, -0.6, 0], size: 0.82 }, PAINT.gold, PAINT.crimson)
  } else if (load === 'jars') {
    pot(p, { at: [0.22, 0, -0.52] }, 'tall', 0.95, PAINT.terracotta, PAINT.bone)
    if (less) return
    pot(p, { at: [-0.24, 0, -0.4] }, 'round', 0.62, PAINT.azure, PAINT.gold)
    pot(p, { at: [0.02, 0, 0.26], turn: [0, 0.6, 0] }, 'tall', 0.9, PAINT.cream, PAINT.crimson)
    pot(p, { at: [0.1, 0, 0.72] }, 'round', 0.48, PAINT.jade, PAINT.cream)
  } else {
    buildCrate(p, { at: [0.12, 0, -0.45], turn: [0, 0.08, 0] }, 0.68, PAINT.wood, PAINT.turquoise, 'sail')
    if (less) return
    buildCrate(p, { at: [-0.1, 0, 0.32], turn: [0, -0.14, 0] }, 0.6, PAINT.ochre, PAINT.crimson, 'fish')
    buildCrate(p, { at: [0.14, 0.68, -0.42], turn: [0, 0.4, 0] }, 0.42, PAINT.clay, PAINT.cream, 'key')
  }
}

function spill(a: Assembly, load: CartLoad): void {
  if (load === 'sacks') {
    buildSack(a, { at: [-1.1, 0.24, -0.5], turn: [1.5, 0.5, 0], size: 0.95 }, PAINT.bone, PAINT.azure)
    buildSack(a, { at: [-0.95, 0, -1.25], turn: [0, 0.9, 0], size: 0.82 }, PAINT.gold, PAINT.crimson)
    a.add(pillow(0.8, 0.14, 0.55, 0), PAINT.lemon, FLAT, { at: [-1.62, 0, -0.26] })
  } else if (load === 'jars') {
    pot(a, { at: [-1.28, 0.2, -0.75], turn: [0.1, 0.6, 1.42] }, 'tall', 0.9, PAINT.cream, PAINT.crimson)
    pot(a, { at: [-1.0, 0, -1.35], turn: [0, 0.2, 0.12] }, 'round', 0.48, PAINT.jade, PAINT.cream)
    for (const [x, z, t] of [[-1.72, -0.1, 0.3], [-1.45, 0.1, 1.7], [-1.95, 0.3, 2.6]] as const) a.add(plate([[-0.12, -0.08], [0.1, -0.1], [0.14, 0.07], [-0.03, 0.13]], 0.035).rotateX(-Math.PI / 2 + 0.25), PAINT.azure, FLAT, { at: [x, 0.05, z], turn: [0, t, 0] })
  } else {
    buildCrate(a, { at: [-1.25, 0.12, -0.55], turn: [0.36, 0.5, 0.3] }, 0.6, PAINT.ochre, PAINT.crimson, 'fish')
    buildCrate(a, { at: [-0.85, 0, -1.4], turn: [0, 0.8, 0] }, 0.42, PAINT.clay, PAINT.cream, 'key')
  }
}

/** Half length and half depth of the wagon body, and the height of its floor. */
const HALF = 1.95
const DEEP = 0.86
const FLOOR = 0.96
const CEILING = 3.12

/**
 * The travelling wardrobe: a trunk the size of a room, plastered with the marks of the places it has been,
 * under a hat of its own. Its front (+z) stands open; steps lead up to coats and hats. It is drawn towards +x.
 */
export function wagon({ color = PAINT.turquoise, trim = PAINT.crimson }: { color?: string; trim?: string } = {}): Prop {
  const solids: LocalSolid[] = [
    { x: 0, z: 0, half: [HALF, DEEP], top: FLOOR + 0.02, walkable: true },
    { x: 0, z: -0.5, half: [HALF, 0.36], top: CEILING },
    { x: -HALF, z: 0, half: [0.07, DEEP], top: CEILING },
    { x: HALF, z: 0, half: [0.07, DEEP], top: CEILING },
    { x: -1.56, z: DEEP, half: [0.4, 0.07], top: CEILING },
    { x: 1.56, z: DEEP, half: [0.4, 0.07], top: CEILING },
    ...[0, 1, 2].map((i) => ({ x: 0, z: DEEP + 0.16 + i * 0.3, half: [0.52, 0.16] as const, top: 0.72 - i * 0.24, walkable: true })),
    ...[-1, 1].map((s) => wall([s * 1.18, DEEP + 0.04], [s * 1.66, DEEP + 1.08], 0.1, CEILING, FLOOR)),
    ...[-1, 1].map((s) => ({ x: s * 1.42, z: DEEP + 0.2, half: [0.52, 0.12] as const, top: 1.05 })),
    { x: 2.6, z: 0, half: [0.62, 0.16], top: 0.62, walkable: true },
  ]
  return still('wagon', { color, trim }, solids, (a) => {
    trunk(a, color, trim)
    wardrobe(a.shaded())
    roofHat(a, trim)
    for (const x of [-1.36, 1.36]) {
      a.add(rod([x, 0.52, -DEEP - 0.3], [x, 0.52, DEEP + 0.3], 0.055), PAINT.bark)
      for (const s of [-1, 1]) wheel(a, { at: [x, 0.52, s * (DEEP + 0.2)], turn: [0, Math.PI / 2, 0] }, 0.54, trim, PAINT.gold)
    }
    for (const s of [-1, 1]) a.add(tube(curve([[1.5, 0.66, s * 0.5], [2.3, 0.6, s * 0.3], [3.1, 0.42, s * 0.07]], 8), 0.05, 7), PAINT.wood)
    a.add(new THREE.TorusGeometry(0.13, 0.036, 7, 18), PAINT.gold, FLAT, { at: [3.24, 0.4, 0], turn: [0, 0, 0] })
    for (let i = 0; i < 3; i++) {
      const y = 0.72 - i * 0.24
      a.add(board(1.04, 0.07, 0.34), i === 1 ? PAINT.ochre : PAINT.wood, FLAT, { at: [0, y - 0.035, DEEP + 0.16 + i * 0.3] })
    }
    for (const s of [-1, 1]) a.add(plate([[0, 0.94], [0, 0.6], [-0.86, -0.2], [-1.06, -0.2], [-1.06, 0.04]], 0.06).rotateY(Math.PI / 2), trim, FLAT, { at: [s * 0.55, 0, DEEP] })
  })
}

function sticker(a: Assembly, fit: Fit, emblem: EmblemId, ground: string, ink: string, size = 0.42): void {
  const p = a.within(fit)
  p.add(new THREE.CircleGeometry(size / 2, 20), ground, FLAT, { at: [0, 0, 0.012] })
  p.add(emblemFace(emblem, size * 0.74), ink, FLAT, { at: [0, 0, 0.022] })
}

/** The case: walls, corner guards, straps, and two leaves that swing out like arms. */
function trunk(a: Assembly, color: string, trim: string): void {
  const high = CEILING - FLOOR
  const middle = (CEILING + FLOOR) / 2
  a.add(board(HALF * 2, 0.16, DEEP * 2, 0.008), PAINT.bark, FLAT, { at: [0, FLOOR - 0.08, 0] })
  a.add(board(HALF * 2, 0.1, DEEP * 2, 0.008), color, FLAT, { at: [0, CEILING - 0.05, 0] })
  a.add(board(HALF * 2, high, 0.09, 0.008), color, TIMBER, { at: [0, middle, -DEEP] })
  for (const s of [-1, 1]) {
    a.add(board(0.09, high, DEEP * 2, 0.008), color, TIMBER, { at: [s * HALF, middle, 0] })
    a.add(board(0.74, high, 0.09, 0.008), color, TIMBER, { at: [s * (HALF - 0.36), middle, DEEP] })
    // Straps over the back and the ends, corner guards where a trunk gets its knocks.
    a.add(board(0.2, high, 0.06), trim, FLAT, { at: [s * 1.0, middle - 0.04, -DEEP - 0.05] })
    a.add(board(0.06, high, 0.2), trim, FLAT, { at: [s * (HALF + 0.05), middle - 0.04, 0] })
    a.add(board(0.05, 0.16, 0.28), PAINT.gold, FLAT, { at: [s * (HALF + 0.09), middle + 0.2, 0] })
    for (const z of [-1, 1]) for (const y of [FLOOR + 0.05, CEILING - 0.07]) a.add(board(0.26, 0.26, 0.26, 0.016), PAINT.gold, FLAT, { at: [s * (HALF - 0.05), y, z * (DEEP - 0.03)] })
    sticker(a, { at: [s * (HALF + 0.055), middle + 0.52, -0.46], turn: [0, (s * Math.PI) / 2, 0.2] }, s > 0 ? 'mountain' : 'comet', PAINT.gold, PAINT.navy, 0.5)
    sticker(a, { at: [s * (HALF + 0.055), middle - 0.44, 0.48], turn: [0, (s * Math.PI) / 2, -0.24] }, s > 0 ? 'wave' : 'tree', PAINT.cream, PAINT.crimson, 0.56)
    // The leaf: closed it covers half of the front, open it shows its lining.
    const leaf = a.within({ at: [s * 1.2, middle, DEEP + 0.05], turn: [0, -s * 1.14, 0] })
    const w = 1.12
    leaf.add(board(w, high * 0.95, 0.08, 0.006), color, TIMBER, { at: [(s * w) / 2, 0, 0] })
    leaf.add(board(w * 0.9, high * 0.87, 0.03, 0.004), PAINT.rose, FLAT, { at: [(s * w) / 2, 0, -0.045] })
    leaf.add(board(w * 1.01, 0.17, 0.11), trim, FLAT, { at: [(s * w) / 2, 0.5, 0.01] })
    for (const y of [-1, 1]) leaf.add(board(0.24, 0.24, 0.14, 0.012), PAINT.gold, FLAT, { at: [s * (w - 0.1), y * (high * 0.475 - 0.1), 0] })
    sticker(leaf, { at: [s * 0.4, -0.14, 0.05], turn: [0, 0, 0.25] }, s > 0 ? 'fish' : 'bell', PAINT.coral, PAINT.cream, 0.5)
    sticker(leaf, { at: [s * 0.78, -0.56, 0.05], turn: [0, 0, -0.3] }, s > 0 ? 'eye' : 'bridge', PAINT.lemon, PAINT.plum, 0.48)
  }
  sticker(a, { at: [-0.42, middle + 0.36, -DEEP - 0.056], turn: [0, Math.PI, 0.2] }, 'compass', PAINT.cream, PAINT.navy, 0.8)
  sticker(a, { at: [0.36, middle - 0.42, -DEEP - 0.056], turn: [0, Math.PI, -0.18] }, 'shell', PAINT.gold, PAINT.crimson, 0.74)
  sticker(a, { at: [1.5, middle + 0.1, -DEEP - 0.056], turn: [0, Math.PI, 0.1] }, 'bee', PAINT.rose, PAINT.plum, 0.6)
  sticker(a, { at: [-1.5, middle - 0.3, -DEEP - 0.056], turn: [0, Math.PI, -0.2] }, 'tower', PAINT.lemon, PAINT.jade, 0.62)
}

const COATS: ReadonlyArray<readonly [color: string, trim: string, length: number]> = [
  [PAINT.navy, PAINT.gold, 1.04],
  [PAINT.coral, PAINT.cream, 0.92],
  [PAINT.jade, PAINT.crimson, 1.05],
  [PAINT.gold, PAINT.plum, 0.95],
  [PAINT.crimson, PAINT.navy, 1.05],
  [PAINT.lavender, PAINT.turquoise, 0.9],
]
const HATS: ReadonlyArray<readonly [HatShape, string, string]> = [
  ['cone', PAINT.azure, PAINT.gold],
  ['wide', PAINT.ochre, PAINT.crimson],
  ['turban', PAINT.cream, PAINT.coral],
  ['fez', PAINT.crimson, PAINT.gold],
  ['cone', PAINT.plum, PAINT.cream],
  ['bowl', PAINT.jade, PAINT.gold],
]

/** What it is all for: a rail of coats, a shelf of hats, drawers below and a mirror on the door. */
function wardrobe(a: Assembly): void {
  const rail = FLOOR + 1.28
  a.add(board(HALF * 1.94, (CEILING - FLOOR) * 0.96, 0.04, 0.004), PAINT.rose, FLAT, { at: [0, (CEILING + FLOOR) / 2, -DEEP + 0.07] })
  a.add(rod([-HALF + 0.05, rail, -0.42], [HALF - 0.05, rail, -0.42], 0.03), PAINT.gold)
  COATS.forEach(([color, trim, length], i) => coat(a, { at: [-1.5 + i * 0.6, rail - 0.02, -0.4], turn: [0, 0.62, 0] }, color, trim, length))
  a.add(board(HALF * 1.94, 0.06, 0.56, 0.006), PAINT.bark, FLAT, { at: [0, rail + 0.13, -0.5] })
  HATS.forEach(([shape, color, trim], i) => hat(a, { at: [-1.5 + i * 0.6, rail + 0.17, -0.44], turn: [0, i * 1.3, 0], size: 1.12 }, shape, color, trim))
  for (let i = 0; i < 4; i++) {
    a.add(board(0.88, 0.17, 0.5, 0.008), [PAINT.gold, PAINT.coral, PAINT.jade, PAINT.lavender][i] as string, FLAT, { at: [-1.38 + i * 0.92, FLOOR + 0.09, -0.5] })
    a.add(new THREE.SphereGeometry(0.04, 8, 6), PAINT.night, FLAT, { at: [-1.38 + i * 0.92, FLOOR + 0.1, -0.23] })
  }
  // The leaves carry a mirror on one side, scarves on the other.
  const middle = (CEILING + FLOOR) / 2
  const left = a.within({ at: [-1.2, middle, DEEP + 0.05], turn: [0, 1.14, 0] })
  left.add(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 24).rotateX(Math.PI / 2), PAINT.gold, FLAT, { at: [-0.56, 0.12, -0.075], size: [1.12, 1.95, 1] })
  left.add(new THREE.CylinderGeometry(0.25, 0.25, 0.05, 24).rotateX(Math.PI / 2), PAINT.sky, FLAT, { at: [-0.56, 0.12, -0.088], size: [1.1, 2.0, 1] })
  const right = a.within({ at: [1.2, middle, DEEP + 0.05], turn: [0, -1.14, 0] })
  right.add(rod([0.14, 0.62, -0.1], [1.0, 0.62, -0.1], 0.022), PAINT.gold)
  for (const [i, tint] of [PAINT.gold, PAINT.crimson, PAINT.azure].entries()) {
    const long = 0.95 + (i % 2) * 0.25
    right.add(
      surface((u, v) => [0.2 + i * 0.27 + u * 0.21 + 0.02 * Math.sin(v * 6 + i), 0.65 - v * long, -0.13 - 0.02 * Math.sin(u * 8 + v * 4)], 3, 8),
      (_, f) => (cellOf(f, 3)[1] === 6 ? PAINT.cream : tint),
      CLOTH,
    )
  }
}

/** The roof is a travelling hat, brim, band and feather. */
function roofHat(a: Assembly, trim: string): void {
  const base = CEILING - 0.02
  const brim = (u: number, v: number): Vec => {
    const t = u * Math.PI * 2
    const [s, c] = [Math.sin(t), Math.cos(t)]
    const long = 1.35 + v * 1.45
    const deep = 0.7 + v * 1.02
    const curl = 0.5 * Math.pow(Math.abs(s), 3) - 0.16 * Math.pow(Math.abs(c), 2)
    return [s * long, base + 0.05 + curl * v * v + 0.03 * Math.sin(t * 5 + 1) * v, c * deep]
  }
  const rim: Painter = (_, f) => (cellOf(f, 40)[1] === 4 ? PAINT.gold : trim)
  a.add(surface(brim, 40, 5), rim, CANVAS)
  const crown = thrown([[1.42, -0.04], [1.38, 0.2], [1.26, 0.62], [1.06, 1.04], [0.78, 1.3], [0.42, 1.36], [0, 1.24]], 30, 1.1, (p) => {
    const y = Math.max(0, p.y)
    p.z = p.z * 0.56 - 0.13 * y * y
    p.x += 0.12 * y * y
    // Pinched on both sides of the top, the way a hat is always taken off.
    p.y -= 0.2 * Math.max(0, y - 0.8) * Math.exp(-Math.pow(p.z * 3.2, 2))
  })
  a.add(crown, trim, CANVAS, { at: [0, base + 0.04, 0] })
  a.add(
    thrown([[1.425, 0.02], [1.405, 0.2], [1.335, 0.44]], 30, 1.1, (p) => {
      p.z = p.z * 0.575 - 0.13 * p.y * p.y
      p.x += 0.12 * p.y * p.y
    }),
    PAINT.navy,
    CANVAS,
    { at: [0, base + 0.04, 0] },
  )
  // Feathers under the band, blown back from the direction of travel.
  a.add(feather(2.5, 0.72, -0.42), PAINT.lemon, CANVAS, { at: [0.98, base + 0.2, 0.64], turn: [-0.2, 0.1, 0.1] })
  a.add(feather(1.7, 0.52, -0.3), PAINT.coral, CANVAS, { at: [1.02, base + 0.18, 0.69], turn: [-0.16, 0.1, -0.3] })
  a.add(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 18).rotateX(Math.PI / 2), PAINT.gold, FLAT, { at: [0.98, base + 0.24, 0.66], turn: [-0.2, 0.5, 0] })
  a.add(sunburst(0.15, 0.085, 0.05), PAINT.crimson, FLAT, { at: [1.0, base + 0.24, 0.71], turn: [-0.2, 0.5, 0] })
  // Two lamps hang from the brim and light the coats.
  for (const s of [-1, 1]) {
    const [x, y, z] = brim(s > 0 ? 0.12 : 0.88, 0.82)
    a.add(rod([x, y + 0.02, z], [x, y - 0.2, z], 0.014, 0.014, 5), PAINT.night)
    a.add(thrown([[0, -0.52], [0.1, -0.5], [0.14, -0.38], [0.1, -0.26], [0, -0.22]], 14), PAINT.lemon, LIGHT, { at: [x, y, z] })
    a.add(thrown([[0.16, -0.28], [0.08, -0.2], [0, -0.17]], 14), PAINT.navy, FLAT, { at: [x, y, z] })
  }
}
