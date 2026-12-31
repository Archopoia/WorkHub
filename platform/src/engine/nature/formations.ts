import * as THREE from 'three'
import { createRng, type Rng } from '@/core/rng'
import type { LocalSolid } from '@/engine/kit/prop'
import { archGeometry, creased, rockGeometry, type RockOptions } from '@/engine/kit/rocks'
import { paint } from '@/engine/render/palette'
import { lerp, noise2, smoothstep } from '@/world/noise'
import { footing, type Footing } from './footing'
import { Sculpt } from './Sculpt'

/**
 * The shapes the skyline is composed of. Rocks are painted in pale neutrals, because every
 * region tints them; each comes with what blocks the way and stands on y = 0.
 */

/** A kind of rock that is shared by many copies. */
export interface Formation {
  geometry: THREE.BufferGeometry
  /** Metres between the drawn layers. */
  strata: number
  /** What blocks the way, in its own coordinates. */
  solids: readonly LocalSolid[]
  /** Outline of its foot, for shapes no circle would fit; it blocks the way besides `solids`. */
  footing?: Footing
  /** Radius of ground it covers. */
  reach: number
}

const TAU = Math.PI * 2
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)

/** Neutral values that take the colour of the region: sunlit tops, walls and darker layers. */
const TOP = '#fcf8f4'
const WALL = '#ece2e4'
const LAYER = '#d3c3cd'

/**
 * Colours a finished rock four corners at a time, so every layer gets one clean tone:
 * `pick` is told the middle of the patch and how much it faces up.
 */
export function painted(geometry: THREE.BufferGeometry, pick: (y: number, up: number, x: number, z: number) => string, part = 0): THREE.BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  const p = g.getAttribute('position') as THREE.BufferAttribute
  const colors = new Float32Array(p.count * 3)
  const known = new Map<string, THREE.Color>()
  const corner = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)] as const
  const middle = V(0, 0, 0)
  const normal = V(0, 0, 0)
  for (let i = 0; i < p.count; i += 6) {
    const end = Math.min(p.count, i + 6)
    middle.set(0, 0, 0)
    normal.set(0, 0, 0)
    for (let t = i; t < end; t += 3) {
      corner.forEach((c, k) => middle.add(c.fromBufferAttribute(p, t + k)))
      normal.add(corner[1].sub(corner[0]).cross(corner[2].sub(corner[0])))
    }
    middle.multiplyScalar(1 / (end - i))
    const hex = pick(middle.y, normal.normalize().y, middle.x, middle.z)
    let tint = known.get(hex)
    if (!tint) known.set(hex, (tint = paint(hex)))
    for (let k = i; k < end; k++) colors.set([tint.r, tint.g, tint.b], k * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(p.count).fill(part), 1))
  return g
}

/** Puts painted geometries into one, whether or not they are indexed. */
export function join(...geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = geometries.map((g) => (g.index ? g.toNonIndexed() : g))
  const out = new THREE.BufferGeometry()
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['part', 1]] as const) {
    const arrays = parts.map((g) => (g.getAttribute(name) as THREE.BufferAttribute).array)
    const merged = new Float32Array(arrays.reduce((n, x) => n + x.length, 0))
    let at = 0
    for (const x of arrays) {
      merged.set(x, at)
      at += x.length
    }
    out.setAttribute(name, new THREE.BufferAttribute(merged, size))
  }
  return out
}

/** Closed skin over a stack of rings with equally many points, bottom to top. */
export function loft(rings: readonly THREE.Vector3[][], crease = 0.6): THREE.BufferGeometry {
  const sides = (rings[0] as THREE.Vector3[]).length
  const positions: number[] = []
  const index: number[] = []
  for (const ring of rings) for (const p of ring) positions.push(p.x, p.y, p.z)
  for (let k = 0; k < rings.length - 1; k++) {
    for (let i = 0; i < sides; i++) {
      const a = k * sides + i
      const b = k * sides + ((i + 1) % sides)
      index.push(a, a + sides, b, b, a + sides, b + sides)
    }
  }
  const lid = (ring: THREE.Vector3[], first: number, up: boolean): void => {
    const middle = ring.reduce((sum, p) => sum.add(p), V(0, 0, 0)).multiplyScalar(1 / sides)
    const centre = positions.length / 3
    positions.push(middle.x, middle.y, middle.z)
    for (let i = 0; i < sides; i++) {
      const a = first + i
      const b = first + ((i + 1) % sides)
      if (up) index.push(a, centre, b)
      else index.push(a, b, centre)
    }
  }
  lid(rings[rings.length - 1] as THREE.Vector3[], (rings.length - 1) * sides, true)
  lid(rings[0] as THREE.Vector3[], 0, false)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setIndex(index)
  return creased(g, crease)
}

