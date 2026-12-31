import * as THREE from 'three'
import { createRng, type Rng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { OVAL, PADDLE, Sculpt, blend, type Leaf, type Outline } from './Sculpt'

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
/** The same for the colours of petals. */
const PETALS = '#f0c4ae'
/** Stems and foot leaves of flowers: takes a breath of the petals' colour. */
const STEM = blend(PAINT.leaf, PAINT.moss, 0.3)
const PALM_BARK = blend(PAINT.wood, PAINT.sand, 0.4)
const PALM_RINGS = blend(PAINT.bark, PAINT.clay, 0.55)
const UMBRELLA_BARK = blend(PAINT.bark, PAINT.olive, 0.6)

/** A blade or stalk drawn as one three-sided stroke that keeps its thickness from every side. */
function stroke(s: Sculpt, from: Point, yaw: number, length: number, rise: number, bend: number, thick: number, color: string, part: number, heart: Point, steps = 3): THREE.Vector3 {
  const points: THREE.Vector3[] = [V(...from)]
  for (let k = 0; k < 3; k++) {
    const a = rise - bend * Math.pow((k + 0.5) / 3, 1.2)
    const last = points[k] as THREE.Vector3
    points.push(V(last.x + (Math.sin(yaw) * Math.cos(a) * length) / 3, last.y + (Math.sin(a) * length) / 3, last.z + (Math.cos(yaw) * Math.cos(a) * length) / 3))
  }
  s.tube(points, (t) => thick * (t < 0.3 ? 0.8 + 0.2 * (t / 0.3) : Math.pow(1 - (t - 0.3) / 0.7, 0.45) + 0.02), { color, part, sides: 3, steps, point: true, soft: 0.8, heart })
  return points[3] as THREE.Vector3
}

/** Leaves around the foot of a flower. */
function rosette(s: Sculpt, rng: Rng, count: number, length: number): void {
  for (let i = 0; i < count; i++) {
    const yaw = (i / count) * TAU + rng.range(-0.25, 0.25)
    // Each begins behind the middle, so that no hole is left between their feet.
    s.leaf({ at: [Math.sin(yaw) * -0.05, -0.08, Math.cos(yaw) * -0.05], yaw, length: length * rng.range(0.85, 1.15), width: 0.13, rise: 1.05, bend: 1.15, steps: 2, outline: (t) => (t > 0.99 ? 0 : 1 - 0.2 * t), color: STEM, part: 2, keel: 0.5, soft: 0.8, heart: [0, -0.5, 0] })
  }
}

/** A hood of leaves run together: through [radius, height] pairs from the crown down to a hem of `tips` points. */
function hood(s: Sculpt, rings: ReadonlyArray<readonly [number, number]>, tips: number, tip: readonly [number, number], notch: readonly [number, number], color: string, part: number, shape: (angle: number) => number = () => 1): void {
  const sides = tips * 2
  const position: number[] = []
  const normal: number[] = []
  const index: number[] = []
  const levels = rings.length
  for (let k = 0; k <= levels; k++) {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * TAU
      const [r, y] = k < levels ? (rings[k] as readonly [number, number]) : i % 2 === 0 ? tip : notch
      const out = r * shape(a)
      position.push(Math.sin(a) * out, y, Math.cos(a) * out)
      // Shaded like one round body, so that no line runs over it.
      normal.push(Math.sin(a) * out, y + 0.4, Math.cos(a) * out)
      if (k === 0) continue
      const next = (i + 1) % sides
      const low = k * sides
      const high = low - sides
      if (k > 1) index.push(high + i, low + i, high + next)
      index.push(high + next, low + i, low + next)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  g.setIndex(index)
  s.add(g, color, part)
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
  const bark = s.own(PALM_BARK)
  const ringed = s.own(PALM_RINGS)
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
  s.tube([V(-0.2, -3, 0), V(0.45, 2.7, 0.12), V(1.05, 5.9, 0.2), top], (t) => 0.44 - 0.17 * t, { color: s.own(blend(PALM_BARK, PALM_RINGS, 0.4)), part: 1, sides: 4, steps: 3 })
  for (const f of PALM_FRONDS) stroke(s, [top.x, top.y - 0.15, top.z], f.yaw, f.length * 0.98, f.rise, f.bend, 0.5, PALE, 4, [top.x, top.y - 2.4, top.z], 3)
  return s.build()
}

const CANOPIES = [
  { at: V(0.5, 7.0, -0.3), r: 4.0, tilt: [0.03, 0, -0.05] as const },
  { at: V(-2.8, 5.3, 1.4), r: 2.7, tilt: [0.06, 0, 0.07] as const },
  { at: V(3.1, 4.5, 1.8), r: 2.2, tilt: [0.08, 0, -0.08] as const },
]
const FORK = V(0.25, 3.1, 0.1)
/** Lobes of a canopy, the same near and far so that the outline never jumps. */
const lobes = (i: number) => (a: number): number => 1 + 0.07 * Math.cos(a * 5 + i * 2.2)

/** A tree of three cushions, each carried like a parasol on its own strut. */
export function umbrellaTree(): THREE.BufferGeometry {
  const s = new Sculpt(TINT)
  const bark = s.own(UMBRELLA_BARK)
  s.tube([V(0, -1.4, 0), V(0, 0, 0), V(-0.22, 1.6, 0.1), FORK], (t) => 0.27 + 0.42 * Math.pow(1 - t, 2.6), { color: bark, part: 1, sides: 9, steps: 6, flute: (a) => 1 + 0.13 * Math.sin(a * 3) })
  CANOPIES.forEach((p, i) => {
    const knee = V((FORK.x + p.at.x) / 2 + (p.at.x - FORK.x) * 0.16, FORK.y + (p.at.y - FORK.y) * 0.42, (FORK.z + p.at.z) / 2 + (p.at.z - FORK.z) * 0.16)
    s.tube([FORK.clone().add(V(0, -0.35, 0)), knee, p.at.clone().add(V(0, p.r * 0.24, 0))], (t) => 0.23 - 0.08 * t, { color: bark, part: 1, sides: 6, steps: 5 })
    s.plate([p.at.x, p.at.y, p.at.z], p.r, { rise: p.r * 0.42, crown: 3.2, drop: 0, sides: 25, hollow: p.r * 0.16, scallop: lobes(i), top: [PALE], under: [SHADE], part: 10 + i * 4, turn: p.tilt })
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.4 + i
      const reach = p.r * 0.66
      s.tube([p.at.clone().add(V(0, -0.7, 0)), p.at.clone().add(V(Math.sin(a) * reach, p.r * 0.15, Math.cos(a) * reach))], (t) => 0.11 - 0.05 * t, { color: bark, part: 1, sides: 4, steps: 1 })
    }
  })
  return s.build()
}

/** The umbrella tree from afar: the same cushions with fewer corners. */
export function umbrellaTreeFar(): THREE.BufferGeometry {
  const s = new Sculpt(TINT)
  const bark = s.own(UMBRELLA_BARK)
  s.tube([V(0, -3, 0), V(-0.2, 1.6, 0.1), FORK], (t) => 0.55 - 0.22 * t, { color: bark, part: 1, sides: 4, steps: 2 })
  CANOPIES.forEach((p, i) => {
    s.tube([FORK, p.at], () => 0.26, { color: bark, part: 1, sides: 3, steps: 1 })
    s.plate([p.at.x, p.at.y, p.at.z], p.r, { rise: p.r * 0.42, crown: 3.2, drop: 0, sides: 10, scallop: lobes(i), top: [PALE], under: [SHADE], part: 10 + i * 4, turn: p.tilt })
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
    s.leaf({ at: [0, 5.86, 0], yaw: l.yaw, length: l.length, width: l.width, rise: l.rise, bend: l.bend, steps: 5, outline: PADDLE, fold: 0.24, color: PALE, half: SOFT, under: SHADE, part: 5 + i, soft: 0.65, heart })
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
  const skin = s.own(PAINT.cream)
  s.lathe([[1.5, -3], [1.08, 0.4], [1.5, 2.1], [1.43, 2.78], [1.43, 2.95], [0.42, 5.1], [0.5, 6]], { colors: [skin, skin, skin, s.own(PAINT.clay), skin, skin], part: 1, sides: 8 })
  const heart: Point = [0, 4.7, 0]
  JAR_LEAVES.forEach((l, i) => {
    if (i % 5 < 4) s.leaf({ at: [0, 5.8, 0], yaw: l.yaw, length: l.length, width: l.width, rise: l.rise, bend: l.bend, steps: 3, outline: PADDLE, color: PALE, under: SHADE, part: 5, soft: 0.85, heart, keel: 0.5 })
  })
  return s.build()
}

/** Width of a blade of grass: slender foot, fullest below the middle, a fine tip. */
const BLADE: Outline = (t) => (t < 0.35 ? 0.5 + 0.5 * (t / 0.35) : Math.pow(1 - (t - 0.35) / 0.65, 0.62))

/** Broad leaf with round shoulders that runs out into a drip tip. */
const SHIELD: Outline = (t) => (t < 0.55 ? 0.24 + 0.76 * Math.sin((Math.PI / 2) * (t / 0.55)) : Math.pow(Math.max(0, Math.cos((Math.PI / 2) * ((t - 0.55) / 0.45))), 0.8))

/** What grows at the water, composed as one picture: crooked reeds carrying lanterns of seed over broad pads and a single cup. */
export function marsh(): THREE.BufferGeometry {
  const s = new Sculpt(TINT)
  const heart: Point = [0, 0.2, 0]
  const stems = [
    { yaw: 0.5, r: 0.12, h: 3.1, hang: 0.62 },
    { yaw: 2.4, r: 0.38, h: 2.35, hang: 0.54 },
    { yaw: 4.4, r: 0.42, h: 2.7, hang: 0.56 },
  ]
  for (const { yaw, r, h, hang } of stems) {
    const x = Math.sin(yaw) * r
    const z = Math.cos(yaw) * r
    const dx = Math.sin(yaw + 0.3)
    const dz = Math.cos(yaw + 0.3)
    s.tube([V(x, -0.5, z), V(x + dx * 0.05, h * 0.6, z + dz * 0.05), V(x + dx * 0.16, h, z + dz * 0.16), V(x + dx * hang * 0.82, h + 0.1, z + dz * hang * 0.82), V(x + dx * hang, h - 0.14, z + dz * hang)], (t) => 0.085 - 0.03 * t, { color: SOFT, part: 1, sides: 4, steps: 8, soft: 0.5, heart })
    s.ball([x + dx * hang, h - 0.4, z + dz * hang], 0.23, s.own(PAINT.gold), 3, { squash: [0.85, 1.5, 0.85], sides: 9, rows: 5 })
  }
  // Blades hold the stems together.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.35
    s.leaf({ at: [Math.sin(a) * 0.14, -0.2, Math.cos(a) * 0.14], yaw: a, length: 1.75 + 0.25 * Math.sin(i * 2.6), width: 0.13, rise: 1.4, bend: 0.9 + 0.2 * Math.sin(i * 1.9), steps: 4, outline: BLADE, color: PALE, part: 2, soft: 0.75, heart: [0, -0.6, 0], keel: 0.45 })
  }
  // Pads around them, each tipped outwards so that its whole face shows.
  const pads = [
    { yaw: 1.4, out: 1.15, y: 0.95, r: 0.72 },
    { yaw: 3.3, out: 1.2, y: 0.62, r: 0.62 },
    { yaw: 5.5, out: 1.1, y: 0.8, r: 0.68 },
  ]
  pads.forEach(({ yaw, out, y, r }, i) => {
    const x = Math.sin(yaw) * out
    const z = Math.cos(yaw) * out
    s.tube([V(x * 0.2, -0.4, z * 0.2), V(x * 0.7, y * 0.5, z * 0.7), V(x * 0.97, y - r * 0.24, z * 0.97)], () => 0.06, { color: SHADE, part: 1, sides: 3, steps: 3 })
    const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, yaw, 0, 'YXZ')))
    s.plate([x, y, z], r, { rise: -r * 0.2, drop: 0, sides: 16, scallop: (a) => (Math.abs(a - Math.PI) < 0.25 ? 0.3 : 1), top: [PALE], under: [SHADE], part: 4 + i * 4, turn: [turn.x, turn.y, turn.z] })
  })
  const cup: Point = [-0.75, 1.62, 0.95]
  s.tube([V(-0.15, -0.4, 0.2), V(-0.55, 0.8, 0.75), V(...cup)], () => 0.06, { color: SHADE, part: 1, sides: 3, steps: 3 })
  for (let i = 0; i < 6; i++) s.leaf({ at: cup, yaw: (i / 6) * TAU, length: 0.64, width: 0.25, rise: 0.62, bend: -0.75, steps: 3, outline: OVAL, color: s.own(PAINT.rose), under: s.own(PAINT.coral), part: 40 + (i % 2), soft: 0.4, heart: [cup[0], cup[1] - 0.2, cup[2]], flat: true })
  s.ball([cup[0], cup[1] + 0.18, cup[2]], 0.17, s.own(PAINT.gold), 44, { sides: 7, rows: 4 })
  return s.build()
}

