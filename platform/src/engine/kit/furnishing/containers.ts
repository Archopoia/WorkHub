import * as THREE from 'three'
import { createRng } from '@/core/rng'
import type { EmblemId } from '@/data/emblems'
import { PAINT } from '@/engine/kit/paint'
import type { LocalSolid, Prop } from '@/engine/kit/prop'
import { hat } from './clothes'
import { CLOTH, FLAT, still, TIMBER, WICKER, type Assembly, type Fit } from './craft'
import { emblemFace } from './emblem'
import { arc, band, board, cord, hoop, pillow, plate, rod, sunburst, thrown, tube, wrapped } from './forms'
import { fold, fruit, heap, pot, type Goods, type JarShape } from './goods'

/** Size is the edge in metres; `mark` is the emblem stencilled on two of the sides. */
export interface CrateOptions {
  size?: number
  open?: boolean
  color?: string
  trim?: string
  mark?: EmblemId
}

/** Packing crate; people stand on it, sit on it and stack it. */
export function crate({ size = 0.85, open = false, color = PAINT.wood, trim = PAINT.turquoise, mark = 'sail' }: CrateOptions = {}): Prop {
  const solids: LocalSolid[] = [{ x: 0, z: 0, half: [size / 2, size / 2], top: size, walkable: !open }]
  return still('crate', { size, open, color, trim, mark }, solids, (a) => buildCrate(a, {}, size, color, trim, mark, open))
}

/** A crate as part of something bigger: a pile, a cart. */
export function buildCrate(a: Assembly, fit: Fit, s: number, color: string, trim: string, mark: EmblemId, open = false): void {
  const p = a.within(fit)
  for (let k = 0; k < 4; k++) {
    const side = p.within({ turn: [0, (k * Math.PI) / 2, 0] })
    side.add(board(s * 0.92, s * 1.1, s * 0.05), color, TIMBER, { at: [0, s * 0.42, s * 0.45] })
    // The bands end at the corner posts, so their ends never show around a corner.
    for (const y of [0.1, 0.82]) side.add(board(s * 0.75, s * 0.15, s * 0.05), trim, FLAT, { at: [0, s * y, s * 0.475] })
    side.add(board(s * 0.15, s * 1.08, s * 0.15), color, TIMBER, { at: [s * 0.44, s * 0.4, s * 0.44] })
    if (k % 2) side.add(tube(arc(0, s * 0.62, s * 0.16, 0, -Math.PI, 8).map(([x, y]) => [x, y, s * (0.5 + (s * 0.62 - y) * 0.25)] as const), s * 0.03, 6), PAINT.crimson)
    else side.add(emblemFace(mark, s * 0.46), trim, FLAT, { at: [0, s * 0.46, s * 0.475 + 0.014] })
  }
  if (!open) {
    p.add(board(s * 1.04, s * 0.07, s * 1.04), color, TIMBER, { at: [0, s * 0.965, 0] })
    return
  }
  p.add(board(s * 1.04, s * 0.07, s * 1.04), color, TIMBER, { at: [s * 0.74, s * 0.46, s * 0.05], turn: [0, 0, 1.18] })
  p.add(pillow(s * 0.9, s * 0.3, s * 0.9, 0.7), PAINT.lemon, { pattern: 'thatch', scale: 0.1, side: THREE.DoubleSide }, { at: [0, s * 0.76, 0] })
  const r = s * 0.15
  for (const [x, y, z, kind] of [[-0.22, 0.84, 0.2, 'pomegranate'], [0.18, 0.84, 0.22, 'orange'], [0.02, 0.86, -0.16, 'melon'], [-0.26, 0.84, -0.22, 'orange']] as const) fruit(p, kind, [x * s, y * s, z * s], kind === 'melon' ? r * 1.35 : r)
}

const WOODS = [PAINT.wood, PAINT.ochre, PAINT.clay, PAINT.bark] as const
const TRIMS = [PAINT.turquoise, PAINT.coral, PAINT.gold, PAINT.azure, PAINT.cream] as const
const MARKS: readonly EmblemId[] = ['sail', 'fish', 'seed', 'key', 'bell', 'shell', 'anvil', 'book']