/** One huge weathered stone: a squashed ball with a few flat facets, centred on its middle. */
export function stone(seed: number, rx: number, ry: number, rz: number, sides = 20, rows = 12): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, sides, rows)
  const p = g.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const bump = 1 + 0.13 * noise2(x * 1.3 + seed, z * 1.3 + y * 0.9, seed & 0xffff) + 0.05 * noise2(x * 3.1, z * 3.1 + y * 2.3 + seed, (seed + 5) & 0xffff)
    // Squarer than a ball, as if it had once been part of a bed of rock.
    const square = Math.pow(Math.abs(y), 0.72) * Math.sign(y)
    p.setXYZ(i, x * bump * rx, square * ry * (0.94 + 0.06 * bump), z * bump * rz)
  }
  g.deleteAttribute('normal')
  g.deleteAttribute('uv')
  return creased(g, 0.7)
}

const layered = (height: number, seed: number) => {
  const rng = createRng(`layers ${seed}`)
  const cuts = Array.from({ length: 9 }, (_, i) => ((i + rng.range(0.2, 0.8)) / 9) * height)
  const tones = cuts.map((_, i) => (i % 3 === 1 ? LAYER : i % 3 === 2 ? TOP : WALL))
  return (y: number, up: number): string => {
    if (up > 0.75) return TOP
    const k = cuts.findIndex((c) => y < c)
    return tones[k < 0 ? 0 : k] as string
  }
}

function rock(options: RockOptions, strata: number, solids: readonly LocalSolid[], reach: number): Formation {
  const { height, seed } = options
  return { geometry: painted(rockGeometry(options), layered(height, seed)), strata, solids, reach }
}

/** The same with its way blocked along its own foot; `sides` walls, up to `top`. */
function rooted(options: RockOptions, strata: number, reach: number, sides: number, top: number, solids: readonly LocalSolid[] = []): Formation {
  const shape = rock(options, strata, solids, reach)
  const { height } = options
  return { ...shape, footing: footing(shape.geometry, sides, [0, 0.03, 0.07, 0.12, 0.2, 0.3].map((share) => share * height), top) }
}

/** Layers of a cliff from its skirt of rubble to its rim: height and radius as shares, and the tone of what lies below. */
const CLIFF: ReadonlyArray<readonly [y: number, r: number, tone: string]> = [
  [0, 1.46, WALL],
  [0.2, 1.17, WALL],
  [0.31, 1.03, WALL],
  [0.33, 0.96, WALL],
  [0.6, 0.93, TOP],
  [0.62, 1.0, TOP],
  [0.79, 0.98, LAYER],
  [0.81, 0.91, LAYER],
  [1, 0.89, WALL],
]

/**
 * Table mountain: a sheer wall over a skirt of rubble, flat on top, with a smaller block left
 * standing on one side so that no two look the same from two directions.
 */
function cliff(seed: number, radius: number, height: number, sides: number, root: number, strata: number): Formation {
  const rng = createRng(seed)
  const block = (cx: number, cz: number, size: number, low: number, high: number, rows: typeof CLIFF, foot: number): THREE.BufferGeometry => {
    const twist = rng.range(0, 90)
    const stretch = rng.range(1.12, 1.4)
    const outline = Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * TAU
      // Wide bays and headlands; a few sharp corners where a slab broke away.
      return 1 + 0.36 * noise2(Math.cos(a) * 1.15 + twist, Math.sin(a) * 1.15, seed) + 0.13 * noise2(Math.cos(a) * 3.1, Math.sin(a) * 3.1 + twist, seed + 3)
    })
    const ring = (y: number, r: number, soft: number): THREE.Vector3[] =>
      outline.map((o, i) => {
        const a = (i / sides) * TAU
        const rr = size * r * lerp(o, 1, soft)
        return V(cx + (Math.cos(a) * rr * stretch) / Math.sqrt(stretch), y, cz + (Math.sin(a) * rr) / Math.sqrt(stretch))
      })
    const first = rows[0] as (typeof CLIFF)[number]
    const rings = [ring(low - foot, first[1] * (1 + (foot / (high - low)) * 0.7), 0.5), ...rows.map(([y, r], k) => ring(lerp(low, high, y), r, k < 2 ? 0.4 : 0))]
    return painted(loft(rings, 0.62), (y, up) => {
      if (up > 0.75) return TOP
      const t = (y - low) / (high - low)
      return (rows.find(([top]) => t < top) ?? first)[2]
    })
  }
  const main = block(0, 0, radius, 0, height * 0.86, CLIFF, root)
  const side = rng.range(0, TAU)
  const crown = block(Math.cos(side) * radius * 0.3, Math.sin(side) * radius * 0.24, radius * 0.5, height * 0.84, height, [[0, 1, WALL], [0.55, 0.96, WALL], [0.6, 1.04, LAYER], [1, 1, LAYER]], 1)
  return {
    geometry: join(main, crown),
    strata,
    solids: [],
    footing: footing(main, sides, CLIFF.slice(0, 5).map(([y]) => y * height * 0.86), height * 0.84),
    reach: radius * 1.5,
  }
}