/** The leaves of the big shrub in two tiers; every other one tucks under its neighbours. */
const SHRUB_LEAVES: ReadonlyArray<Pick<Leaf, 'at' | 'yaw' | 'length' | 'width' | 'rise' | 'bend'>> = [
  { n: 6, y: 1.08, length: 1.5, width: 0.66, rise: -0.12, bend: 1.15, turn: 0 },
  { n: 5, y: 1.52, length: 1.14, width: 0.56, rise: -0.02, bend: 1.3, turn: 0.35 },
].flatMap(({ n, y, length, width, rise, bend, turn }) =>
  Array.from({ length: n }, (_, i) => {
    const yaw = ((i + turn) / n) * TAU
    const under = i % 2 === 1
    return { at: [Math.sin(yaw) * 0.06, y - (under ? 0.13 : 0), Math.cos(yaw) * 0.06] as const, yaw, length: length * (1 + 0.06 * Math.sin(i * 2.9 + turn)), width, rise: rise - (under ? 0.04 : 0), bend }
  }),
)

/**
 * Low shrub of broad leaves that hang around a short stem like tiles on a roof. Seen from eye
 * level a hanging leaf shows its whole face; a level one would only be a dark line.
 */
export function bigLeafShrub(): THREE.BufferGeometry {
  const s = new Sculpt(TINT)
  s.tube([V(0, -0.5, 0), V(0.03, 0.8, 0.02), V(0, 1.6, 0)], (t) => 0.17 - 0.07 * t, { color: s.own(UMBRELLA_BARK), part: 1, sides: 6, steps: 4 })
  SHRUB_LEAVES.forEach((leaf, i) => s.leaf({ ...leaf, steps: 7, outline: SHIELD, fold: -0.1, color: PALE, half: SOFT, under: SHADE, part: 4 + i, soft: 0.45, heart: [0, 0.1, 0] }))
  // One young leaf still rolled up.
  s.tube([V(0, 1.4, 0), V(0.07, 2.0, 0.04), V(0.02, 2.75, 0.1)], (t) => 0.07 + 0.12 * Math.sin(Math.PI * Math.min(1, t * 0.95)), { color: s.own(PAINT.lemon), part: 1, sides: 6, steps: 5, point: true })
  return s.build()
}

