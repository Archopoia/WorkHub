import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import type { LocalSolid } from '@/engine/kit/prop'
import { creased, rockGeometry } from '@/engine/kit/rocks'
import { clamp, lerp, noise2 } from '@/world/noise'
import { footing, type Footing } from './footing'
import { join, loft, painted, pillar, stone } from './formations'
import { REGION_NATURE } from './regions'
import { Sculpt, blend } from './Sculpt'

/** A shape on the horizon that tells people where they are. */
export interface Landmark {
  region: number
  x: number
  z: number
  /** Metres above the ground. */
  height: number
  /** Radius of ground it covers. */
  reach: number
  /** One line for signposts, maps and people who give directions. */
  text: { en: string; fr: string }
}

const TAU = Math.PI * 2
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)

/** Bearing in degrees beside the spoke of the region, distance from the hub, height, reach, text. */
const PLACES: ReadonlyArray<readonly [bearing: number, distance: number, height: number, reach: number, en: string, fr: string]> = [
  [0, 520, 186, 125, 'The Moon Cradle: two horns of stone that seem to hold the great moon.', 'Le Berceau de la lune : deux cornes de pierre qui semblent porter la grande lune.'],
  [56, 540, 118, 62, 'The Cairn: six giant stones, one on top of the other, and nobody knows who laid them.', 'Le Cairn : six pierres géantes posées l’une sur l’autre, et personne ne sait par qui.'],
  [101, 560, 96, 118, 'The Window: a wall of rock with a perfectly round hole full of sky.', 'La Fenêtre : un mur de roche percé d’un rond parfait, plein de ciel.'],
  [147, 500, 62, 120, 'The Old Swimmer: the bones of a sea creature, from when there was a sea.', 'Le Vieux Nageur : les os d’une bête marine, du temps où il y avait la mer.'],
  [190, 520, 104, 84, 'The Stone Choir: tall pillars with tilted hats, all listening the same way.', 'Le Chœur de pierre : de hauts piliers aux chapeaux penchés, qui écoutent du même côté.'],
  [236, 540, 98, 122, 'The Breaker: a wave that turned to stone the moment before it fell.', 'La Déferlante : une vague changée en pierre juste avant de retomber.'],
  [281, 560, 122, 122, 'The Giant’s Stairs: seven steps up to a gate that opens on nothing.', 'L’Escalier du géant : sept marches jusqu’à une porte qui ne donne sur rien.'],
  [325, 540, 168, 52, 'The Auger: a spire twisted like a screw, as if someone had meant to drill the sky.', 'La Vrille : une flèche torsadée comme une vis, comme si l’on avait voulu percer le ciel.'],
]

/** Where the landmark of region k stands (hub at 0, 0; north is -z) and how to speak of it. */
export function regionLandmark(k: number): Landmark {
  const region = ((k % 8) + 8) % 8
  const [bearing, distance, height, reach, en, fr] = PLACES[region] as (typeof PLACES)[number]
  const a = (bearing / 180) * Math.PI
  return { region, x: Math.sin(a) * distance, z: -Math.cos(a) * distance, height, reach, text: { en, fr } }
}

/** Shape of a landmark facing the hub with its +z side. */
interface LandmarkShape {
  geometry: THREE.BufferGeometry
  strata: number
  solids: LocalSolid[]
  /** Outline of its foot; blocks the way besides `solids`. */
  footing?: Footing
}

interface Hues {
  main: string
  second: string
  pale: string
}

