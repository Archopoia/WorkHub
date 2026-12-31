import * as THREE from 'three'
import { createRng, type Rng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { OVAL, PADDLE, Sculpt, blend } from './Sculpt'

/**
 * The plants themselves. Crowns of the wet species are painted in pale neutrals, because
 * each region tints them through the instance colour; dry species carry their own colours.
 * Every plant stands on y = 0 with its foot below ground.
 *
 * The pen draws every contour equally thick, near or far. So plants are built from a few
 * broad shapes, and those that are seen from afar have a second version with fewer lines.
 */

type Point = readonly [number, number, number]

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)
const TAU = Math.PI * 2

/** Neutral values that take the colour of the region. */
const PALE = '#f8f8f8'
const SOFT = '#e6e6ea'
const SHADE = '#cdc8da'
/** Average of the regional crown tints: bark and fruit are mixed so that they look right under it. */
const TINT = '#a9c6a4'
/** Stems and foot leaves of flowers: takes a breath of the petals' colour. */
const STEM = '#93b58a'

/** A blade or stalk drawn as one three-sided stroke that keeps its thickness from every side. */
function stroke(s: Sculpt, from: Point, yaw: number, length: number, rise: number, bend: number, thick: number, color: string, part: number, heart: Point, steps = 3): THREE.Vector3 {
  const points: THREE.Vector3[] = [V(...from)]
  for (let k = 0; k < 3; k++) {
    const a = rise - bend * Math.pow((k + 0.5) / 3, 1.2)
    const last = points[k] as THREE.Vector3
    points.push(V(last.x + (Math.sin(yaw) * Math.cos(a) * length) / 3, last.y + (Math.sin(a) * length) / 3, last.z + (Math.cos(yaw) * Math.cos(a) * length) / 3))
  }
  s.tube(points, (t) => thick * (t < 0.3 ? 0.8 + 0.2 * (t / 0.3) : Math.pow(1 - (t - 0.3) / 0.7, 0.7) + 0.02), { color, part, sides: 3, steps, point: true, soft: 0.8, heart })
  return points[3] as THREE.Vector3
}

/** Leaves around the foot of a flower. */
function rosette(s: Sculpt, rng: Rng, count: number, length: number): void {
  for (let i = 0; i < count; i++) {
    s.leaf({ at: [0, -0.06, 0], yaw: (i / count) * TAU + rng.range(-0.25, 0.25), length: length * rng.range(0.85, 1.15), width: 0.13, rise: 1.05, bend: 1.15, steps: 3, outline: (t) => (t > 0.99 ? 0 : 1 - 0.2 * t), color: STEM, part: 2, flat: true, soft: 0.8, heart: [0, -0.5, 0] })
  }
}

const PALM_TOP: Point = [1.3, 8.7, 0.15]
const PALM_FRONDS: ReadonlyArray<{ yaw: number; length: number; rise: number; bend: number }> = [
  ...Array.from({ length: 9 }, (_, i) => {
    const low = i % 2 === 0
    return { yaw: (i / 9) * TAU + 0.12 * Math.sin(i * 2.4), length: (low ? 4.9 : 4.4) + 0.3 * Math.sin(i * 1.7), rise: low ? 0.6 : 1.04, bend: low ? 1.85 : 2.0 }
  }),
  // One frond stands up like the plume of a helmet.
  { yaw: 0.9, length: 3.2, rise: 1.62, bend: 1.5 },
]

/** Tall palm with feathered fronds, one of them upright like the plume of a helmet. */
export function palm(): THREE.BufferGeometry {
  const s = new Sculpt(TINT)
  const bark = s.own('#d0a27f')
  const ringed = s.own('#b5836b')
  const top = V(...PALM_TOP)
  s.tube([V(-0.02, -1.4, 0), V(0.02, 0, 0), V(0.45, 2.7, 0.12), V(1.05, 5.9, 0.2), top], (t) => 0.2 + 0.3 * Math.pow(1 - t, 3.4) + 0.06 * Math.pow(t, 8), { color: bark, part: 1, sides: 8, steps: 11, bands: [bark, ringed] })
  const heart: Point = [top.x, top.y - 1.9, top.z]
  const feather = (t: number): number => (t > 0.99 ? 0 : 0.4 + 0.75 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.9)), 0.7))
  PALM_FRONDS.forEach((f, i) => {
    s.leaf({ at: [top.x, top.y - 0.02, top.z], yaw: f.yaw, length: f.length, width: 0.78, rise: f.rise, bend: f.bend, teeth: 6, notch: 0.5, outline: feather, fold: -0.3, color: PALE, half: SOFT, under: SHADE, part: 4 + i, soft: 0.4, heart })
  })
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5
    s.ball([top.x + Math.sin(a) * 0.42, top.y - 0.45 - (i % 2) * 0.2, top.z + Math.cos(a) * 0.42], 0.34, s.own(PAINT.coral), 50 + i, { sides: 8, rows: 5 })
  }
  return s.build()
}

