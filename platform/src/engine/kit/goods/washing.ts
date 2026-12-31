import * as THREE from 'three'
import type { Figure } from '@/engine/figure/Figure'
import { FLAT } from '@/engine/kit/furnishing/craft'
import { rod } from '@/engine/kit/furnishing/forms'
import { gust, windOn } from '@/engine/kit/furnishing/wind'
import { PAINT } from '@/engine/kit/paint'
import { Cloth, cutOut, fields, type Cut, type Drape } from './cloth'
import { asThing, piece, type Thing } from './thing'

/**
 * Washing: garments that hang on a line, stream from a kite's tail, sit on an animal or a person, fall, or lie in a heap.
 * They are cut in the plane, x to the right, y from 0 at the collar downwards, and show their front to +z.
 */

/** Where a garment is, which decides how it falls and where its origin is. */
export type Worn =
  /** Held or pegged by its upper edge. Origin below, in the middle of where the lowest seam hangs. */
  | 'hung'
  /** Pinned to a mast, a cord or a kite's tail, from which it streams. Origin at the pins, which lie one above the other. */
  | 'mast'
  /** On an animal of the flock: give it the position, turn and size of the animal. */
  | 'beast'
  /** On a person: see `dress`. */
  | 'person'
  /** Coming down through the air. Origin in its middle. */
  | 'falling'
  /** A heap. Origin below. */
  | 'ground'

type Habit = 'body' | 'legs' | 'skirt' | 'wrap' | 'scarf'

interface Pattern {
  cuts: (colors: Colors) => Cut[]
  /** How it is worn. */
  habit: Habit
  width: number
  height: number
  /** Half the width of the trunk; what reaches beyond it are sleeves. */
  trunk: number
  /** Where the pegs go, left and right of the middle. */
  pegs: number
}

interface Colors {
  color: string
  trim: string
}

type Line = Array<readonly [number, number]>

/** Completes the right half of an outline, given from top to bottom. */
function both(half: Line): Line {
  const inner = half.filter(([x]) => x > 0.001)
  return [...half, ...inner.reverse().map(([x, y]) => [-x, y] as const)]
}

const button = (x: number, y: number, color: string, r = 0.026): Cut => ({ flat: new THREE.CircleGeometry(r, 7).translate(x, y, 0), color, on: true })

/** A row of stops from one height to another. */
const stops = (from: number, to: number, count: number): number[] => Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count)

const SHIRT: Line = [[0, -0.1], [0.09, -0.04], [0.14, 0], [0.29, -0.03], [0.56, -0.2], [0.48, -0.4], [0.29, -0.28], [0.29, -0.66], [0.14, -0.73], [0, -0.69]]