function moonCradle({ main, second, pale }: Hues): LandmarkShape {
  const s = new Sculpt()
  const solids: LocalSolid[] = []
  for (const side of [-1, 1]) {
    // One horn has lost its tip.
    const whole = side === 1
    const arc = (deg: number, r: number): THREE.Vector3 => V(side * Math.sin((deg / 180) * Math.PI) * r, 104 - Math.cos((deg / 180) * Math.PI) * r, 0)
    const path = [V(side * 34, -26, 4), arc(25, 106), arc(48, 104), arc(76, 102), arc(103, 101)]
    if (whole) path.push(arc(126, 103), arc(141, 113))
    else path.push(arc(113, 101))
    const end = whole ? 1 : 0.72
    const thick = (t: number): number => {
      const u = t * end
      const ridge = Math.abs(Math.sin(u * 34))
      return (19 * Math.pow(1 - u, 0.85) + 1.2) * (1 + 0.07 * ridge * (1 - u * 0.5)) + 5 * Math.pow(Math.max(0, 1 - u * 6), 2)
    }
    const steps = whole ? 44 : 34
    const colors = Array.from({ length: 6 }, (_, i) => (i % 6 === 4 ? second : main))
    s.tube(path, thick, { color: main, bands: colors, part: whole ? 1 : 2, sides: 16, steps, cap: !whole, point: whole, flute: (a) => 1 + 0.06 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 5) })
    if (whole) {
      s.tube([arc(120, 102.4), arc(130, 104.6), arc(141.6, 114)], (t) => 4.9 * (1 - t * 0.9), { color: pale, part: 3, sides: 12, steps: 6, point: true })
    }
    // The horn leans outwards: where the ground lies higher it stands further out.
    solids.push({ x: side * 40, z: 2, radius: 22, top: 60 }, { x: side * 53, z: 0, radius: 19, bottom: 3, top: 90 }, { x: side * 67, z: 0, radius: 15, bottom: 6, top: 90 })
  }
  // The lost tip lies where it fell.
  s.tube([V(-96, 1, 38), V(-78, 5, 46), V(-58, 3, 60), V(-46, -3, 70)], (t) => 7.4 * Math.pow(1 - t, 0.8) + 0.6, { color: pale, part: 4, sides: 10, steps: 8, cap: true })
  solids.push({ x: -94, z: 40, radius: 6.5, top: 7 }, { x: -84, z: 44, radius: 7.5, top: 10 }, { x: -72, z: 50, radius: 7, top: 10 }, { x: -60, z: 58, radius: 5, top: 7 })
  for (const [x, z, r, tint] of [[60, 22, 9, second], [-66, 18, 11, main], [84, -14, 7, main], [48, 30, 5, main]] as const) {
    s.add(stone(x + 400, r, r * 0.7, r * 0.9, 12, 8), tint, 10 + (x % 7), new THREE.Matrix4().makeTranslation(x, r * 0.35, z))
    solids.push({ x, z, radius: r * 0.95, top: r })
  }
  return { geometry: s.build(), strata: 5, solids }
}

function cairn({ main, second, pale }: Hues): LandmarkShape {
  const s = new Sculpt()
  // Half width, half height, shift x and z, tilt; the third stone is wider than the one it lies on.
  const pile = [
    [38, 16, 0, 0, 0.03, main],
    [24, 13, 6, -2, -0.07, second],
    [33, 9.5, -4, 3, 0.09, pale],
    [16, 11.5, 5, 0, -0.1, main],
    [21, 6.5, -1, -2, 0.12, second],
    [8, 7, 3, 1, -0.16, PAINT.coral],
  ] as const
  let y = -5
  pile.forEach(([r, h, x, z, tilt, tint], i) => {
    y += h * (i === 0 ? 0.9 : 0.93)
    const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt * 0.6, i * 0.9, tilt)), V(1, 1, 1))
    s.add(stone(70 + i, r, h, r * 0.86, 26, 14), tint, i + 1, m)
    y += h * 0.93
  })
  // Somebody climbed it once and left a pennant.
  s.tube([V(3, y - 2, 1), V(3.4, y + 15, 1)], () => 0.45, { color: PAINT.bark, part: 20, sides: 6, steps: 1, cap: true })
  s.leaf({ at: [3.3, y + 12, 1], yaw: 1.4, length: 14, width: 2.6, rise: 0.12, bend: 0.5, steps: 5, outline: (t) => 1 - t * 0.9, roll: Math.PI / 2, color: PAINT.crimson, part: 21, flat: true })
  for (const [x, z, r] of [[46, 12, 9], [-44, 20, 12], [-30, 40, 6], [22, 44, 7]] as const) s.add(stone(x + 200, r, r * 0.72, r, 12, 8), r > 8 ? main : second, 30 + (r % 5), new THREE.Matrix4().makeTranslation(x, r * 0.3, z))
  return {
    geometry: s.build(),
    strata: 4.2,
    solids: [{ x: 3.5, z: 0, radius: 34, top: 118 }, { x: -3.5, z: 0, radius: 34, top: 118 }, { x: 46, z: 12, radius: 8.6, top: 9 }, { x: -44, z: 20, radius: 11.4, top: 12 }, { x: -30, z: 40, radius: 5.8, top: 6 }, { x: 22, z: 44, radius: 6.8, top: 7 }],
  }
}