/** The same palm from afar: trunk and a star of arching strokes. */
export function palmFar(): THREE.BufferGeometry {
  const s = new Sculpt(TINT)
  const top = V(...PALM_TOP)
  s.tube([V(-0.2, -3, 0), V(0.45, 2.7, 0.12), V(1.05, 5.9, 0.2), top], (t) => 0.44 - 0.17 * t, { color: s.own('#c49775'), part: 1, sides: 4, steps: 3 })
  for (const f of PALM_FRONDS) stroke(s, [top.x, top.y - 0.15, top.z], f.yaw, f.length * 0.98, f.rise, f.bend, 0.5, PALE, 4, [top.x, top.y - 2.4, top.z], 3)
  return s.build()
}

const CANOPIES = [
  { at: V(0.5, 7.4, -0.3), r: 4.1, tilt: [0.03, 0, -0.05] as const },
  { at: V(-2.7, 5.6, 1.4), r: 2.8, tilt: [0.08, 0, 0.08] as const },
  { at: V(3.0, 5.0, 1.8), r: 2.25, tilt: [0.1, 0, -0.09] as const },
]
const FORK = V(0.25, 3.3, 0.1)

/** Flat umbrella tree: three canopies like parasols, each on its own strut. */
export function umbrellaTree(): THREE.BufferGeometry {
  const s = new Sculpt(TINT)
  const bark = s.own('#c08f80')
  s.tube([V(0, -1.4, 0), V(0, 0, 0), V(-0.22, 1.6, 0.1), FORK], (t) => 0.25 + 0.42 * Math.pow(1 - t, 2.6), { color: bark, part: 1, sides: 9, steps: 6, flute: (a) => 1 + 0.13 * Math.sin(a * 3) })
  CANOPIES.forEach((p, i) => {
    const knee = V((FORK.x + p.at.x) / 2 + (p.at.x - FORK.x) * 0.16, FORK.y + (p.at.y - FORK.y) * 0.42, (FORK.z + p.at.z) / 2 + (p.at.z - FORK.z) * 0.16)
    s.tube([FORK.clone().add(V(0, -0.35, 0)), knee, p.at.clone().add(V(0, -0.1, 0))], (t) => 0.21 - 0.08 * t, { color: bark, part: 1, sides: 6, steps: 5 })
    s.plate([p.at.x, p.at.y, p.at.z], p.r, {
      rise: p.r * 0.2,
      drop: 0.28,
      sides: 20,
      hollow: p.r * 0.1,
      scallop: (a) => 1 + 0.05 * Math.sin(a * 5 + i * 2) + 0.03 * Math.sin(a * 9 + 1 + i),
      top: [PALE],
      rim: SOFT,
      under: [SHADE, SOFT, SHADE, SOFT, SHADE, SOFT, SHADE, SOFT, SHADE, SOFT],
      part: 10 + i * 4,
      turn: p.tilt,
    })
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.4 + i
      const reach = p.r * 0.62
      s.tube([p.at.clone().add(V(0, -0.8, 0)), p.at.clone().add(V(Math.sin(a) * reach, -0.16, Math.cos(a) * reach))], (t) => 0.085 - 0.03 * t, { color: bark, part: 1, sides: 4, steps: 1 })
    }
  })
  return s.build()
}

/** The umbrella tree from afar. */
export function umbrellaTreeFar(): THREE.BufferGeometry {
  const s = new Sculpt(TINT)
  const bark = s.own('#b98a7a')
  s.tube([V(0, -3, 0), V(-0.2, 1.6, 0.1), FORK], (t) => 0.55 - 0.22 * t, { color: bark, part: 1, sides: 4, steps: 2 })
  CANOPIES.forEach((p, i) => {
    s.tube([FORK, p.at], () => 0.26, { color: bark, part: 1, sides: 3, steps: 1 })
    s.star([p.at.x, p.at.y - 0.12, p.at.z], p.r, { petals: 6, waist: 0.95, rise: p.r * 0.24, hollow: p.r * 0.06, top: PALE, under: SHADE, part: 10 + i * 4, turn: p.tilt })
  })
  return s.build()
}