/** A loose block, half sunk. */
function boulder(seed: number, radius: number, sides: number, rows: number): Formation {
  const s = new Sculpt()
  const height = radius * 0.76
  s.add(stone(seed, radius * 1.1, height, radius * 0.9, sides, rows), WALL, 0, new THREE.Matrix4().makeTranslation(0, height * 0.55, 0))
  return { geometry: s.build(), strata: radius * 0.3, solids: [{ x: 0, z: 0, radius: radius * 0.98, top: height * 1.45 }], reach: radius * 1.2 }
}

/** Boulders that have no business standing on top of each other. */
function balanced(seed: number): Formation {
  const s = new Sculpt()
  const stones = [
    { y: 3.2, r: [5.4, 4.4, 4.6], x: 0, z: 0, tilt: 0.06, tint: WALL },
    { y: 9.4, r: [3.0, 2.6, 3.2], x: 0.8, z: -0.3, tilt: -0.12, tint: LAYER },
    { y: 14.2, r: [5.0, 2.8, 4.2], x: -0.5, z: 0.4, tilt: 0.14, tint: TOP },
    { y: 18.4, r: [1.9, 1.9, 1.8], x: 0.6, z: 0.3, tilt: -0.2, tint: WALL },
  ]
  stones.forEach((b, i) => {
    const m = new THREE.Matrix4().compose(V(b.x, b.y, b.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(b.tilt, i * 1.3, -b.tilt)), V(1, 1, 1))
    s.add(stone(seed + i, b.r[0] as number, b.r[1] as number, b.r[2] as number, 14, 9), b.tint, i + 1, m)
  })
  return { geometry: s.build(), strata: 1.5, solids: [{ x: 0, z: 0, radius: 5.2, top: 20 }], reach: 7 }
}

/** One pillar with a broad flat hat, as wind and rain leave them; `tilt` tips the hat towards +z and +x. */
export function pillar(s: Sculpt, rng: Rng, x: number, z: number, radius: number, height: number, part: number, tint: { stem: string; band: string; hat: string }, tilt: readonly [number, number]): void {
  const sides = Math.round(lerp(10, 14, smoothstep(2, 7, radius)))
  const phase = rng.range(0, TAU)
  const wave = (a: number, y: number): number => 1 + 0.09 * Math.sin(a * 3 + phase) + 0.05 * Math.sin(a * 5 + y * 0.05 + phase)
  const neck = height - radius * 1.25
  const at = new THREE.Matrix4().makeTranslation(x, 0, z)
  s.lathe([[radius * 1.6, -radius * 1.6 - 2], [radius * 1.4, 0], [radius * 1.04, height * 0.16], [radius * 0.92, height * 0.44], [radius * 0.86, height * 0.52], [radius * 0.62, neck + radius * 0.3]], { colors: [tint.stem, tint.stem, tint.stem, tint.band, tint.stem], part, sides, flute: wave, matrix: at })
  const tip = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt[0], 0, -tilt[1])).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), phase))
  const hat = new THREE.Matrix4().compose(V(x, neck, z), tip, V(1, 1, 1))
  s.lathe([[radius * 0.5, -radius * 0.05], [radius * 1.95, radius * 0.2], [radius * 2.1, radius * 0.5], [radius * 1.65, radius * 0.92], [radius * 0.8, radius * 1.22], [0.0001, radius * 1.3]], { colors: [tint.hat], part: part + 1, sides, flute: wave, matrix: hat })
}

/** A little congregation of capped pillars. */
function grove(seed: number): Formation {
  const s = new Sculpt()
  const rng = createRng(seed)
  const solids: LocalSolid[] = []
  const lean: [number, number] = [0.2, rng.range(-0.12, 0.12)]
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4 + rng.range(-0.3, 0.3)
    const r = i === 0 ? 0 : 6.5 + i * 2.2
    const height = [27, 20, 22, 14, 17, 10][i] as number
    const radius = 1.4 + height * 0.055
    const x = Math.cos(a) * r
    const z = Math.sin(a) * r
    pillar(s, rng, x, z, radius, height, i * 2, { stem: WALL, band: LAYER, hat: TOP }, lean)
    solids.push({ x, z, radius: radius * 1.3, top: height })
  }
  return { geometry: s.build(), strata: 1.9, solids, reach: 18 }
}