function roundWindow({ main, second, pale }: Hues): LandmarkShape {
  const s = new Sculpt()
  const skyline = [[-108, -40], [-104, 14], [-96, 30], [-92, 58], [-78, 63], [-74, 79], [-52, 83], [-46, 92], [-18, 96], [16, 93], [22, 84], [44, 82], [50, 66], [68, 63], [72, 41], [88, 36], [94, 12], [104, -40]] as const
  const wall = new THREE.Shape(skyline.map(([x, y]) => new THREE.Vector2(x, y)).reverse())
  const hole = new THREE.Path()
  hole.absarc(-4, 50, 25, 0, TAU, true)
  wall.holes.push(hole)
  const slab = new THREE.ExtrudeGeometry(wall, { depth: 24, bevelEnabled: true, bevelThickness: 4, bevelSize: 3, bevelSegments: 2, curveSegments: 40 }).translate(0, 0, -12)
  // The face bulges and the ends fall back, so the light finds something to do.
  const p = slab.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1.25 - 0.004 * p.getY(i)) - Math.pow(p.getX(i) / 100, 2) * 26)
  slab.deleteAttribute('uv')
  slab.deleteAttribute('normal')
  const face = creased(slab, 0.5)
  s.add(face, main, 1)
  // A ring of paler stone frames the hole.
  const frame = Array.from({ length: 49 }, (_, i) => {
    const a = (i / 48) * TAU
    return V(-4 + Math.cos(a) * 27.4, 50 + Math.sin(a) * 27.4, 14.6)
  })
  s.tube(frame, () => 3.1, { color: pale, part: 2, sides: 8, steps: 48 })
  // Its foot is straight: only the ends of the skyline bend back, and they carry the foot with them.
  const solids: LocalSolid[] = [{ x: -2, z: -27.5, half: [105, 21.5], top: 24 }]
  for (const [x, z, r, h] of [[-84, 16, 19, 46], [70, 14, 17, 38], [-40, 24, 12, 17], [34, 24, 14, 15]] as const) {
    s.add(rockGeometry({ seed: 300 + x, radius: r, height: h, style: 'mesa', segments: 20 }), second, 10 + (r % 9), new THREE.Matrix4().makeRotationY(x).setPosition(x, -2, z))
    solids.push({ x, z, radius: r * 1.1, top: h })
  }
  return { geometry: s.build(), strata: 4.6, solids }
}