/** The big shrub from afar: one clean bell with the hem of the lower leaves, the young leaf a flame on top. */
export function bushFar(): THREE.BufferGeometry {
  const s = new Sculpt(TINT)
  hood(s, [[0.0001, 1.66], [0.78, 1.44], [1.3, 0.84]], 6, [1.52, 0.12], [1.4, 0.46], PALE, 1)
  s.tube([V(0, 1.4, 0), V(0.07, 2.05, 0.04), V(0.02, 2.8, 0.1)], (t) => 0.14 + 0.16 * Math.sin(Math.PI * t), { color: s.own(PAINT.lemon), part: 2, sides: 4, steps: 2, point: true })
  return s.build()
}

/**
 * A fountain of broad blades: a few upright ones, the others arching outwards all around.
 * Green where the lawn is deep, straw where the land is dry: only the tint differs.
 */
export function grass(): THREE.BufferGeometry {
  const s = new Sculpt(TINT)
  const heart: Point = [0, -0.7, 0]
  for (let i = 0; i < 9; i++) {
    const upright = i % 3 === 0
    const yaw = i * 2.4
    const out = upright ? 0.05 : 0.13
    s.leaf({ at: [Math.sin(yaw) * out, -0.2, Math.cos(yaw) * out], yaw, length: upright ? 1.42 + 0.14 * Math.sin(i) : 1.2 + 0.16 * Math.sin(i * 1.7), width: 0.15, rise: upright ? 1.44 : 1.2, bend: upright ? 0.5 : 0.95, steps: 3, outline: BLADE, color: upright ? SOFT : PALE, part: 1, keel: 0.45, soft: 0.72, heart })
  }
  return s.build()
}