/** A trader's pile: crates of several sizes, with something forgotten on top. */
export function stackOfCrates({ seed = 1 }: { seed?: number } = {}): Prop {
  const rng = createRng(seed)
  const woods = rng.shuffle(WOODS)
  const trims = rng.shuffle(TRIMS)
  const marks = rng.shuffle(MARKS)
  const turn = (): number => rng.range(-0.2, 0.2)
  const base = [0.92, 0.8, 0.6].map((s) => s * rng.range(0.95, 1.05)) as [number, number, number]
  const places = [
    { s: base[0], x: -0.52, y: 0, z: -0.05, yaw: turn() },
    { s: base[1], x: 0.46, y: 0, z: 0.02, yaw: turn() },
    { s: base[2], x: 0.1, y: 0, z: 0.88, yaw: turn() * 2.4 },
    { s: 0.7, x: -0.44, y: base[0], z: -0.08, yaw: turn() * 1.6 },
    { s: 0.5, x: 0.5, y: base[1], z: -0.04, yaw: turn() * 2 },
  ].slice(0, rng.chance(0.7) ? 5 : 4)
  const solids: LocalSolid[] = places.map(({ s, x, y, z, yaw }) => ({ x, z, half: [s / 2, s / 2], yaw, top: y + s, walkable: true }))
  return still('stackOfCrates', { seed }, solids, (a) => {
    places.forEach(({ s, x, y, z, yaw }, i) => buildCrate(a, { at: [x, y, z], turn: [0, yaw, 0] }, s, woods[i % 4] as string, trims[i] as string, marks[i] as EmblemId))
    const top = base[0] + 0.7
    if (rng.chance(0.5)) pot(a, { at: [-0.44, top, -0.08] }, 'round', 0.42, PAINT.terracotta, PAINT.bone)
    else buildSack(a, { at: [-0.44, top, -0.08], size: 0.62 }, PAINT.cream, PAINT.crimson)
  })
}

const BARREL: ReadonlyArray<readonly [number, number]> = [[0.31, -0.25], [0.31, 0], [0.385, 0.25], [0.41, 0.5], [0.385, 0.75], [0.32, 1.0], [0.27, 1.0], [0.26, 0.95], [0, 0.95]]

/** Water barrel with a tap; the lid is worn smooth by people sitting on it. */
export function barrel({ color = PAINT.ochre, trim = PAINT.azure }: { color?: string; trim?: string } = {}): Prop {
  return still('barrel', { color, trim }, [{ x: 0, z: 0, radius: 0.4, top: 1, walkable: true }], (a) => {
    a.add(thrown(BARREL, 24, 0.6), color, { pattern: 'plank', scale: 0.14 })
    for (const [low, high] of [[0.05, 0.14], [0.3, 0.38], [0.62, 0.7], [0.86, 0.95]] as const) a.add(band(BARREL, low, high, 0.014, 24), trim, CLOTH)
    a.add(board(0.4, 0.05, 0.09), PAINT.bark, FLAT, { at: [0, 0.965, 0], turn: [0, 0.4, 0] })
    a.add(rod([0, 0.2, 0.34], [0, 0.18, 0.54], 0.035), PAINT.gold)
    a.add(rod([0, 0.24, 0.5], [0, 0.1, 0.5], 0.03), PAINT.gold)
    a.add(board(0.17, 0.045, 0.045), PAINT.crimson, FLAT, { at: [0, 0.27, 0.5] })
  })
}

/** Height in metres; every shape has a default that suits it. */
export interface JarOptions {
  shape?: JarShape
  height?: number
  color?: string
  trim?: string
}

/** Thrown pot with a painted belt: tall for oil, round for grain, flask for whatever is worth a stopper. */
export function jar({ shape = 'tall', height = shape === 'tall' ? 1 : shape === 'round' ? 0.72 : 0.62, color = PAINT.terracotta, trim = PAINT.bone }: JarOptions = {}): Prop {
  const radius = height * { tall: 0.25, round: 0.44, flask: 0.32 }[shape]
  return still('jar', { shape, height, color, trim }, height < 0.65 ? [] : [{ x: 0, z: 0, radius, top: height }], (a) => pot(a, {}, shape, height, color, trim))
}

const SACK: ReadonlyArray<readonly [number, number]> = [[0.0, -0.04], [0.24, -0.04], [0.33, 0.06], [0.36, 0.2], [0.33, 0.4], [0.24, 0.56], [0.11, 0.66], [0.075, 0.7], [0.11, 0.76], [0.17, 0.84], [0.13, 0.83], [0.04, 0.72]]