function oldSwimmer({ second }: Hues): LandmarkShape {
  const s = new Sculpt()
  const solids: LocalSolid[] = []
  const bone = PAINT.bone
  const shade = PAINT.cream
  const spine = new THREE.CatmullRomCurve3([V(-62, 20, 0), V(-44, 40, 2), V(-16, 53, 0), V(18, 50, -3), V(48, 33, 0), V(74, 13, 6), V(98, 3, 16), V(118, -6, 30)])
  const beads = 26
  for (let i = 0; i < beads; i++) {
    const t = (i + 0.5) / beads
    const c = spine.getPointAt(t)
    const r = 5.2 * (1 - 0.72 * Math.pow(t, 1.4))
    s.ball([c.x, c.y, c.z], r, i % 2 ? bone : shade, 100 + (i % 2), { squash: [0.85, 1, 1], sides: 10, rows: 6 })
    // Every bead carries a thorn; it must have been a proud back.
    const next = spine.getPointAt(Math.min(1, t + 0.02))
    const out = V(-(next.y - c.y), next.x - c.x, 0).normalize()
    s.tube([c, c.clone().addScaledVector(out, r * 2.6)], (u) => r * 0.42 * (1 - u * 0.75), { color: bone, part: 102, sides: 5, steps: 1, point: true })
    if (c.y < r + 4) solids.push({ x: c.x, z: c.z, radius: r, top: c.y + r })
  }
  const ribsOn = 8
  for (let i = 0; i < ribsOn; i++) {
    const c = spine.getPointAt(0.13 + i * 0.077)
    const drop = c.y
    for (const side of [-1, 1]) {
      const broken = i === 5 && side === 1
      const w = drop * 0.62
      const path = [c, V(c.x + 3, drop * 1.0, side * w * 0.7), V(c.x + 1, drop * 0.58, side * w)]
      if (!broken) path.push(V(c.x - 4, drop * 0.14, side * w * 0.84), V(c.x - 7, -8, side * w * 0.6))
      s.tube(path, (t) => 3.3 - 1.7 * t, { color: side > 0 ? bone : shade, part: 2 + i * 2 + (side > 0 ? 1 : 0), sides: 9, steps: broken ? 9 : 16, cap: true })
      if (!broken) solids.push({ x: c.x - 4.5, z: side * w * 0.8, radius: 3.4, top: 30 })
    }
  }
  // The skull lies with its beak in the sand, one round eye looking at the hub.
  const jaw = (points: THREE.Vector3[], r: (t: number) => number, part: number, color: string): void => {
    s.tube(points, r, { color, part, sides: 14, steps: 14, oval: 0.72, point: true })
  }
  jaw([V(-56, 21, 0), V(-68, 21, 1), V(-84, 14, 3), V(-104, 5, 6), V(-126, -6, 10)], (t) => 13.5 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)), 0.8) + 0.6, 40, bone)
  jaw([V(-60, 9, 0), V(-76, 4, 3), V(-94, -2, 7), V(-108, -7, 10)], (t) => 6 * (1 - t * 0.7), 41, shade)
  const eye = new THREE.Matrix4().compose(V(-70, 20.5, 8.6), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - 0.1, 0, 0.12)), V(1, 1, 1))
  s.lathe([[5.6, -1], [6, 1.2], [4.4, 1.6], [3.9, 0.2], [0.0001, 0]], { colors: [shade, shade, shade, PAINT.plum], part: 42, sides: 20, matrix: eye })
  solids.push({ x: -72, z: 2, radius: 10, top: 32 }, { x: -86, z: 3.5, radius: 10, top: 20 }, { x: -101, z: 6, radius: 8, top: 14 }, { x: -113, z: 8, radius: 5, top: 7 })
  for (const [x, z, r] of [[20, 34, 7], [-30, 40, 5], [66, 24, 6]] as const) {
    s.add(stone(x + 90, r, r * 0.6, r, 12, 8), second, 60 + r, new THREE.Matrix4().makeTranslation(x, r * 0.25, z))
    solids.push({ x, z, radius: r, top: r * 0.8 })
  }
  return { geometry: s.build(), strata: 7, solids }
}