/** Bold open flowers: two stars of broad petals around a dark eye, and a bud. */
export function discFlower(): THREE.BufferGeometry {
  const s = new Sculpt(PETALS)
  const heads = [
    [0.04, 1.16, 0.04, 0.53, 0.58, 0.4],
    [-0.52, 0.7, 0.22, 0.42, 0.85, -1.3],
  ] as const
  heads.forEach(([x, y, z, r, tilt, yaw], i) => {
    s.tube([V(x * 0.2, -0.1, z * 0.2), V(x * 0.75, y * 0.6, z * 0.7), V(x, y, z)], () => 0.043, { color: STEM, part: 1, sides: 3, steps: 2 })
    const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ')))
    s.star([x, y, z], r, { petals: 5, waist: 0.6, round: true, rise: -r * 0.14, hollow: -r * 0.42, top: PALE, under: SOFT, part: 4 + i * 4, turn: [turn.x, turn.y, turn.z] })
    const out = V(0, 1, 0).applyEuler(turn)
    s.ball([x + out.x * 0.02, y + out.y * 0.02, z + out.z * 0.02], r * 0.3, s.own(PAINT.plum), 20 + i, { squash: [1, 0.6, 1], sides: 9, rows: 3, turn: [turn.x, turn.y, turn.z] })
  })
  s.tube([V(0.06, -0.1, -0.05), V(0.3, 0.32, -0.2), V(0.4, 0.56, -0.28)], () => 0.043, { color: STEM, part: 1, sides: 3, steps: 2 })
  s.ball([0.42, 0.66, -0.29], 0.15, PALE, 12, { squash: [0.85, 1.35, 0.85], sides: 8, rows: 5, turn: [-0.3, 0, -0.3] })
  rosette(s, createRng('disc'), 4, 0.62)
  return s.build()
}