/** A tied sack as part of something bigger. */
export function buildSack(a: Assembly, fit: Fit, color: string, trim: string): void {
  const p = a.within(fit)
  const slump = (v: THREE.Vector3): void => {
    const t = Math.atan2(v.x, v.z)
    const k = 1 + 0.05 * Math.sin(t * 5 + 1) * Math.min(1, v.y * 3) + 0.05 * Math.sin(t * 2)
    v.x = v.x * k * 1.06 + 0.07 * Math.max(0, v.y - 0.45)
    v.z *= k * 0.9
  }
  p.add(thrown(SACK, 22, 1, slump), color, CLOTH)
  p.add(hoop(0.082, 0.026, 6, 14), trim, FLAT, { at: [0.015, 0.7, 0], turn: [0.1, 0, 0.1] })
  p.add(cord([0.02, 0.7, 0.09], [0.12, 0.5, 0.3], 0.02, 0.018, 5), trim)
  p.add(wrapped(emblemFace('seed', 0.34), SACK, 0.27, -0.15, slump), trim, CLOTH)
  const patch = plate([[-0.07, -0.06], [0.07, -0.07], [0.08, 0.06], [-0.06, 0.07]], 0)
  p.add(wrapped(patch, SACK, 0.42, 0.95, slump), PAINT.turquoise, CLOTH)
}

/** Grain sack, tied at the neck: a seed is stencilled on its belly, and it has been patched once. */
export function sack({ color = PAINT.cream, trim = PAINT.coral }: { color?: string; trim?: string } = {}): Prop {
  return still('sack', { color, trim }, [{ x: 0, z: 0, radius: 0.3, top: 0.72 }], (a) => buildSack(a, {}, color, trim))
}

const BASKET: ReadonlyArray<readonly [number, number]> = [[0.0, 0], [0.27, 0], [0.31, 0.06], [0.39, 0.3], [0.41, 0.4], [0.36, 0.4], [0.33, 0.28], [0, 0.26]]

/** What a basket is filled with; `seed` shuffles how it lies. */
export interface BasketOptions {
  /** `null` leaves it empty. */
  goods?: Goods | null
  color?: string
  trim?: string
  seed?: number
}

/** Two-handled market basket, empty or heaped with goods. */
export function basket({ goods = 'fruit', color = PAINT.ochre, trim = PAINT.turquoise, seed = 1 }: BasketOptions = {}): Prop {
  return still('basket', { goods, color, trim, seed }, [{ x: 0, z: 0, radius: 0.34, top: 0.5 }], (a) => buildBasket(a.fine(), {}, goods, color, trim, seed))
}

/** A filled basket as part of something bigger. */
export function buildBasket(a: Assembly, fit: Fit, goods: Goods | null, color: string, trim: string, seed: number): void {
  const p = a.within(fit)
  p.add(thrown(BASKET, 22), color, WICKER)
  p.add(hoop(0.395, 0.034, 7, 24), trim, FLAT, { at: [0, 0.4, 0] })
  p.add(band(BASKET, 0.14, 0.22, 0.008, 22), trim, WICKER)
  for (const s of [-1, 1]) p.add(tube(arc(0, 0.39, 0.13, Math.PI, 0, 8).map(([x, y]) => [s * (0.42 + (y - 0.39) * 0.5), y, x] as const), 0.028, 6), trim)
  if (goods) heap(p.within({ at: [0, 0.4, 0] }), goods, 0.36, createRng(seed))
}

/** Travelling trunk with a sun for a clasp. Open, it shows a red lining and somebody's best clothes. */
export function chest({ open = false, color = PAINT.jade, trim = PAINT.gold }: { open?: boolean; color?: string; trim?: string } = {}): Prop {
  return still('chest', { open, color, trim }, [{ x: 0, z: 0, half: [0.56, 0.34], top: open ? 0.55 : 0.84, walkable: !open }], (a) => {
    const w = 1.08
    const d = 0.64
    a.add(board(w, 0.6, d), color, TIMBER, { at: [0, 0.27, 0] })
    for (const x of [-0.36, 0.36]) {
      a.add(board(0.1, 0.62, d + 0.05, 0.006), trim, FLAT, { at: [x, 0.27, 0] })
      a.add(board(0.16, 0.12, d + 0.12), PAINT.bark, FLAT, { at: [x, 0.03, 0] })
    }
    a.add(board(w + 0.04, 0.07, d + 0.04), PAINT.bark, FLAT, { at: [0, 0.56, 0] })
    for (const s of [-1, 1]) a.add(tube([[s * 0.55, 0.42, -0.12], [s * 0.64, 0.33, -0.09], [s * 0.64, 0.33, 0.09], [s * 0.55, 0.42, 0.12]], 0.026, 6), PAINT.crimson)
    const lid = a.within({ at: [0, 0.58, -d / 2], turn: [open ? -1.95 : 0, 0, 0] })
    const dome = (r: number, x0: number, x1: number): THREE.BufferGeometry => {
      const outline = [...arc(0, 0, 1, 0, Math.PI, 12)].map(([x, y]) => [(x * d) / 2 + (x * r) / 2, y * 0.27 + (y > 0.01 ? r / 2 : 0)] as const)
      return plate(outline, x1 - x0).rotateY(Math.PI / 2).translate((x0 + x1) / 2, 0, d / 2)
    }
    lid.add(dome(0, -w / 2, w / 2), color, FLAT)
    for (const x of [-0.36, 0.36]) lid.add(dome(0.05, x - 0.05, x + 0.05), trim)
    if (open) lid.add(board(w * 0.9, 0.03, d * 0.86, 0.004), PAINT.crimson, CLOTH, { at: [0, -0.004, d / 2] })
    a.add(sunburst(0.125, 0.075, 0.05), PAINT.crimson, FLAT, { at: [0, 0.5, d / 2 + 0.03] })
    if (!open) return
    a.add(board(w * 0.86, 0.05, d * 0.8), PAINT.crimson, CLOTH, { at: [0, 0.585, 0] })
    fold(a, { at: [-0.24, 0.58, 0.02] }, PAINT.cream, 0.44, 0.12, 0.42)
    fold(a, { at: [-0.22, 0.69, 0.0], turn: [0, 0.1, 0] }, PAINT.plum, 0.4, 0.1, 0.38)
    fold(a, { at: [0.25, 0.58, 0.03] }, PAINT.turquoise, 0.4, 0.13, 0.4)
    hat(a, { at: [0.24, 0.72, 0.02], turn: [0.12, 0, -0.16] }, 'cone', PAINT.coral, PAINT.gold)
  })
}