const PATTERNS = {
  /** Long, wide, innocent, with a hem in another colour. */
  nightshirt: {
    habit: 'body', width: 1.4, height: 1.26, trunk: 0.31, pegs: 0.27,
    cuts: ({ color, trim }) => [
      { flat: cutOut(both([[0, -0.1], [0.1, -0.04], [0.15, 0], [0.31, -0.04], [0.7, -0.3], [0.62, -0.47], [0.31, -0.31], [0.3, -0.5], [0.4, -1.1], [0, -1.1]]), 0.2), color },
      { flat: cutOut([[0.4, -1.1], [-0.4, -1.1], [-0.44, -1.24], [-0.26, -1.21], [-0.1, -1.26], [0.1, -1.21], [0.27, -1.26], [0.44, -1.22]], 0.2), color: trim },
      { flat: cutOut([[-0.045, -0.09], [-0.045, -0.44], [0.045, -0.44], [0.045, -0.09]], 0.2), color: trim, on: true },
      { flat: cutOut([[0.1, -0.52], [0.1, -0.68], [0.25, -0.68], [0.25, -0.52]], 0.2), color: trim, on: true },
      ...[-0.18, -0.28, -0.38].map((y) => button(0, y, PAINT.crimson)),
    ],
  },
  /** Long drawers with a flap that two buttons keep shut. */
  drawers: {
    habit: 'legs', width: 0.62, height: 1.12, trunk: 0.27, pegs: 0.2,
    cuts: ({ color, trim }) => [
      { flat: cutOut([[-0.25, 0], [-0.26, -0.09], [0.26, -0.09], [0.25, 0]], 0.2), color: trim },
      { flat: cutOut(both([[0, -0.09], [0.26, -0.09], [0.31, -0.36], [0.27, -0.7], [0.23, -1.0], [0.08, -1.0], [0.07, -0.7], [0, -0.43]]), 0.2), color },
      ...[-1, 1].map((s): Cut => ({ flat: cutOut([[s * 0.08, -1.0], [s * 0.23, -1.0], [s * 0.25, -1.12], [s * 0.06, -1.12]], 0.2), color: trim })),
      { flat: cutOut([[-0.17, -0.14], [-0.15, -0.36], [0.15, -0.36], [0.17, -0.14]], 0.2), color, on: true },
      ...[-1, 1].map((s) => button(s * 0.125, -0.18, PAINT.gold, 0.03)),
    ],
  },
  /** A waistcoat with two points and more buttons than it needs. */
  waistcoat: {
    habit: 'body', width: 0.58, height: 0.7, trunk: 0.29, pegs: 0.17,
    cuts: ({ color, trim }) => [
      { flat: cutOut(both([[0, -0.36], [0.1, -0.02], [0.22, 0], [0.18, -0.17], [0.23, -0.29], [0.29, -0.33], [0.28, -0.56], [0.15, -0.7], [0, -0.56]]), 0.16), color },
      ...[-1, 1].map((s): Cut => ({ flat: cutOut([[s * 0.1, -0.03], [s * 0.17, -0.02], [s * 0.15, -0.22], [s * 0.035, -0.42], [s * 0.015, -0.36]], 0.2), color: trim, on: true })),
      ...[-0.42, -0.485, -0.55].flatMap((y) => [button(0.035, y, PAINT.gold), button(-0.06, y, PAINT.gold)]),
      { flat: cutOut([[0.12, -0.44], [0.12, -0.49], [0.24, -0.47], [0.24, -0.42]], 0.2), color: trim, on: true },
    ],
  },
  /** An ordinary shirt with a collar, a pocket and one patch. */
  shirt: {
    habit: 'body', width: 1.12, height: 0.73, trunk: 0.29, pegs: 0.24,
    cuts: ({ color, trim }) => [
      { flat: cutOut(both(SHIRT), 0.18), color },
      { flat: cutOut([[-0.15, -0.0], [-0.19, -0.11], [-0.05, -0.15], [0, -0.1], [0.05, -0.15], [0.19, -0.11], [0.15, 0], [0.08, -0.045], [0, -0.1], [-0.08, -0.045]], 0.2), color: trim, on: true },
      { flat: cutOut([[0.07, -0.25], [0.07, -0.4], [0.2, -0.4], [0.2, -0.25]], 0.2), color: trim, on: true },
      ...[-0.24, -0.38, -0.52].map((y) => button(-0.01, y, PAINT.cream, 0.022)),
    ],
  },
  /** A sailor's shirt: broad stripes, arms straight out, as if it wanted to be hugged. */
  jersey: {
    habit: 'body', width: 1.28, height: 0.66, trunk: 0.28, pegs: 0.22,
    cuts: ({ color, trim }) => {
      const xs = stops(-0.28, 0.28, 4)
      const sleeve = (s: number): Cut => ({ flat: fields(stops(0.28, 0.64, 4).map((x) => x * s).sort((a, b) => a - b), [-0.005, -0.12, -0.235]), color: ({ x }) => (Math.floor((Math.abs(x) - 0.28) / 0.09) % 2 ? color : trim) })
      return [{ flat: fields(xs, stops(0, -0.66, 7)), color: (_, face) => (Math.floor(face / 8) % 2 ? trim : color) }, sleeve(1), sleeve(-1), { flat: cutOut([[-0.12, 0.012], [-0.1, -0.045], [0, -0.06], [0.1, -0.045], [0.12, 0.012]], 0.2), color: PAINT.navy, on: true }]
    },
  },
  /** One sock. Nobody knows where the other is, least of all the sock. */
  sock: {
    habit: 'scarf', width: 0.4, height: 0.78, trunk: 0.1, pegs: 0.06,
    cuts: ({ color, trim }) => [
      ...stops(0, -0.5, 5).slice(0, -1).map((y, i): Cut => ({ flat: cutOut([[-0.1, y], [-0.1, y - 0.1], [0.1, y - 0.1], [0.1, y]], 0.2), color: i % 2 ? trim : color })),
      { flat: cutOut([[-0.1, -0.5], [-0.12, -0.62], [-0.05, -0.75], [0.06, -0.78], [0.15, -0.765], [0.15, -0.58], [0.1, -0.5]], 0.14), color },
      { flat: cutOut([[0.15, -0.765], [0.27, -0.74], [0.31, -0.66], [0.26, -0.59], [0.15, -0.58]], 0.14), color: trim },
      { flat: cutOut([[-0.11, -0.52], [-0.12, -0.62], [-0.06, -0.72], [-0.0, -0.6]], 0.2), color: trim, on: true },
    ],
  },
  /** Three rows of frills and no occasion. */
  petticoat: {
    habit: 'skirt', width: 1.0, height: 0.8, trunk: 0.5, pegs: 0.18,
    cuts: ({ color, trim }) => {
      const tier = (top: number, low: number, a: number, b: number, tint: string): Cut => {
        const out: Line = [[a, top], [-a, top]]
        const teeth = Math.round(b / 0.075)
        for (let i = 0; i <= teeth * 2; i++) out.push([-b + (i / teeth) * b, low - (i % 2 ? 0.045 : 0)])
        return { flat: cutOut(out, 0.2), color: tint, on: false }
      }
      return [
        { flat: cutOut([[-0.19, 0], [-0.2, -0.07], [0.2, -0.07], [0.19, 0]], 0.2), color: PAINT.crimson },
        tier(-0.07, -0.29, 0.2, 0.31, color), tier(-0.27, -0.52, 0.27, 0.41, trim), tier(-0.5, -0.76, 0.35, 0.5, color),
      ]
    },
  },
  /** As long as somebody's patience. */
  scarf: {
    habit: 'scarf', width: 0.26, height: 1.5, trunk: 0.13, pegs: 0.09,
    cuts: ({ color, trim }) => [
      { flat: fields([-0.13, 0, 0.13], stops(-0.1, -1.4, 13)), color: (_, face) => ([1, 2, 10, 11].includes(Math.floor(face / 4)) ? trim : color) },
      ...[-1, 1].flatMap((end) => stops(-0.105, 0.105, 4).map((x): Cut => {
        const y = end > 0 ? -0.1 : -1.4
        return { flat: cutOut([[x - 0.018, y], [x - 0.03, y + end * 0.1], [x + 0.03, y + end * 0.1], [x + 0.018, y]], 0.2), color: trim }
      })),
    ],
  },
  /** Checks and scallops, for a table that stands bare somewhere. */
  tablecloth: {
    habit: 'wrap', width: 1.3, height: 1.1, trunk: 0.65, pegs: 0.56,
    cuts: ({ color, trim }) => {
      const scallop = (x: number, y: number, dx: number, dy: number): Cut => ({ flat: cutOut([[x, y], [x + dx, y + dy], [x + dx * 0.88 - dy * 0.34, y + dy * 0.88 + dx * 0.34], [x + dx * 0.5 - dy * 0.52, y + dy * 0.5 + dx * 0.52], [x + dx * 0.12 - dy * 0.34, y + dy * 0.12 + dx * 0.34]], 0.3), color: trim })
      const out: Cut[] = [{ flat: fields(stops(-0.56, 0.56, 7), stops(0, -0.96, 6)), color: (_, face) => ((Math.floor(face / 14) + Math.floor((face % 14) / 2)) % 2 ? color : PAINT.cream) }]
      for (let i = 0; i < 7; i++) out.push(scallop(0.56 - i * 0.16, -0.96, -0.16, 0))
      for (let i = 0; i < 6; i++) out.push(scallop(0.56, -i * 0.16, 0, -0.16), scallop(-0.56, -0.16 - i * 0.16, 0, 0.16))
      return out
    },
  },
  /** A curtain that still has its rings, so that one hears it come. */
  curtain: {
    habit: 'wrap', width: 1.1, height: 1.25, trunk: 0.55, pegs: 0.49,
    cuts: ({ color, trim }) => [{ flat: fields(stops(-0.55, 0.55, 10), [0, -0.12, -0.4, -0.68, -0.96, -1.12, -1.25]), color: (_, face) => (Math.floor(face / 20) === 0 || Math.floor(face / 20) === 4 ? trim : color) }],
  },
} satisfies Record<string, Pattern>