function stoneChoir({ main, second, pale }: Hues): LandmarkShape {
  const s = new Sculpt()
  const rng = createRng('choir')
  const solids: LocalSolid[] = []
  const placed: Array<[number, number, number]> = []
  const hats = [second, second, pale, blend(second, PAINT.crimson, 0.35)]
  for (let tries = 0; placed.length < 27 && tries < 900; tries++) {
    const a = rng.range(0, TAU)
    const d = Math.sqrt(rng.next())
    const x = Math.cos(a) * d * 82
    const z = Math.sin(a) * d * 44
    // The tallest stand in the back row, left of the middle, as in any choir.
    const tall = clamp(1.06 - Math.hypot((x + 18) / 84, (z + 14) / 62) + rng.range(-0.2, 0.12), 0.08, 1)
    const height = 20 + 82 * tall
    const radius = 2.5 + 4 * tall
    if (placed.some(([px, pz, pr]) => Math.hypot(px - x, pz - z) < (pr + radius) * 1.9)) continue
    placed.push([x, z, radius])
    // Every hat tips towards the hub and a little to the east.
    pillar(s, rng, x, z, radius, height, placed.length * 2, { stem: main, band: pale, hat: rng.pick(hats) }, [0.24, -0.16])
    solids.push({ x, z, radius: radius * 1.3, top: height })
  }
  return { geometry: s.build(), strata: 5.4, solids }
}

function breaker({ main, second, pale }: Hues): LandmarkShape {
  // Seen from the hub in profile: the wave is a ribbon between its back and its hollow, from the foot to the tip of the lip.
  const line = (points: ReadonlyArray<readonly [number, number]>, count: number): THREE.Vector3[] => new THREE.CatmullRomCurve3(points.map(([x, y]) => V(x, y, 0))).getPoints(count)
  const steps = 24
  const back = line([[-96, -34], [-86, 3], [-67, 19], [-47, 40], [-27, 64], [-6, 85], [16, 97], [38, 99], [57, 91], [69, 76], [72, 60], [66, 46]], steps)
  const hollow = line([[60, -34], [38, 2], [20, 10], [10, 24], [8, 41], [13, 57], [24, 69], [37, 74], [49, 72], [57, 65], [62, 56], [66, 46]], steps)
  const slices = 18
  /** Point of the wave: `t` from foot to lip, `across` from back to hollow, `along` from the face to the tail. */
  const at = (t: number, across: number, along: number): THREE.Vector3 => {
    const u = along / slices
    const size = lerp(1, 0.3, Math.pow(u, 1.5)) * (1 + 0.05 * Math.sin(u * 9))
    const p = (back[t] as THREE.Vector3).clone().lerp(hollow[t] as THREE.Vector3, across)
    // The tail trails behind and sinks into the sand; the face is broken off at a slant.
    return V(p.x * size - 46 * u * u, p.y < 0 ? p.y : p.y * size - 5 * u * u, lerp(50, -150, u) - 0.16 * p.y * (1 - u))
  }
  const s = new Sculpt()
  const quads = (part: number, rows: number, columns: number, point: (row: number, column: number) => THREE.Vector3, tint: (row: number, column: number) => string): void => {
    const byTint = new Map<string, number[]>()
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < columns; c++) {
        const [p, q, v, w] = [point(r, c), point(r, c + 1), point(r + 1, c), point(r + 1, c + 1)] as const
        const color = tint(r, c)
        let list = byTint.get(color)
        if (!list) byTint.set(color, (list = []))
        for (const k of [p, q, v, q, w, v]) list.push(k.x, k.y, k.z)
      }
    }
    for (const [color, list] of byTint) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3))
      s.add(creased(g, 0.6), color, part)
    }
  }
  const foam = steps - 5
  const bands = 5
  quads(1, steps, bands, (r, c) => at(r, c / bands, 0), (r, c) => (r >= foam ? pale : c % 2 ? second : main))
  quads(2, slices, steps, (r, c) => at(c, 0, r), (_, c) => (c >= foam ? pale : c % 6 > 3 ? second : main))
  quads(3, slices, steps, (r, c) => at(steps - c, 1, r), (_, c) => (steps - c > foam ? pale : c % 4 > 1 ? main : second))
  // Fingers of foam along the lip, reaching for the ground.
  for (let i = 0; i < 6; i++) {
    const tip = at(steps, 0, i * 2.1)
    const long = (1 - i * 0.12) * (i % 2 ? 11 : 17)
    s.tube([tip.clone().add(V(2, 8, 0)), tip, tip.clone().add(V(-5, -long * 0.6, 1)), tip.clone().add(V(-13, -long, 2))], (t) => 4.6 * (1 - i * 0.1) * Math.pow(1 - t, 0.7) + 0.2, { color: pale, part: 10 + i, sides: 8, steps: 7, point: true })
  }
  const lean = -0.36
  const turn = new THREE.Matrix4().makeRotationY(lean)
  const solids: LocalSolid[] = []
  for (let i = 0; i < 6; i++) {
    const u = (i + 0.5) / 6
    const size = lerp(1, 0.3, Math.pow(u, 1.5))
    const c = V(-29 * size - 46 * u * u, 0, lerp(50, -150, u)).applyMatrix4(turn)
    solids.push({ x: c.x, z: c.z, half: [57 * size, 17.5], yaw: lean, top: 80 * size })
  }
  const wave = s.build().applyMatrix4(turn)
  // Drops that never landed.
  const drops = new Sculpt()
  for (const [x, z, r] of [[84, 70, 8], [104, 52, 5], [68, 92, 4]] as const) {
    drops.add(stone(x + 130, r, r * 0.9, r, 12, 8), pale, 30 + r, new THREE.Matrix4().makeTranslation(x, r * 0.5, z))
    solids.push({ x, z, radius: r, top: r * 1.4 })
  }
  return { geometry: join(wave, drops.build()), strata: 7, solids }
}