const JAR: ReadonlyArray<readonly [number, number]> = [
  [1.42, -1.3],
  [1.2, 0],
  [1.05, 0.4],
  [1.38, 1.35],
  [1.5, 2.1],
  [1.4, 2.8],
  [1.46, 2.92],
  [1.12, 3.6],
  [0.66, 4.4],
  [0.42, 5.1],
  [0.4, 5.5],
  [0.58, 5.72],
  [0.48, 5.98],
  [0.0001, 6.1],
]
const JAR_LEAVES: ReadonlyArray<{ yaw: number; length: number; width: number; rise: number; bend: number }> = Array.from({ length: 10 }, (_, i) => {
  const up = i % 2 === 1
  return { yaw: (i / 10) * TAU + 0.1 * Math.sin(i * 3.1), length: up ? 2.9 : 3.4, width: up ? 0.7 : 0.82, rise: up ? 1.3 : 0.82, bend: up ? 0.95 : 1.65 }
})

/** A tree that is mostly a jar of water: amphora trunk, a crest of broad leaves, hanging bells. */
export function bottleTree(): THREE.BufferGeometry {
  const s = new Sculpt(TINT)
  const skin = s.own(PAINT.cream)
  const band = s.own(PAINT.clay)
  s.lathe(JAR, { colors: [skin, skin, skin, skin, skin, band, skin, skin, skin, skin, band, band, band], part: 1, sides: 18, flute: (a, y) => 1 + 0.03 * Math.sin(a * 4 + y * 0.9) })
  // Buttress roots clutch the sand.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3
    s.tube([V(Math.sin(a) * 0.85, 0.8, Math.cos(a) * 0.85), V(Math.sin(a) * 1.4, 0.25, Math.cos(a) * 1.4), V(Math.sin(a + 0.15) * 2.1, -0.4, Math.cos(a + 0.15) * 2.1)], (t) => 0.3 - 0.17 * t, { color: skin, part: 2, sides: 6, steps: 4 })
  }
  const heart: Point = [0, 4.9, 0]
  JAR_LEAVES.forEach((l, i) => {
    s.leaf({ at: [0, 5.86, 0], yaw: l.yaw, length: l.length, width: l.width, rise: l.rise, bend: l.bend, steps: 5, outline: PADDLE, fold: 0.24, color: PALE, half: SOFT, under: SHADE, part: 5 + i, soft: 0.4, heart })
  })
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.9
    const x = Math.sin(a) * 1.25
    const z = Math.cos(a) * 1.25
    const low = 4.95 - i * 0.24
    s.tube([V(x * 0.3, 5.86, z * 0.3), V(x, 6.05, z), V(x * 1.12, low, z * 1.12)], () => 0.05, { color: band, part: 30, sides: 4, steps: 4 })
    s.lathe([[0.42, -0.6], [0.32, -0.4], [0.2, 0.02], [0.0001, 0.12]], { colors: [s.own(PAINT.gold)], part: 31, sides: 8, matrix: new THREE.Matrix4().makeTranslation(x * 1.12, low, z * 1.12) })
  }
  return s.build()
}

/** The bottle tree from afar. */
export function bottleTreeFar(): THREE.BufferGeometry {
  const s = new Sculpt(TINT)
  s.lathe([[1.5, -3], [1.08, 0.4], [1.5, 2.1], [1.12, 3.6], [0.42, 5.1], [0.5, 6]], { colors: [s.own(PAINT.cream)], part: 1, sides: 8 })
  const heart: Point = [0, 4.7, 0]
  JAR_LEAVES.forEach((l, i) => {
    if (i % 5 < 4) s.leaf({ at: [0, 5.86, 0], yaw: l.yaw, length: l.length, width: l.width, rise: l.rise, bend: l.bend, steps: 3, outline: PADDLE, color: PALE, under: SOFT, part: 5, soft: 0.8, heart, flat: true })
  })
  return s.build()
}