export type GarmentName = keyof typeof PATTERNS

/** Everything there is to wear, in the order it comes off a line. */
export const GARMENTS = Object.keys(PATTERNS) as GarmentName[]

const TINTS: Record<GarmentName, Colors> = {
  nightshirt: { color: PAINT.cream, trim: PAINT.rose },
  drawers: { color: PAINT.coral, trim: PAINT.cream },
  waistcoat: { color: PAINT.plum, trim: PAINT.lemon },
  shirt: { color: PAINT.turquoise, trim: PAINT.cream },
  jersey: { color: PAINT.cream, trim: PAINT.azure },
  sock: { color: PAINT.crimson, trim: PAINT.lemon },
  petticoat: { color: PAINT.rose, trim: PAINT.bone },
  scarf: { color: PAINT.moss, trim: PAINT.gold },
  tablecloth: { color: PAINT.crimson, trim: PAINT.bone },
  curtain: { color: PAINT.jade, trim: PAINT.ochre },
}

export interface Garment extends Thing {
  readonly name: GarmentName
  /** Changes how it is there; see `Worn` for where its origin is then. */
  wear(on: Worn): void
  readonly worn: Worn
  /** How much of the wind reaches it: 0 a calm hall, 1 the open, more on a kite. */
  wind: number
  /** Where a point of the flat cloth is just now, in the garment's own axes. */
  point(x: number, y: number, out: THREE.Vector3): THREE.Vector3
  /** Hangs it between two points, pegs, hands or horns, in the space its object lives in. */
  between(a: THREE.Vector3, b: THREE.Vector3): void
  /** Lets it come down like a leaf: `k` from 0 (at `from`, its origin) to 1 (a heap at `to`). */
  sink(from: THREE.Vector3, to: THREE.Vector3, k: number): void
  /** The pegs fly off. It is up to the caller where the garment goes then. */
  pop(): void
}