function giantStairs({ main, second, pale }: Hues): LandmarkShape {
  const s = new Sculpt()
  const rng = createRng('stairs')
  const solids: LocalSolid[] = []
  const steps = 7
  const rise = 13.5
  const right = 104
  for (let i = 0; i < steps; i++) {
    const left = -112 + i * 27
    const w = right - left
    const depth = 58 - i * 4.4
    const corners = [[left, -depth / 2], [left + 5, depth / 2 - 5], [left + 14, depth / 2], [left + w * 0.45, depth / 2 + 4], [right - 12, depth / 2 - 1], [right, depth / 2 - 12], [right + 2, -depth / 2 + 10], [right - 14, -depth / 2 - 2], [left + w * 0.5, -depth / 2 - 5], [left + 12, -depth / 2 - 3]] as const
    const jog = corners.map(() => [rng.range(-1.6, 1.6), rng.range(-1.6, 1.6)] as const)
    const ring = (y: number, grow: number): THREE.Vector3[] => corners.map(([x, z], k) => V(x + (jog[k] as readonly [number, number])[0] + Math.sign(x - (left + right) / 2) * grow, y, z + (jog[k] as readonly [number, number])[1] + Math.sign(z) * grow)).reverse()
    const y = i * rise
    const low = i === 0 ? -34 : y - 1.5
    const block = loft([ring(low, i === 0 ? 5 : 1), ring(y + rise * 0.62, 0), ring(y + rise * 0.64, 1.6), ring(y + rise, 1.2)], 0.5)
    s.add(painted(block, () => main), i % 2 ? main : second, i + 1)
    solids.push({ x: (left + right) / 2, z: 0, half: [w / 2 + (i === 0 ? 4 : 1), depth / 2 + (i === 0 ? 6 : 2)], bottom: y - 20, top: y + rise, walkable: true })
  }
  const top = steps * rise
  // The gate: two posts, a lintel that has slipped, and sky behind it.
  const post = (x: number, h: number, part: number): void => {
    s.lathe([[5.6, top - 3], [4.6, top + 2], [4.1, top + h * 0.6], [4.7, top + h]], { colors: [pale], part, sides: 7, matrix: new THREE.Matrix4().makeTranslation(x, 0, 0) })
    solids.push({ x, z: 0, radius: 4.8, bottom: top - 2, top: top + h })
  }
  post(66, 23, 20)
  post(90, 21, 21)
  const lintel = new THREE.BoxGeometry(44, 5.4, 10).applyMatrix4(new THREE.Matrix4().compose(V(77, top + 24.6, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.08, -0.075)), V(1, 1, 1)))
  s.add(lintel, PAINT.coral, 22)
  for (const [x, z, r] of [[-92, 44, 9], [-40, 46, 7], [30, 44, 10], [-124, 14, 8]] as const) {
    s.add(stone(x + 210, r, r * 0.7, r, 12, 8), r > 8 ? second : main, 40 + r, new THREE.Matrix4().makeTranslation(x, r * 0.3, z))
    solids.push({ x, z, radius: r * 0.95, top: r })
  }
  return { geometry: s.build(), strata: 4.5, solids }
}