/** Reeds that end in a crook, each crook carrying a lantern of seeds. */
export function reeds(): THREE.BufferGeometry {
  const s = new Sculpt(TINT)
  const rng = createRng('reeds')
  const heart: Point = [0, 0.2, 0]
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + rng.range(-0.3, 0.3)
    const r = i === 0 ? 0 : rng.range(0.2, 0.42)
    const h = [2.7, 2.0, 2.35, 1.7][i] as number
    const x = Math.sin(a) * r
    const z = Math.cos(a) * r
    const dx = Math.sin(a + rng.range(-0.5, 0.5))
    const dz = Math.cos(a + rng.range(-0.5, 0.5))
    s.tube([V(x, -0.4, z), V(x + dx * 0.05, h * 0.6, z + dz * 0.05), V(x + dx * 0.16, h, z + dz * 0.16), V(x + dx * 0.44, h + 0.08, z + dz * 0.44), V(x + dx * 0.54, h - 0.14, z + dz * 0.54)], (t) => 0.075 - 0.03 * t, { color: SOFT, part: 1, sides: 4, steps: 8, soft: 0.5, heart })
    s.ball([x + dx * 0.54, h - 0.36, z + dz * 0.54], 0.2, s.own(PAINT.gold), 3, { squash: [0.85, 1.45, 0.85], sides: 7, rows: 5 })
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.35
    s.leaf({ at: [Math.sin(a) * 0.12, -0.15, Math.cos(a) * 0.12], yaw: a, length: rng.range(1.6, 2.1), width: 0.14, rise: 1.38, bend: rng.range(0.7, 1.1), steps: 4, outline: (t) => (t > 0.99 ? 0 : 1 - 0.3 * t), color: PALE, under: PALE, part: 2, soft: 0.75, heart: [0, -0.6, 0], flat: true })
  }
  return s.build()
}

/** Broad round leaves held up on stalks above the water, and one flower that opens like a cup. */
export function waterPlant(): THREE.BufferGeometry {
  const s = new Sculpt(TINT)
  const pads = [
    [0.05, 1.45, 0.0, 0.82, 0.5],
    [-1.05, 0.95, 0.4, 0.74, 0.6],
    [1.0, 0.8, 0.55, 0.7, 0.6],
    [0.25, 0.55, -1.15, 0.76, 0.55],
  ] as const
  pads.forEach(([x, y, z, r, lean], i) => {
    s.tube([V(x * 0.15, -0.5, z * 0.15), V(x * 0.6, y * 0.55, z * 0.6), V(x, y - 0.05, z)], () => 0.06, { color: SHADE, part: 1, sides: 3, steps: 3 })
    const yaw = i === 0 ? 2.4 : Math.atan2(x, z)
    const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, yaw, 0, 'YXZ')))
    // A bite out of the rim, where the stalk meets the leaf.
    s.plate([x, y, z], r, { rise: -r * 0.24, drop: 0, sides: 14, scallop: (a) => (Math.abs(a - Math.PI) < 0.25 ? 0.4 : 1 + 0.04 * Math.sin(a * 5)), top: [PALE], under: [SHADE], part: 4 + i * 4, turn: [turn.x, turn.y, turn.z] })
  })
  const at: Point = [-0.4, 1.75, 1.0]
  s.tube([V(-0.1, -0.5, 0.2), V(-0.3, 0.8, 0.8), V(at[0], at[1], at[2])], () => 0.055, { color: SHADE, part: 1, sides: 3, steps: 3 })
  for (let i = 0; i < 6; i++) s.leaf({ at, yaw: (i / 6) * TAU, length: 0.68, width: 0.27, rise: 0.72, bend: -0.5, steps: 2, outline: OVAL, color: s.own('#f3c3bb'), under: s.own(PAINT.coral), part: 40, soft: 0.4, heart: [at[0], at[1] - 0.2, at[2]], flat: true })
  s.ball([at[0], at[1] + 0.16, at[2]], 0.17, s.own(PAINT.gold), 44, { sides: 6, rows: 4 })
  return s.build()
}