const AIR = new THREE.Vector2()
const LEAF = new THREE.Euler()

/** Half the turn round a body, for the front from left to right over the outside, for the back on through the inside. */
const round = (share: number, face: number): number => (face > 0 ? share : 2 - share) * (Math.PI / 2)

/** A garment. The same name, colours and phase always move alike. `pegged` shows its two pegs. */
export function garment(name: GarmentName, { color = TINTS[name].color, trim = TINTS[name].trim, worn = 'hung' as Worn, wind = 1, phase = 0, pegged = false }: { color?: string; trim?: string; worn?: Worn; wind?: number; phase?: number; pegged?: boolean } = {}): Garment {
  const { cuts, habit, width, height, trunk, pegs }: Pattern = PATTERNS[name]
  const cloth = new Cloth(cuts({ color, trim }), { thick: 0.03, hem: 0.12 })
  const root = new THREE.Group()
  root.add(cloth.mesh)
  // What the moving cloth reads. Nothing else changes from frame to frame.
  const now = { time: phase, blow: 0, side: 0, air: 1, dx: 1, dz: 0 }

  const hangs: Drape = (x, y, _, out) => {
    const s = -y / height
    const theta = THREE.MathUtils.clamp(now.blow, -1.15, 1.15) * (0.3 + 0.7 * s)
    const u = x / pegs
    const droop = 0.05 * Math.max(0, 1 - u * u) * Math.max(0, 1 - s * 2)
    const pleat = name === 'curtain' ? 0.045 * Math.sin(x * 34.3) * (0.5 + 0.5 * s) : 0
    const wave = Math.sin(5 * x - 6 * y - 4.4 * now.time + phase) * 0.05 * s * (0.35 + Math.abs(now.blow))
    out.set(x + now.side * 0.22 * s * s * height, height + y * Math.cos(theta) - droop, -y * Math.sin(theta) + wave + pleat)
  }
  const streams: Drape = (x, y, _, out) => {
    const beyond = Math.max(0, Math.abs(x) - trunk)
    const along = -y + beyond * 0.85
    const lively = Math.min(1.2, now.air)
    const fall = 0.12 + 1.3 * Math.max(0, 1 - lively)
    const wave = Math.sin(along * 5.2 - now.time * 7.5 + phase) * 0.15 * (along / (0.5 + along)) * lively
    const flat = along * Math.cos(fall)
    out.set(now.dx * flat - now.dz * wave, Math.sign(x) * (Math.min(Math.abs(x), trunk) + beyond * 0.4) - along * Math.sin(fall) + 0.03 * Math.sin(along * 9 - now.time * 9), now.dz * flat + now.dx * wave)
  }
  const falls: Drape = (x, y, _, out) => {
    const v = -y - height / 2
    const r = (x * x + v * v) / (height * height * 0.25)
    out.set(x * 0.95, 0.2 * r * (1 + 0.3 * Math.sin(now.time * 5 + phase)) - 0.1 + 0.04 * Math.sin(x * 8 + now.time * 6), v * 0.92 + 0.05 * Math.sin(now.time * 4 + x * 3))
  }
  const lies: Drape = (x, y, _, out) => {
    const v = -y / height - 0.5
    const ridge = Math.abs(Math.sin(x * 6.5 + v * 5 + phase)) * 0.09 + Math.abs(Math.sin(v * 9 - x * 3)) * 0.06
    out.set(x * 0.72 + 0.05 * Math.sin(v * 11), 0.02 + ridge * (1 - 0.6 * Math.min(1, Math.hypot(x / (width / 2), v * 2))), v * Math.min(0.75, height * 0.6) + 0.05 * Math.sin(x * 9))
  }

  // On an animal: the trunk lies along z, neck at +z, and the garment goes round it, its front upwards.
  const onBeast: Record<Habit, Drape> = {
    body: (x, y, face, out) => {
      const s = -y / height
      const beyond = Math.max(0, Math.abs(x) - trunk)
      if (beyond > 0) {
        // Sleeves have nothing to do and dangle beside the forelegs.
        const down = beyond * 1.05
        out.set(Math.sign(x) * (0.33 + 0.04 * Math.sin(beyond * 7)), 0.72 - down, 0.2 - (-y - beyond * 0.55 - 0.15) * 0.5 + down * 0.25 * Math.sin(now.time * 5 + Math.sign(x)))
        return
      }
      const a = round(THREE.MathUtils.clamp(x / trunk, -1, 1), face)
      const z = 0.33 - s * Math.min(0.8, height * 0.68)
      const collar = 1 - THREE.MathUtils.smoothstep(s, 0, 0.15)
      const r = fleece(z) * (1 + 0.1 * Math.max(0, s - 0.6)) + 0.008 * Math.sin(now.time * 9 + s * 5)
      const [ax, ay] = [Math.sin(a) * r, 0.775 + Math.cos(a) * r * 0.93]
      out.set(ax + (Math.sin(a) * 0.125 - ax) * collar, ay + (0.93 + Math.cos(a) * 0.12 - ay) * collar, z + (0.4 - Math.cos(a) * 0.05 - z) * collar)
    },
    legs: (x, y, face, out) => {
      const d = -y
      const leg = THREE.MathUtils.smoothstep(d, 0.34, 0.5)
      const a = round(THREE.MathUtils.clamp(x / trunk, -1, 1), face)
      const b = round(THREE.MathUtils.clamp((Math.abs(x) - 0.165) / 0.1, -1, 1), face)
      const z = 0.06 - d * 1.25
      const r = fleece(z)
      const [bx, by] = [Math.sin(a) * r, 0.775 + Math.cos(a) * r * 0.93]
      const [lx, ly, lz] = [Math.sign(x) * (0.13 + Math.sin(b) * 0.1), 0.62 - (d - 0.4) * 0.76, -0.24 + Math.cos(b) * 0.1]
      out.set(bx + (lx - bx) * leg, by + (ly - by) * leg, z + (lz - z) * leg)
    },
    // A petticoat makes a splendid ruff.
    skirt: (x, y, face, out) => {
      const s = -y / height
      const a = round(THREE.MathUtils.clamp(x / (0.2 + 0.3 * s), -1, 1), face)
      const r = 0.12 + 0.32 * s
      out.set(Math.sin(a) * r, 0.9 + Math.cos(a) * r, 0.3 + s * 0.22 - Math.cos(a) * r * 0.35 + 0.02 * Math.sin(now.time * 6 + a * 4) * s)
    },
    wrap: (x, y, _, out) => {
      const a = (x / trunk) * 2.1
      const s = -y / height
      const z = 0.3 - s * 0.8
      const r = fleece(z) + 0.012 * Math.sin(a * 7)
      const over = Math.max(0, Math.abs(a) - Math.PI / 2)
      const b = THREE.MathUtils.clamp(a, -Math.PI / 2, Math.PI / 2)
      out.set(Math.sin(b) * r * (1 + over * 0.15), 0.775 + Math.cos(b) * r * 0.93 - over * 0.36, z)
    },
    scarf: (x, y, _, out) => wound(-y / height, x, 0.95, 0.33, 0.12, out),
  }
  // On a person, who shows the front to +z here.
  const onPerson: Record<Habit, Drape> = {
    body: (x, y, face, out) => {
      const s = -y / height
      const beyond = Math.max(0, Math.abs(x) - trunk)
      const a = round(THREE.MathUtils.clamp(x / trunk, -1, 1), face)
      const wide = 0.215 + 0.1 * s * height
      const deep = 0.17 + 0.12 * s * height + 0.02 * Math.sin(now.time * 5) * s
      out.set(Math.sin(a) * wide * Math.min(1, 0.55 + s * 6), 1.47 + y * 0.92, Math.cos(a) * deep * Math.min(1, 0.6 + s * 5))
      if (beyond > 0) out.set(Math.sign(x) * (0.23 + 0.12 * beyond), 1.41 - beyond * 1.05, 0.01 + (-y - beyond * 0.6 - 0.14) * 0.5)
    },
    legs: (x, y, face, out) => {
      const d = -y
      const leg = THREE.MathUtils.smoothstep(d, 0.3, 0.45)
      const a = round(THREE.MathUtils.clamp(x / trunk, -1, 1), face)
      const b = round(THREE.MathUtils.clamp((Math.abs(x) - 0.165) / 0.1, -1, 1), face)
      const [lx, lz] = [Math.sign(x) * (0.115 + Math.sin(b) * 0.115), Math.cos(b) * 0.13]
      out.set(Math.sin(a) * 0.235 * (1 - leg) + lx * leg, 1.08 - d * 0.92, Math.cos(a) * 0.2 * (1 - leg) + lz * leg)
    },
    skirt: (x, y, face, out) => {
      const s = -y / height
      const a = round(THREE.MathUtils.clamp(x / (0.2 + 0.3 * s), -1, 1), face)
      const r = 0.22 + 0.22 * s
      out.set(Math.sin(a) * r, 1.04 + y * 0.95, Math.cos(a) * r * 0.9 + 0.02 * Math.sin(now.time * 5 + a * 3) * s)
    },
    // Once round under the arms, held shut in front.
    wrap: (x, y, _, out) => {
      const s = -y / height
      const a = (x / trunk) * 3.35
      const r = 0.225 + 0.09 * s + 0.018 * Math.sin(a * 6) * (0.3 + s) + 0.012 * (a / 3.35)
      out.set(-Math.sin(a) * r * 1.08, 1.33 + y * 0.93, -Math.cos(a) * r)
    },
    scarf: (x, y, _, out) => wound(-y / height, x, 1.47, 0, 0.115, out),
  }

  const pinned = new THREE.Group()
  if (pegged) {
    for (const s of [-1, 1]) {
      const peg = piece('peg', {}, (a) => {
        for (const side of [-1, 1]) a.add(rod([side * 0.012, 0.05, 0.022 * side], [side * 0.004, -0.07, 0.026 * side], 0.014, 0.012, 5), PAINT.wood, FLAT)
        a.add(rod([-0.02, 0.0, 0], [0.02, 0.0, 0], 0.014, 0.014, 5), PAINT.iron, FLAT)
      }).clone()
      peg.userData.side = s
      pinned.add(peg)
    }
    root.add(pinned)
  }
  let popped = -1
  const rings = new THREE.Group()
  if (name === 'curtain') {
    for (let i = 0; i < 6; i++) rings.add(piece('curtain.ring', {}, (a) => a.add(new THREE.TorusGeometry(0.05, 0.012, 6, 12), PAINT.gold, FLAT)).clone())
    root.add(rings)
  }

  let state = worn
  const pose = (): Drape => (state === 'hung' ? hangs : state === 'mast' ? streams : state === 'beast' ? onBeast[habit] : state === 'person' ? onPerson[habit] : state === 'falling' ? falls : lies)
  const FILL: Record<Worn, number> = { hung: 0.05, mast: 0.075, beast: 0.004, person: 0.004, falling: 0.06, ground: 0.006 }
  const { grips } = { grips: { right: new THREE.Vector3(pegs, height, 0), left: new THREE.Vector3(-pegs, height, 0) } }

  const settle = (): void => {
    const drape = pose()
    cloth.drape(drape, FILL[state] * (state === 'hung' || state === 'mast' ? 0.45 + 0.65 * Math.min(1.2, now.air) : 1))
    if (state === 'hung') {
      drape(pegs, 0, 1, grips.right)
      drape(-pegs, 0, 1, grips.left)
    } else if (state === 'mast') {
      // Whoever wants it takes it by its lowest seam.
      drape(trunk * 0.6, -height * 0.96, 1, grips.left)
      drape(-trunk * 0.6, -height * 0.96, 1, grips.right)
    }
    for (const peg of pinned.children) {
      if (popped >= 0) continue
      const s = peg.userData.side as number
      drape(s * pegs, -0.01, 1, peg.position)
      peg.visible = state === 'hung' || state === 'mast'
      peg.rotation.set(0, 0, state === 'mast' ? Math.PI / 2 : 0)
    }
    rings.children.forEach((ring, i) => {
      drape(-0.5 + i * 0.2, 0, 1, ring.position)
      ring.position.y += 0.035
      ring.rotation.y = state === 'hung' ? 1.2 : (i - 2.5) * 0.9
    })
  }

  const out = asThing(name, root, { carry: 'front', radius: Math.min(0.32, pegs), height, stuff: 'cloth', weight: 0.08, grips: [[pegs, height, 0], [-pegs, height, 0]], hook: [0, height, 0] }, {
    name,
    wind,
    get worn() {
      return state
    },
    wear(on: Worn) {
      state = on
      settle()
    },
    point(x: number, y: number, into: THREE.Vector3) {
      pose()(x, y, 1, into)
      return into
    },
    between(a: THREE.Vector3, b: THREE.Vector3) {
      const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z]
      const flat = Math.hypot(dx, dz) || 1
      root.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(dy, flat), 'YXZ')
      root.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
      // Down from the line by the height, square to it.
      const tilt = Math.atan2(dy, flat)
      root.position.y -= height * Math.cos(tilt)
      root.position.x += (height * Math.sin(tilt) * dx) / flat
      root.position.z += (height * Math.sin(tilt) * dz) / flat
    },
    sink(from: THREE.Vector3, to: THREE.Vector3, k: number) {
      const on: Worn = k >= 1 ? 'ground' : 'falling'
      if (state !== on) state = on
      const swing = Math.sin(k * 9 + phase) * (1 - k)
      root.position.lerpVectors(from, to, k)
      root.position.x += swing * 0.7
      root.position.z += Math.cos(k * 7 + phase) * (1 - k) * 0.4 * Math.min(1, k * 6)
      root.position.y += 0.25 * Math.abs(swing) * (1 - k)
      root.quaternion.setFromEuler(LEAF.set(Math.cos(k * 7 + phase) * 0.5 * (1 - k), phase + k * 2, -swing * 0.8))
      settle()
    },
    pop() {
      if (popped < 0) popped = 0
    },
    update(dt: number, time: number) {
      now.time = time
      if (popped >= 0 && popped < 1.2) {
        popped += dt
        for (const peg of pinned.children) {
          const s = peg.userData.side as number
          peg.position.x += s * 1.9 * dt
          peg.position.y += (2.6 - 9 * popped) * dt
          peg.position.z += 0.8 * dt
          peg.rotation.x += 14 * dt
          peg.rotation.z += s * 9 * dt
          peg.visible = popped < 1.1
        }
      }
      if (state === 'ground') return
      windOn(root, AIR)
      const blow = gust(time, phase) * out.wind
      now.air = blow
      const strength = Math.hypot(AIR.x, AIR.y) || 1
      now.dx = AIR.x / strength
      now.dz = AIR.y / strength
      now.blow = AIR.y * blow * 0.55
      now.side = AIR.x * blow * 0.6
      settle()
    },
  }) as Garment
  settle()
  return out
}