function auger({ main, second, pale }: Hues): LandmarkShape {
  const sides = 24
  const rows = 46
  const height = 168
  const rings: THREE.Vector3[][] = []
  const lobe = (a: number): number => 1 + 0.2 * Math.cos(a * 3)
  for (let k = 0; k <= rows; k++) {
    const t = k / rows
    const y = lerp(-20, height, t)
    const r = 27 * Math.pow(1 - t, 0.78) + 1.4 + 9 * Math.pow(Math.max(0, 1 - t * 6), 2)
    const turn = t * TAU * 1.9
    const sway = 9 * Math.sin(t * 2.6) * t
    rings.push(
      Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * TAU
        const rr = r * lobe(a)
        return V(Math.cos(a + turn) * rr + sway, y, Math.sin(a + turn) * rr)
      }),
    )
  }
  const g = loft(rings, 0.55)
  // Each of the three blades keeps its own colour all the way up.
  const spire = painted(g, (y, _up, x, z) => {
    const t = clamp((y + 20) / (height + 20), 0, 1)
    if (t > 0.93) return pale
    const a = Math.atan2(z, x - 9 * Math.sin(t * 2.6) * t) - t * TAU * 1.9
    return Math.cos(a * 3) > 0.1 ? main : second
  }, 1)
  const s = new Sculpt()
  const solids: LocalSolid[] = [{ x: 0, z: 0, radius: 20, top: height }]
  // What it drilled out of the ground lies around it in a ring.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.3
    const r = 5 + 3 * Math.abs(noise2(i * 1.7, 2, 12)) * 2
    const d = 44 + 4 * Math.sin(i * 2.2)
    const x = Math.cos(a) * d
    const z = Math.sin(a) * d
    s.add(stone(500 + i, r, r * 0.75, r * 0.9, 12, 8), i % 3 ? second : pale, 30 + i, new THREE.Matrix4().makeTranslation(x, r * 0.3, z))
    solids.push({ x, z, radius: r * 0.95, top: r })
  }
  return { geometry: join(spire, s.build()), strata: 6, solids, footing: footing(spire, 24, [-2, 2, 6, 12, 20], 60) }
}

const BUILDERS: ReadonlyArray<(hues: Hues) => LandmarkShape> = [moonCradle, cairn, roundWindow, oldSwimmer, stoneChoir, breaker, giantStairs, auger]

/** Models the landmark of region k, painted in the colours of its region. */
export function landmarkShape(k: number): LandmarkShape {
  const [main, second] = (REGION_NATURE[k] as (typeof REGION_NATURE)[number]).rock
  return (BUILDERS[k] as (typeof BUILDERS)[number])({ main, second, pale: blend(main, PAINT.bone, 0.62) })
}