/** Low shrub of a few enormous paddle leaves. */
export function bigLeafShrub(): THREE.BufferGeometry {
  const s = new Sculpt(TINT)
  const rng = createRng('shrub')
  const heart: Point = [0, -0.3, 0]
  const rings = [
    { n: 6, rise: 0.78, bend: 1.3, length: 2.0, width: 0.6, y: 0.0 },
    { n: 3, rise: 1.2, bend: 0.95, length: 2.15, width: 0.54, y: 0.1 },
  ]
  rings.forEach((ring, k) => {
    for (let i = 0; i < ring.n; i++) {
      s.leaf({ at: [0, ring.y - 0.1, 0], yaw: ((i + k * 0.5) / ring.n) * TAU + rng.range(-0.18, 0.18), length: ring.length * rng.range(0.88, 1.12), width: ring.width, rise: ring.rise + rng.range(-0.1, 0.1), bend: ring.bend, steps: 5, outline: PADDLE, fold: 0.3, roll: rng.range(-0.18, 0.18), color: PALE, half: SOFT, under: SHADE, part: 2, soft: 0.5, heart })
    }
  })
  // One young leaf still rolled up.
  s.tube([V(0, 0, 0), V(0.08, 1.2, 0.05), V(0.02, 2.2, 0.1)], (t) => 0.06 + 0.12 * Math.sin(Math.PI * Math.min(1, t * 0.9)), { color: s.own(PAINT.lemon), part: 1, sides: 5, steps: 4, point: true })
  return s.build()
}

const GRASS_BLADES = Array.from({ length: 6 }, (_, i) => {
  const steep = i % 2 === 0
  return { yaw: (i / 6) * TAU + 0.2 * Math.sin(i * 2.9), length: steep ? 1.12 : 0.92, rise: steep ? 1.32 : 1.0, bend: steep ? 0.8 : 1.05 }
})
const grassOutline = (t: number): number => (t > 0.99 ? 0 : 1.05 - 0.35 * t)

/** Clump of broad grass blades with a few long ones and one heavy ear. */
export function grass(): THREE.BufferGeometry {
  const s = new Sculpt(TINT)
  const heart: Point = [0, -0.6, 0]
  GRASS_BLADES.forEach((b, i) => {
    s.leaf({ at: [Math.sin(b.yaw) * 0.05, -0.08, Math.cos(b.yaw) * 0.05], yaw: b.yaw, length: b.length, width: 0.17, rise: b.rise, bend: b.bend, steps: 4, outline: grassOutline, color: i % 2 ? SOFT : PALE, under: SOFT, part: 1, flat: true, soft: 0.7, heart })
  })
  for (let i = 0; i < 3; i++) stroke(s, [0, -0.05, 0], i * 2.2 + 0.3, 1.45 - i * 0.12, 1.42, 1.0, 0.05, SOFT, 1, heart, 3)
  const tip = stroke(s, [0, 0, 0], 0.8, 1.65, 1.45, 0.7, 0.04, SOFT, 1, heart, 2)
  s.ball([tip.x, tip.y - 0.02, tip.z], 0.12, s.own(PAINT.lemon), 2, { squash: [0.8, 2.0, 0.8], sides: 6, rows: 4, turn: [0.42, 0, -0.43] })
  return s.build()
}

/** The same clump from afar: one crown of colour. */
export function grassFar(): THREE.BufferGeometry {
  const s = new Sculpt(TINT)
  for (const b of GRASS_BLADES) s.leaf({ at: [Math.sin(b.yaw) * 0.05, -0.2, Math.cos(b.yaw) * 0.05], yaw: b.yaw, length: b.length * 1.1, width: 0.24, rise: b.rise, bend: b.bend, steps: 2, outline: grassOutline, color: PALE, under: PALE, part: 1, flat: true, soft: 0.92, heart: [0, -0.8, 0] })
  return s.build()
}

/** Bold open flowers: one star of broad petals around a dark eye. */
export function discFlower(): THREE.BufferGeometry {
  const s = new Sculpt('#f0c4ae')
  const heads = [
    [0.04, 1.12, 0.04, 0.44, 0.6, 0.4],
    [-0.46, 0.74, 0.2, 0.36, 0.85, -1.3],
    [0.38, 0.52, -0.3, 0.32, 0.9, 2.2],
  ] as const
  heads.forEach(([x, y, z, r, tilt, yaw], i) => {
    s.tube([V(x * 0.2, -0.1, z * 0.2), V(x * 0.75, y * 0.6, z * 0.7), V(x, y, z)], () => 0.032, { color: STEM, part: 1, sides: 3, steps: 2 })
    const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ')))
    s.star([x, y, z], r, { petals: 5, waist: 0.52, round: true, rise: -r * 0.14, top: PALE, under: SOFT, part: 4 + i * 4, turn: [turn.x, turn.y, turn.z] })
    const out = V(0, 1, 0).applyEuler(turn)
    s.ball([x + out.x * 0.02, y + out.y * 0.02, z + out.z * 0.02], r * 0.38, s.own(PAINT.plum), 20 + i, { squash: [1, 0.6, 1], sides: 7, rows: 3, turn: [turn.x, turn.y, turn.z] })
  })
  rosette(s, createRng('disc'), 4, 0.62)
  return s.build()
}