/** How far the fleece of an animal reaches from its middle at a place along its trunk, with room for the garment. */
const fleece = (z: number): number => 0.37 * Math.sqrt(Math.max(0.12, 1 - ((z + 0.03) / 0.54) ** 2))

/** Once and a half round a neck, both ends hanging down in front (+z). `t` runs along it, `x` across. */
function wound(t: number, x: number, neck: number, ahead: number, radius: number, out: THREE.Vector3): void {
  const free = 0.3
  if (t < free || t > 1 - free) {
    const end = t < free ? free - t : t - (1 - free)
    const s = t < free ? 1 : -1
    out.set(s * 0.06 + x * 0.9 * s, neck - 0.03 - end * 1.45, ahead + radius + 0.06 + end * 0.05 + (s > 0 ? 0.03 : 0))
    return
  }
  const a = ((t - free) / (1 - 2 * free)) * Math.PI * 3
  const r = radius + 0.03 + 0.03 * Math.sin(a * 0.5) + (Math.abs(x) < 0.05 ? 0.02 : 0)
  out.set(Math.sin(a) * r, neck + x * 0.55 + 0.04 * Math.cos(a / 1.5), ahead + Math.cos(a) * r)
}

/** Dresses somebody. Call it on every frame after the person has been placed; the garment has to live in the same space. */
export function dress(figure: Figure, worn: Garment): void {
  const { object } = worn
  if (worn.worn !== 'person') worn.wear('person')
  object.position.copy(figure.object.position)
  object.rotation.set(0, figure.object.rotation.y + Math.PI, 0)
  object.scale.copy(figure.object.scale)
}