/** Tall stems with round seed capsules, each wearing a small crown. */
export function globeFlower(): THREE.BufferGeometry {
  const s = new Sculpt(PETALS)
  const heads = [
    [0.09, 1.36, 0.02, 0.27],
    [-0.36, 0.84, 0.16, 0.21],
  ] as const
  heads.forEach(([x, y, z, r], i) => {
    s.tube([V(x * 0.15, -0.1, z * 0.15), V(x * 0.7, y * 0.55, z * 0.7), V(x, y, z)], () => 0.043, { color: STEM, part: 1, sides: 3, steps: 2 })
    s.ball([x, y, z], r, PALE, 4 + i, { sides: 10, rows: 7 })
    s.star([x, y + r * 0.95, z], r * 0.72, { petals: 5, waist: 0.6, rise: -r * 0.12, top: s.own(PAINT.gold), under: s.own(PAINT.ochre), part: 10 + i * 2, turn: [0.1, i, 0.12] })
  })
  rosette(s, createRng('globe'), 4, 0.8)
  return s.build()
}

/** Outline of the mound seen from above. */
const hummock = (a: number): number => 1 + 0.1 * Math.sin(a * 3 + 0.6) + 0.05 * Math.sin(a * 5)
const UNDERGROWTH = blend(PAINT.moss, PAINT.jade, 0.6)