/** Tall stems with round seed capsules, each wearing a small crown. */
export function globeFlower(): THREE.BufferGeometry {
  const s = new Sculpt('#f0c4ae')
  const heads = [
    [0.09, 1.36, 0.02, 0.27],
    [-0.36, 0.84, 0.16, 0.21],
  ] as const
  heads.forEach(([x, y, z, r], i) => {
    s.tube([V(x * 0.15, -0.1, z * 0.15), V(x * 0.7, y * 0.55, z * 0.7), V(x, y, z)], () => 0.032, { color: STEM, part: 1, sides: 3, steps: 2 })
    s.ball([x, y, z], r, PALE, 4 + i, { sides: 10, rows: 7 })
    s.star([x, y + r * 0.95, z], r * 0.72, { petals: 5, waist: 0.6, rise: -r * 0.12, top: s.own(PAINT.gold), under: s.own(PAINT.ochre), part: 10 + i * 2, turn: [0.1, i, 0.12] })
  })
  rosette(s, createRng('globe'), 4, 0.8)
  return s.build()
}

/** A hummock that has swallowed a carved stone ring of the old waterworks. */
export function vineMound(): THREE.BufferGeometry {
  const s = new Sculpt()
  const rng = createRng('mound')
  const heart: Point = [0, -1.4, 0]
  const ring = new THREE.Matrix4().compose(V(0.3, 1.2, -0.1), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0.5, 0.3)), V(1, 1, 1))
  const sides = 11
  for (let i = 0; i < sides; i++) {
    // The lowest blocks are never seen, one of the upper ones is missing.
    if (i === 2 || i === 7 || i === 8) continue
    s.wedge(((i + 0.02) / sides) * TAU, ((i + 0.98) / sides) * TAU, 1.14, 1.66 - 0.05 * (i % 2), 0.48, i % 2 ? PAINT.cream : PAINT.sand, 60 + i, ring)
  }
  const body = (a: number): number => 1 + 0.1 * Math.sin(a * 3 + 0.6) + 0.05 * Math.sin(a * 5)
  s.lathe([[2.05, -0.9], [1.98, 0.02], [1.6, 0.68], [1.0, 1.1], [0.0001, 1.3]], { colors: [blend(PAINT.jade, PAINT.navy, 0.15)], part: 1, sides: 12, flute: body })
  const rows = [
    { n: 4, r: 0.16, y: 1.4, rise: 0.1, bend: 0.8, length: 1.3, width: 0.62 },
    { n: 7, r: 0.78, y: 1.24, rise: -0.24, bend: 0.75, length: 1.3, width: 0.66 },
    { n: 9, r: 1.3, y: 0.92, rise: -0.5, bend: 0.62, length: 1.3, width: 0.68 },
  ]
  let part = 3
  // Leaves lie like shingles, tips pointing downhill.
  for (const [k, row] of rows.entries()) {
    for (let i = 0; i < row.n; i++) {
      const a = ((i + k * 0.45) / row.n) * TAU + rng.range(-0.1, 0.1)
      const r = row.r * body(a)
      s.leaf({ at: [Math.sin(a) * r, row.y + rng.range(-0.04, 0.04), Math.cos(a) * r], yaw: a, length: row.length * rng.range(0.9, 1.12), width: row.width, rise: row.rise, bend: row.bend, steps: 3, outline: OVAL, fold: -0.12, color: rng.pick([PAINT.moss, PAINT.leaf, PAINT.leaf, blend(PAINT.leaf, PAINT.lemon, 0.4)]), under: PAINT.jade, part: part++, soft: 0.7, heart, flat: true })
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + 0.4
    const r = (1.15 + 0.35 * (i % 2)) * body(a)
    s.star([Math.sin(a) * r, 1.34 - 0.3 * (i % 2), Math.cos(a) * r], 0.36, { petals: 5, waist: 0.52, round: true, rise: -0.05, top: PAINT.coral, under: PAINT.crimson, part: 80 + i * 2, turn: [Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.6] })
  }
  return s.build()
}