const BUCKET: ReadonlyArray<readonly [number, number]> = [[0, 0], [0.19, 0], [0.2, 0.02], [0.255, 0.42], [0.225, 0.42], [0.185, 0.08], [0, 0.08]]

/** Well bucket; when it is full the handle stands ready. */
export function bucket({ full = true, color = PAINT.wood, trim = PAINT.coral }: { full?: boolean; color?: string; trim?: string } = {}): Prop {
  return still('bucket', { full, color, trim }, [], (a) => {
    a.add(thrown(BUCKET, 20, 0.6), color, { pattern: 'plank', scale: 0.1 })
    a.add(band(BUCKET.slice(0, 4), 0.06, 0.13, 0.012, 20), trim)
    a.add(band(BUCKET.slice(0, 4), 0.3, 0.37, 0.012, 20), trim)
    for (const s of [-1, 1]) a.add(board(0.05, 0.13, 0.08), PAINT.iron, FLAT, { at: [s * 0.255, 0.4, 0] })
    const handle = a.within({ at: [0, 0.42, 0], turn: [full ? 0.12 : 1.72, 0, 0] })
    handle.add(tube(arc(0, 0, 0.26, Math.PI, 0, 14).map(([x, y]) => [x, y * 1.05, 0] as const), 0.018, 6), PAINT.iron)
    handle.add(rod([-0.08, 0.27, 0], [0.08, 0.27, 0], 0.035), PAINT.crimson)
    if (full) a.add(new THREE.CircleGeometry(0.232, 20).rotateX(-Math.PI / 2), PAINT.turquoise, { pattern: 'water', scale: 0.25 }, { at: [0, 0.35, 0] })
  })
}

/** How full a bowl is and of what colour. */
export interface BowlOptions {
  /** How full, 0..1. */
  fill?: number
  color?: string
  contents?: string
}

/** Serving bowl; `fill` is readable from across a room. */
export function bowl({ fill = 0.6, color = PAINT.azure, contents = PAINT.gold }: BowlOptions = {}): Prop {
  const inner = (y: number): number => 0.09 + 0.2 * Math.pow(Math.min(1, y / 0.2), 0.55)
  return still('bowl', { fill, color, contents }, [], (a) => {
    a.add(thrown([[0, 0], [0.14, 0], [0.13, 0.03], [0.2, 0.06], [0.29, 0.14], [0.325, 0.24]], 26), color)
    a.add(thrown([[0.325, 0.24], [0.3, 0.24], [0.27, 0.15], [0.17, 0.075], [0, 0.06]], 26), PAINT.bone)
    a.add(hoop(0.312, 0.018, 6, 26), PAINT.gold, FLAT, { at: [0, 0.24, 0] })
    if (fill <= 0) return
    const level = 0.06 + Math.min(1, fill) * 0.16
    const r = inner(level - 0.04)
    a.add(thrown([[r, level], [r * 0.7, level + 0.03 * fill + 0.012], [0, level + 0.05 * fill + 0.015]], 22), contents)
  })
}