/** Ribs of something that swam here when there was water. */
function ribs(seed: number): Formation {
  const s = new Sculpt()
  const rng = createRng(seed)
  const solids: LocalSolid[] = []
  const count = 6
  const spine: THREE.Vector3[] = []
  for (let i = 0; i <= 7; i++) {
    const t = i / 7
    spine.push(V((t - 0.5) * 27, 1.2 + 8.6 * Math.sin(Math.PI * (0.12 + t * 0.8)), Math.sin(t * 3) * 0.8))
  }
  const curve = new THREE.CatmullRomCurve3(spine)
  for (let i = 0; i < 13; i++) {
    const t = (i + 0.5) / 13
    const p = curve.getPointAt(t)
    s.ball([p.x, p.y, p.z], 0.95 - 0.35 * Math.abs(t - 0.45), TOP, 60 + (i % 2), { squash: [1.15, 1.1, 1.2], sides: 8, rows: 5 })
  }
  for (let i = 0; i < count; i++) {
    const p = curve.getPointAt((i + 0.8) / (count + 0.6))
    for (const side of [-1, 1]) {
      // One rib has broken off halfway.
      const broken = i === 4 && side === 1
      const w = p.y * 0.72
      const x = p.x - 0.6
      const path = [p, V(p.x + 0.5, p.y * 1.0, p.z + side * w * 0.72), V(x, p.y * 0.55, p.z + side * w * 1.02)]
      if (!broken) path.push(V(x - 0.8, p.y * 0.08, p.z + side * w * 0.8), V(x - 1.2, -2, p.z + side * w * 0.6))
      s.tube(path, (t) => 0.62 - 0.26 * t, { color: rng.chance(0.3) ? WALL : TOP, part: 2 + i * 2 + (side > 0 ? 1 : 0), sides: 7, steps: broken ? 6 : 10, cap: true })
      if (!broken) solids.push({ x: x - 0.7, z: p.z + side * w * 0.86, radius: 0.95, top: p.y })
    }
  }
  return { geometry: s.build(), strata: 1.4, solids, reach: 17 }
}

/** A natural arch, painted like the rocks around it. */
function arch(seed: number): Formation {
  const span = 44
  const height = 34
  const thickness = 5
  const g = painted(archGeometry(seed, span, height, thickness), () => WALL)
  const solids: LocalSolid[] = [-1, 1].map((s) => ({ x: (s * span) / 2, z: 0, radius: thickness * 1.8, top: height * 0.7 }))
  return { geometry: g, strata: 2.8, solids, reach: span / 2 + 9 }
}

/** Names of the shared rocks. */
export type FormationName =
  | 'mesa'
  | 'butte'
  | 'needle'
  | 'spike'
  | 'mushroom'
  | 'toadstool'
  | 'fin'
  | 'boulder'
  | 'pebble'
  | 'slab'
  | 'arch'
  | 'balanced'
  | 'grove'
  | 'ribs'
  | 'table'
  | 'citadel'

/** Builds the sixteen shared shapes; every one is drawn many times. */
export function formations(seed: number): Record<FormationName, Formation> {
  const cap = (radius: number, height: number): LocalSolid[] => [{ x: 0, z: 0, radius: radius * 1.12, bottom: height * 0.6, top: height }]
  return {
    mesa: cliff(seed + 1, 32, 52, 30, 12, 4.4),
    butte: cliff(seed + 2, 17, 44, 24, 10, 3.6),
    needle: rooted({ seed: seed + 3, radius: 9.5, height: 66, style: 'needle', segments: 20 }, 4.4, 13, 20, 60),
    spike: rooted({ seed: seed + 4, radius: 6.4, height: 38, style: 'needle', segments: 16 }, 2.8, 9, 16, 34),
    mushroom: rooted({ seed: seed + 5, radius: 11, height: 25, style: 'mushroom', segments: 22 }, 2.2, 15, 11, 15.5, cap(11, 25)),
    toadstool: rooted({ seed: seed + 6, radius: 6.5, height: 13, style: 'mushroom', segments: 18 }, 1.4, 9, 9, 8, cap(6.5, 13)),
    fin: rooted({ seed: seed + 7, radius: 12, height: 40, style: 'fin', segments: 26 }, 3.2, 22, 26, 36),
    boulder: boulder(seed + 8, 4.6, 14, 9),
    pebble: boulder(seed + 9, 2.1, 10, 6),
    slab: rock({ seed: seed + 10, radius: 6.8, height: 3, style: 'slab', segments: 14 }, 0.9, [{ x: 0, z: 0, half: [8, 4.8], top: 2.9, walkable: true }], 9),
    arch: arch(seed + 11),
    balanced: balanced(seed + 12),
    grove: grove(seed + 13),
    ribs: ribs(seed + 14),
    table: cliff(seed + 15, 128, 150, 34, 70, 14),
    citadel: cliff(seed + 16, 66, 205, 26, 70, 17),
  }
}