/** Rosette of thick pointed leaves, bluish and hard. */
export function agave(): THREE.BufferGeometry {
  const s = new Sculpt()
  const rng = createRng('agave')
  const heart: Point = [0, -0.6, 0]
  const rings = [
    { n: 7, rise: 0.36, length: 1.35, width: 0.25 },
    { n: 5, rise: 0.86, length: 1.35, width: 0.24 },
    { n: 3, rise: 1.25, length: 1.15, width: 0.19 },
  ]
  const top = blend(PAINT.jade, PAINT.sky, 0.45)
  rings.forEach((ring, k) => {
    for (let i = 0; i < ring.n; i++) {
      s.leaf({ at: [0, k * 0.05 - 0.04, 0], yaw: ((i + k * 0.5) / ring.n) * TAU + rng.range(-0.08, 0.08), length: ring.length * rng.range(0.92, 1.08), width: ring.width, rise: ring.rise, bend: -0.3, steps: 3, outline: (t) => (t < 0.35 ? 0.7 + 0.3 * (t / 0.35) : Math.pow(1 - (t - 0.35) / 0.65, 0.8)), fold: 0.42, color: top, half: blend(top, PAINT.bone, 0.35), under: blend(PAINT.jade, PAINT.azure, 0.25), part: 2, soft: 0.35, heart })
    }
  })
  return s.build()
}

/** A ribbed column that bows slightly, with one flower worn like a hat. */
export function columnSucculent(): THREE.BufferGeometry {
  const s = new Sculpt()
  const light = blend(PAINT.moss, PAINT.leaf, 0.7)
  const dark = PAINT.moss
  const rib = (n: number) => (a: number): number => (Math.round((a / TAU) * n) % 3 === 0 ? 0.84 : 1.1)
  const top = V(0.66, 3.7, 0.1)
  s.tube([V(0, -0.8, 0), V(0, 0, 0), V(0.02, 1.5, 0), V(0.2, 2.8, 0.04), top], (t) => 0.44 + 0.1 * Math.sin(t * 5.2) - 0.2 * Math.pow(t, 7), { color: light, stripes: [light, light, dark], part: 1, sides: 15, steps: 9, cap: true, flute: rib(15) })
  s.tube([V(0.25, 1.25, 0), V(0.85, 1.3, 0.12), V(1.06, 1.8, 0.16), V(1.06, 2.5, 0.16)], (t) => 0.22 + 0.03 * Math.sin(t * 4) - 0.05 * Math.pow(t, 6), { color: light, stripes: [light, light, dark], part: 2, sides: 9, steps: 6, cap: true, flute: rib(9) })
  // The flower is far too large for its stem and tips forward over the brow.
  s.star([top.x + 0.12, top.y + 0.12, top.z], 0.85, { petals: 6, waist: 0.56, round: true, rise: -0.16, top: PAINT.coral, under: PAINT.crimson, part: 10, turn: [0.12, 0, -0.75] })
  s.ball([top.x + 0.2, top.y + 0.17, top.z], 0.27, PAINT.gold, 14, { sides: 8, rows: 5, squash: [0.8, 0.8, 1] })
  s.ball([1.06, 2.62, 0.16], 0.16, PAINT.coral, 15, { sides: 7, rows: 5, squash: [1, 1.5, 1] })
  return s.build()
}