/** Blocks of the stone ring inside the mound: the lowest are never seen, one of the upper ones is missing. `joints` draws a line between them. */
function sunkenRing(s: Sculpt, blocks: readonly number[], joints: boolean): void {
  const place = new THREE.Matrix4().compose(V(0.3, 1.2, -0.1), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0.5, 0.3)), V(1, 1, 1))
  const step = TAU / 11
  const gap = joints ? 0.02 : 0
  for (const i of blocks) s.wedge((i + gap) * step, (i + 1 - gap) * step, 1.14, joints ? 1.66 - 0.05 * (i % 2) : 1.66, 0.48, joints && i % 2 === 0 ? PAINT.sand : PAINT.cream, joints ? 60 + i : 60, place)
}

/** A hummock that has swallowed a carved stone ring of the old waterworks. */
export function vineMound(): THREE.BufferGeometry {
  const s = new Sculpt()
  const rng = createRng('mound')
  const heart: Point = [0, -1.4, 0]
  sunkenRing(s, [0, 1, 3, 4, 5, 6, 9, 10], true)
  s.lathe([[2.05, -0.9], [1.98, 0.02], [1.6, 0.68], [1.0, 1.1], [0.0001, 1.3]], { colors: [UNDERGROWTH], part: 1, sides: 12, flute: hummock })
  const rows = [
    { n: 4, r: 0.16, y: 1.58, rise: 0.1, bend: 0.85, length: 1.3, width: 0.66 },
    { n: 8, r: 0.8, y: 1.44, rise: -0.22, bend: 0.75, length: 1.3, width: 0.66 },
    { n: 12, r: 1.36, y: 1.12, rise: -0.42, bend: 0.62, length: 1.3, width: 0.64 },
  ]
  let part = 3
  // Leaves lie like shingles, tips pointing downhill, every other one tucked under its neighbours.
  for (const [k, row] of rows.entries()) {
    for (let i = 0; i < row.n; i++) {
      const a = ((i + k * 0.45) / row.n) * TAU + rng.range(-0.05, 0.05)
      const tuck = i % 2
      const r = row.r * hummock(a) + tuck * 0.04
      s.leaf({ at: [Math.sin(a) * r, row.y - tuck * 0.12, Math.cos(a) * r], yaw: a, length: row.length * rng.range(0.94, 1.1), width: row.width, rise: row.rise, bend: row.bend, steps: 5, outline: SHIELD, color: rng.pick([PAINT.moss, PAINT.leaf, PAINT.leaf, blend(PAINT.leaf, PAINT.lemon, 0.4)]), under: PAINT.jade, part: part++, soft: 0.7, heart, flat: true })
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + 0.4
    const r = (1.15 + 0.35 * (i % 2)) * hummock(a)
    s.star([Math.sin(a) * r, 1.6 - 0.32 * (i % 2), Math.cos(a) * r], 0.36, { petals: 5, waist: 0.52, round: true, rise: -0.05, top: PAINT.coral, under: PAINT.crimson, part: 80 + i * 2, turn: [Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.6] })
  }
  return s.build()
}

/** The mound from afar: a green hood over the undergrowth, and what is left of the ring. */
export function vineMoundFar(): THREE.BufferGeometry {
  const s = new Sculpt()
  sunkenRing(s, [0, 1, 3, 4, 5], false)
  s.lathe([[2.05, -1.6], [1.98, 0.02], [1.7, 0.7]], { colors: [UNDERGROWTH], part: 1, sides: 10, flute: hummock })
  hood(s, [[0.0001, 1.74], [1.2, 1.52], [2.0, 0.98]], 6, [2.42, 0.22], [2.24, 0.62], blend(PAINT.leaf, PAINT.moss, 0.25), 2, hummock)
  return s.build()
}

/** Rosette of a few fat leaves, bluish and hard: light on their faces, dark along the keel. */
export function agave(): THREE.BufferGeometry {
  const s = new Sculpt()
  const rng = createRng('agave')
  const face = blend(blend(PAINT.jade, PAINT.sky, 0.55), PAINT.bone, 0.18)
  const keel = blend(PAINT.jade, PAINT.azure, 0.3)
  const rings = [
    { n: 6, rise: 0.42, length: 1.35, width: 0.3 },
    { n: 4, rise: 0.92, length: 1.3, width: 0.28 },
    { n: 2, rise: 1.32, length: 1.05, width: 0.21 },
  ]
  rings.forEach((ring, k) => {
    for (let i = 0; i < ring.n; i++) {
      const yaw = ((i + k * 0.5) / ring.n) * TAU + rng.range(-0.1, 0.1)
      s.leaf({ at: [0, k * 0.05 - 0.04, 0], yaw, length: ring.length * rng.range(0.9, 1.08), width: ring.width, rise: ring.rise, bend: -0.35, steps: 4, outline: (t) => (t < 0.4 ? 0.72 + 0.28 * (t / 0.4) : Math.pow(1 - (t - 0.4) / 0.6, 0.6)), color: face, under: keel, part: 2 + k * 6 + i, soft: 0.3, heart: [0, -0.6, 0], keel: 0.6 })
    }
  })
  return s.build()
}

/** Three ribbed columns of different age; the eldest bows under a flower worn like a hat. */
export function columnSucculent(): THREE.BufferGeometry {
  const s = new Sculpt()
  const light = blend(PAINT.moss, PAINT.leaf, 0.75)
  const dark = blend(PAINT.moss, PAINT.jade, 0.35)
  const rib = (n: number) => (a: number): number => 1 + 0.11 * Math.cos(a * n)
  const top = V(0.6, 4.3, -0.35)
  s.tube([V(0, -0.8, -0.45), V(0, 0, -0.45), V(0.02, 1.7, -0.45), V(0.2, 3.2, -0.41), top], (t) => 0.56 + 0.1 * Math.sin(t * 5.2) - 0.24 * Math.pow(t, 7), { color: light, part: 1, sides: 24, steps: 11, cap: true, flute: rib(6), soft: 0.6, heart: [0.1, 2, -0.45] })
  s.tube([V(1.0, -0.8, 0.17), V(1.05, 0.2, 0.17), V(1.2, 1.3, 0.21), V(1.28, 2.45, 0.25)], (t) => 0.44 + 0.07 * Math.sin(t * 4.4) - 0.17 * Math.pow(t, 7), { color: dark, part: 2, sides: 20, steps: 8, cap: true, flute: rib(5), soft: 0.6, heart: [1.1, 1, 0.19] })
  s.ball([-0.72, 0.42, 0.4], 0.62, light, 3, { squash: [1, 0.95, 1], sides: 16, rows: 8 })
  // The flower is far too large for its stem and tips forward over the brow.
  s.star([top.x + 0.12, top.y + 0.14, top.z], 0.95, { petals: 6, waist: 0.6, round: true, rise: -0.16, top: PAINT.coral, under: PAINT.crimson, part: 10, turn: [0.12, 0, -0.75] })
  s.ball([top.x + 0.21, top.y + 0.2, top.z], 0.3, PAINT.gold, 14, { sides: 9, rows: 6, squash: [0.8, 0.8, 1] })
  s.ball([1.3, 2.68, 0.25], 0.2, PAINT.coral, 15, { sides: 8, rows: 6, squash: [1, 1.5, 1] })
  s.star([-0.72, 1.02, 0.4], 0.3, { petals: 5, waist: 0.55, round: true, rise: 0.05, top: PAINT.gold, under: PAINT.ochre, part: 16, turn: [0.1, 0.4, 0.1] })
  return s.build()
}

/** Zigzag canes like strokes of lightning, a pale thorn at every bend. */
export function thornBush(): THREE.BufferGeometry {
  const s = new Sculpt()
  const wood = blend(PAINT.mauve, PAINT.rose, 0.35)
  const heart: Point = [0, -0.3, 0]
  const canes = 5
  for (let i = 0; i < canes; i++) {
    const a = (i / canes) * TAU + 0.2 * Math.sin(i * 2.7)
    const steep = i % 2 === 0 ? 1.2 : 0.78
    const dir = V(Math.sin(a) * Math.cos(steep), Math.sin(steep), Math.cos(a) * Math.cos(steep))
    const side = V(Math.cos(a), 0, -Math.sin(a))
    let at = V(Math.sin(a) * 0.1, -0.3, Math.cos(a) * 0.1)
    const joints = i % 2 === 0 ? 4 : 3
    for (let k = 0; k < joints; k++) {
      const kink = k % 2 ? -1 : 1
      const next = at.clone().addScaledVector(dir, 0.72 - k * 0.05).addScaledVector(side, kink * (0.36 - k * 0.03))
      const r0 = 0.19 * (1 - k / (joints + 2))
      const r1 = 0.19 * (1 - (k + 1) / (joints + 2))
      s.tube([at, next], (t) => r0 + (r1 - r0) * t, { color: wood, part: 1, sides: 6, steps: 1, soft: 0.4, heart, ...(k === joints - 1 ? { point: true } : {}) })
      const thorn = next.clone().addScaledVector(side, kink * 0.55).addScaledVector(dir, 0.22)
      if (k < joints - 1) s.tube([next, thorn], () => 0.14, { color: PAINT.bone, part: 2, sides: 5, steps: 1, point: true })
      at = next
    }
  }
  return s.build()
}

/** A dead tree wrung like a cloth: two trunks twisted into one, bare arms streaming with the wind. */
export function deadTree(): THREE.BufferGeometry {
  const s = new Sculpt()
  const wood = PAINT.bone
  const old = blend(PAINT.cream, PAINT.rose, 0.4)
  const spine = (turn: number, t: number): THREE.Vector3 => {
    const r = 0.42 * (1 - t * 0.62) + (t < 0.2 ? 0.3 : 0)
    const a = turn + t * 4.6
    return V(Math.sin(a) * r + t * t * 0.9, -1.2 + t * 5, Math.cos(a) * r)
  }
  const onward = (from: THREE.Vector3, to: ReadonlyArray<Point>): THREE.Vector3[] => to.map(([x, y, z]) => V(from.x + x, from.y + y, from.z + z))
  /** A trunk runs out into its arm in one sweep, without a joint. */
  const trunk = (turn: number, arm: ReadonlyArray<Point>, color: string, part: number): void => {
    const path = Array.from({ length: 8 }, (_, i) => spine(turn, i / 7))
    path.push(...onward(spine(turn, 1), arm))
    s.tube(path, (t) => (t < 0.7 ? 0.54 - 0.4 * t : 0.26 - 0.6 * (t - 0.7)), { color, part, sides: 8, steps: 22, soft: 0.3, heart: [0.2, 1.5, 0], point: true })
  }
  const branch = (turn: number, height: number, arm: ReadonlyArray<Point>, r: number, color: string, part: number): void => {
    const from = spine(turn, height)
    s.tube([from, ...onward(from, arm)], (t) => r * (1 - 0.7 * t), { color, part, sides: 6, steps: arm.length * 3, point: true })
  }
  trunk(0, [[0.8, 0.8, 0.2], [2.0, 1.0, 0.5], [3.4, 1.8, 0.35]], wood, 1)
  trunk(Math.PI, [[0.25, 1.0, -0.35], [1.1, 2.0, -0.75], [2.5, 2.4, -0.8]], old, 2)
  branch(0, 0.62, [[-0.8, 0.5, -0.4], [-1.15, 1.4, -0.6], [-0.7, 2.4, -0.8]], 0.23, wood, 1)
  branch(Math.PI, 0.74, [[-0.15, 0.5, 0.75], [0.2, 1.5, 1.35], [1.1, 2.1, 1.8]], 0.22, old, 2)
  return s.build()
}