/** Zigzag canes like strokes of lightning, a pale thorn at every bend. */
export function thornBush(): THREE.BufferGeometry {
  const s = new Sculpt()
  const rng = createRng('thorn')
  const wood = blend(PAINT.mauve, PAINT.plum, 0.35)
  const heart: Point = [0, -0.3, 0]
  const canes = 6
  for (let i = 0; i < canes; i++) {
    const a = (i / canes) * TAU + rng.range(-0.2, 0.2)
    const steep = i % 2 === 0 ? 1.15 : 0.7
    const dir = V(Math.sin(a) * Math.cos(steep), Math.sin(steep), Math.cos(a) * Math.cos(steep))
    const side = V(Math.cos(a), 0, -Math.sin(a))
    let at = V(Math.sin(a) * 0.06, -0.2, Math.cos(a) * 0.06)
    const joints = i % 2 === 0 ? 5 : 4
    for (let k = 0; k < joints; k++) {
      const kink = k % 2 ? -1 : 1
      const next = at.clone().addScaledVector(dir, 0.42 - k * 0.02).addScaledVector(side, kink * (0.23 - k * 0.015))
      const r0 = 0.12 * (1 - k / (joints + 2.5))
      const r1 = 0.12 * (1 - (k + 1) / (joints + 2.5))
      s.tube([at, next], (t) => r0 + (r1 - r0) * t, { color: wood, part: 1, sides: 5, steps: 1, soft: 0.4, heart, ...(k === joints - 1 ? { point: true } : {}) })
      const thorn = next.clone().addScaledVector(side, kink * 0.42).addScaledVector(dir, 0.18)
      if (k > 0 && k < joints - 1) s.tube([next, thorn], () => 0.095, { color: PAINT.bone, part: 2, sides: 4, steps: 1, point: true })
      at = next
    }
  }
  return s.build()
}

/** A dead tree wrung like a cloth: two trunks twisted into one, bare arms streaming with the wind. */
export function deadTree(): THREE.BufferGeometry {
  const s = new Sculpt()
  const wood = PAINT.cream
  const old = blend(PAINT.cream, PAINT.mauve, 0.3)
  const strand = (phase: number, color: string, part: number): THREE.Vector3 => {
    const path: THREE.Vector3[] = []
    for (let i = 0; i <= 7; i++) {
      const t = i / 7
      const r = 0.3 * (1 - t * 0.62) + (t < 0.2 ? 0.25 : 0)
      const a = phase + t * 5.6
      path.push(V(Math.sin(a) * r + t * t * 0.9, -1.2 + t * 4.8, Math.cos(a) * r))
    }
    s.tube(path, (t) => 0.37 - 0.2 * t, { color, part, sides: 7, steps: 14 })
    return path[7] as THREE.Vector3
  }
  const a = strand(0, wood, 1)
  const b = strand(Math.PI, old, 2)
  const arm = (from: THREE.Vector3, to: ReadonlyArray<Point>, r: number, color: string, part: number): void => {
    s.tube([from, ...to.map(([x, y, z]) => V(from.x + x, from.y + y, from.z + z))], (t) => r * (1 - 0.75 * t), { color, part, sides: 5, steps: to.length * 2, point: true })
  }
  arm(a, [[0.7, 0.75, 0.2], [1.8, 0.95, 0.5], [2.9, 1.6, 0.35]], 0.19, wood, 1)
  arm(V(a.x + 0.95, a.y + 0.78, a.z + 0.28), [[0.35, 0.8, 0.15], [1.05, 1.3, -0.1]], 0.12, wood, 1)
  arm(b, [[0.25, 0.95, -0.35], [1.0, 1.85, -0.75], [2.1, 2.15, -0.8]], 0.18, old, 2)
  arm(V(0.35, 1.8, -0.2), [[-0.6, 0.5, -0.35], [-0.8, 1.25, -0.5], [-0.35, 1.95, -0.7]], 0.16, old, 2)
  arm(V(0.45, 2.4, 0.12), [[-0.15, 0.45, 0.65], [0.15, 1.3, 1.15], [0.85, 1.85, 1.5]], 0.15, wood, 1)
  arm(V(b.x + 0.1, b.y + 0.4, b.z - 0.1), [[0.0, 0.7, -0.75], [0.45, 1.25, -1.6]], 0.13, old, 2)
  return s.build()
}

/** Stiff straw combed over by the wind. */
export function dryTuft(): THREE.BufferGeometry {
  const s = new Sculpt()
  const rng = createRng('tuft')
  const heart: Point = [0, -0.4, 0]
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + rng.range(-0.25, 0.25)
    s.leaf({ at: [Math.sin(a) * 0.07, -0.08, Math.cos(a) * 0.07], yaw: 1.1 + Math.sin(a) * 1.4, length: rng.range(0.8, 1.2), width: 0.09, rise: rng.range(0.75, 1.35), bend: rng.range(0.3, 0.8), steps: 2, outline: (t) => (t > 0.99 ? 0 : 1), color: i % 3 ? PAINT.cream : PAINT.ochre, part: 1, flat: true, soft: 0.8, heart })
  }
  return s.build()
}
