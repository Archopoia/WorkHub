import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import { Sculpt } from './Sculpt'
import { patternOf, type Cuts, type Pattern, type Spot } from './SoftBodies'

/** The shape of the flock's own animal: a pebble of fleece on stilts, ears like leaves, a long soft nose. */

/** What an animal wears on its head. */
export const HORNS = ['stubs', 'ram', 'lyre', 'spiral', 'twigs', 'tuft'] as const
export type Horns = (typeof HORNS)[number]

/** What is strapped to its back: nothing, a saddle for a load, or a rack with sixteen hollows over its rump. */
export type Gear = 'none' | 'saddle' | 'rack'

/** Height of the hip and of the knee over the ground, and of the middle of the body. */
export const HIP = 0.6
export const KNEE = 0.31
export const HEART = 0.76
/** Where the legs are fastened, before and behind. */
export const FORE = 0.19
export const HIND = -0.23
/** Where neck and body meet, and where the head sits on the neck. */
export const NECK = new THREE.Vector3(0, 0.78, 0.25)
export const POLL = new THREE.Vector3(0, 1.08, 0.38)
/** Where the nose begins, and its length from there. */
export const SNOUT = POLL.z + 0.13
export const NOSE = 0.29
/** Middle of the left eye. */
export const EYE = new THREE.Vector3(0.082, POLL.y + 0.035, POLL.z + 0.09)
/** Hinge of the lower jaw. */
export const JAW = new THREE.Vector3(0, POLL.y - 0.02, POLL.z + 0.02)

/** Pieces of the body. Every flower takes two, for its face and its underside; what an animal carries follows after 32. */
export const PART = { fleece: 0, neck: 6, head: 7, eyes: 8, nose: 9, ear: 10, leg: 12, tail: 16, horns: 17, lid: 23, flowers: 24, jaw: 30, palate: 31, gear: 56 } as const

/** Where the three flowers sit on its back. */
export const FLOWER_AT: ReadonlyArray<readonly [number, number, number]> = [[0.05, 1.065, -0.12], [-0.13, 0.95, 0.05], [0.12, 0.93, -0.22]]

/** The saddle: where its load stands, and how wide and deep that place is. */
export const SEAT = { top: 1.14, middle: -0.08, wide: 0.59, deep: 0.42 } as const

/** The rack: four rows of four hollows, each a little farther forward than the one below. */
const RACK = { columns: 4, rows: 4, low: 0.5, rise: 0.247, wide: 0.76, deep: 0.17, back: -0.52, lean: 0.062 } as const

/** How the nose winds round what it holds: from so far along it on, and how wide. */
export const CURL = { from: 0.12, round: 0.066 } as const

/** Where things can be fastened. What sits on the back turns with the body, what sits on the head with the head. */
const LAMP: Spot = { at: [0.235, SEAT.top - 0.02, 0.2], part: PART.gear }
const LOOP: Spot = { at: [0.468, 1.02, -0.46], part: PART.gear }
const HOOK: Spot = { at: [0.44, 0.62, -0.6], part: PART.gear }

/** The fleece: a few big curls that overlap like clouds, as x, y, z and radius. */
const CURLS: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 0.76, 0.02, 0.27], [0, 0.73, -0.22, 0.225], [0, 0.75, 0.2, 0.2], [0.13, 0.7, -0.05, 0.2], [-0.13, 0.7, 0.08, 0.2], [0, 0.9, -0.1, 0.17],
]
const SQUASH = [1, 0.92, 1.08] as const

/** How finely an animal is cut: sides and steps of its pieces. */
interface Grain {
  readonly curl: readonly [number, number]
  readonly tuft: readonly [number, number]
  readonly head: readonly [number, number]
  readonly neck: readonly [number, number]
  readonly nose: readonly [number, number]
  readonly eye: readonly [number, number]
  readonly pupil: readonly [number, number]
  readonly leg: readonly [number, number]
  readonly tail: readonly [number, number]
  readonly ear: number
  /** Share of the sides and steps of horns and poles. */
  readonly horn: number
  readonly near: boolean
}

const FINE: Grain = { curl: [13, 9], tuft: [9, 6], head: [12, 8], neck: [9, 6], nose: [8, 8], eye: [9, 6], pupil: [7, 5], leg: [7, 9], tail: [8, 6], ear: 5, horn: 1, near: true }
const PLAIN: Grain = { curl: [8, 5], tuft: [6, 4], head: [8, 5], neck: [5, 2], nose: [5, 4], eye: [6, 3], pupil: [4, 3], leg: [4, 3], tail: [5, 4], ear: 3, horn: 0.5, near: false }

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)
const WHITE = '#ffffff'
const SKIN = PAINT.plum

/** Colours that stand for those of the owner until an animal is dressed. */
export const CLOTH = PAINT.crimson
export const TRIM = PAINT.gold

function body(s: Sculpt, g: Grain): void {
  CURLS.forEach(([x, y, z, r], i) => s.ball([x, y, z], r, WHITE, PART.fleece + i, { squash: SQUASH, sides: g.curl[0], rows: g.curl[1] }))
  s.tube([V(0, 0.76, 0.2), V(0, 0.92, 0.33), POLL.clone()], (t) => 0.105 - 0.035 * t, { color: SKIN, part: PART.neck, sides: g.neck[0], steps: g.neck[1] })
  s.ball([POLL.x, POLL.y + 0.015, POLL.z + 0.05], 0.105, SKIN, PART.head, { squash: [0.92, 0.92, 1.28], sides: g.head[0], rows: g.head[1] })
  s.ball([POLL.x, POLL.y + 0.1, POLL.z + 0.01], 0.075, WHITE, PART.fleece + 5, { squash: [1.1, 0.75, 1.1], sides: g.tuft[0], rows: g.tuft[1] })
  s.tube([V(0, POLL.y, SNOUT), V(0, POLL.y, SNOUT + 0.14), V(0, POLL.y, SNOUT + NOSE)], (t) => 0.062 - 0.026 * t, { color: SKIN, bands: g.near ? [SKIN, SKIN, PAINT.mauve] : [SKIN, PAINT.mauve], part: PART.nose, sides: g.nose[0], steps: g.nose[1], cap: true })
  for (const side of [-1, 1]) {
    s.ball([side * EYE.x, EYE.y, EYE.z], 0.034, PAINT.bone, PART.eyes, { sides: g.eye[0], rows: g.eye[1] })
    s.ball([side * 0.103, POLL.y + 0.038, POLL.z + 0.1], 0.019, PAINT.night, PART.eyes, { sides: g.pupil[0], rows: g.pupil[1] })
    s.leaf({ at: [side * 0.06, POLL.y + 0.05, POLL.z - 0.02], yaw: side * 1.35, length: 0.36, width: 0.072, rise: 0.9, bend: 0.7, steps: g.ear, fold: 0.35, color: SKIN, under: PAINT.rose, part: PART.ear + (side > 0 ? 0 : 1), flat: !g.near })
    for (const end of [1, -1]) {
      const id = PART.leg + (side > 0 ? 0 : 1) + (end > 0 ? 0 : 2)
      const x = side * 0.125
      const z = end > 0 ? FORE : HIND
      s.tube([V(x, HIP + 0.05, z), V(x, 0.45, z + end * 0.012), V(x, KNEE, z), V(x, 0.16, z - 0.012), V(x, 0.05, z)], (t) => 0.044 - 0.02 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5) + (t > 0.93 ? 0.012 : 0), { color: SKIN, part: id, sides: g.leg[0], steps: g.leg[1] })
      s.tube([V(x, 0.055, z), V(x, 0, z + 0.01)], (t) => 0.034 + 0.008 * t, { color: PAINT.bone, part: id, sides: g.leg[0], steps: 1, cap: true })
    }
  }
  s.ball([0, 0.78, -0.45], 0.075, WHITE, PART.tail, { sides: g.tail[0], rows: g.tail[1] })
}

function horns(s: Sculpt, kind: Horns, g: Grain): void {
  const { y, z } = POLL
  const part = PART.horns + HORNS.indexOf(kind)
  const sides = (n: number): number => Math.max(3, Math.round(n * g.horn))
  const steps = (n: number): number => Math.max(2, Math.round(n * g.horn))
  for (const side of [-1, 1]) {
    if (kind === 'stubs') s.tube([V(side * 0.045, y + 0.07, z), V(side * 0.07, y + 0.19, z - 0.02)], (t) => 0.026 * (1 - t) + 0.006, { color: PAINT.bone, part, sides: sides(6), steps: steps(3), point: true })
    if (kind === 'ram') s.tube([V(side * 0.05, y + 0.08, z - 0.02), V(side * 0.12, y + 0.16, z - 0.09), V(side * 0.17, y + 0.06, z - 0.15), V(side * 0.18, y - 0.04, z - 0.05), V(side * 0.19, y, z + 0.04)], (t) => 0.036 * (1 - t) + 0.008, { color: PAINT.ochre, bands: [PAINT.ochre, PAINT.bone], part, sides: sides(7), steps: steps(11), point: true })
    if (kind === 'lyre') s.tube([V(side * 0.04, y + 0.08, z), V(side * 0.14, y + 0.24, z - 0.05), V(side * 0.11, y + 0.42, z - 0.02), V(side * 0.18, y + 0.54, z + 0.02)], (t) => 0.026 * (1 - t) + 0.006, { color: PAINT.night, part, sides: sides(6), steps: steps(8), point: true })
    if (kind !== 'twigs') continue
    s.tube([V(side * 0.045, y + 0.08, z), V(side * 0.1, y + 0.23, z - 0.03), V(side * 0.21, y + 0.36, z - 0.02)], (t) => 0.02 * (1 - t) + 0.006, { color: PAINT.bark, part, sides: sides(5), steps: steps(5), point: true })
    s.tube([V(side * 0.1, y + 0.23, z - 0.03), V(side * 0.08, y + 0.38, z + 0.04)], (t) => 0.015 * (1 - t) + 0.005, { color: PAINT.bark, part, sides: sides(5), steps: steps(3), point: true })
  }
  if (kind === 'spiral') s.tube([V(0, y + 0.08, z + 0.02), V(0, y + 0.26, z + 0.06), V(0, y + 0.46, z + 0.12)], (t) => 0.034 * (1 - t) + 0.005, { color: PAINT.gold, bands: [PAINT.gold, PAINT.bone], part, sides: sides(7), steps: steps(9), point: true })
  if (kind === 'tuft') s.ball([0, y + 0.16, z], 0.06, WHITE, part, { squash: [0.8, 1.2, 0.8], sides: g.near ? 8 : 6, rows: g.near ? 6 : 4 })
}

/** Three flowers that open on its back when a place has woken. */
function flowers(s: Sculpt, g: Grain): void {
  FLOWER_AT.forEach(([x, y, z], i) => {
    const color = [PAINT.coral, PAINT.gold, PAINT.azure][i] as string
    s.star([x, y, z], 0.085, { petals: 6, waist: 0.55, rise: 0.02, hollow: 0.01, round: g.near, top: color, under: PAINT.leaf, part: PART.flowers + i * 2, turn: [z * 0.6, 0, -x * 2.2] })
    s.ball([x, y + 0.02, z], 0.024, PAINT.lemon, PART.flowers + i * 2 + 1, { sides: g.near ? 6 : 4, rows: g.near ? 4 : 3 })
  })
}

/** Eyelids that lie turned inwards until it sleeps, and a mouth under the nose that is put away until it opens. */
function face(s: Sculpt, g: Grain): void {
  for (const side of [-1, 1]) {
    const at = V(side * EYE.x, EYE.y, EYE.z)
    // Half a ball, its pole outwards as when the eye is shut.
    const lid = new THREE.SphereGeometry(0.038, g.near ? 10 : 6, g.near ? 4 : 2, 0, Math.PI * 2, 0, Math.PI * 0.5)
    s.add(lid, SKIN, PART.lid, new THREE.Matrix4().makeRotationZ(-side * Math.PI * 0.5).setPosition(at))
    const lash = Array.from({ length: 5 }, (_, i) => {
      const a = (i / 4 - 0.5) * 2.2
      return V(at.x + side * 0.0385 * Math.cos(a * 0.75) * 0.86, at.y - 0.0385 * 0.52 * Math.cos(a), at.z + 0.0385 * Math.sin(a))
    })
    s.tube(lash, (t) => 0.0045 + 0.003 * Math.sin(t * Math.PI), { color: PAINT.night, part: PART.lid, sides: g.near ? 5 : 3, steps: g.near ? 7 : 3 })
  }
  const round = g.near ? { sides: 10, rows: 6 } : { sides: 6, rows: 4 }
  s.ball([0, POLL.y - 0.05, POLL.z + 0.09], 0.06, SKIN, PART.jaw, { squash: [0.95, 0.62, 1.32], ...round })
  s.ball([0, POLL.y - 0.028, POLL.z + 0.095], 0.05, PAINT.crimson, PART.jaw, { squash: [0.9, 0.5, 1.3], ...round })
  s.ball([0, POLL.y - 0.012, POLL.z + 0.115], 0.034, PAINT.coral, PART.jaw, { squash: [0.85, 0.5, 1.3], ...round })
  s.ball([0, POLL.y - 0.045, POLL.z + 0.085], 0.054, PAINT.crimson, PART.palate, { squash: [0.98, 0.86, 1.34], ...round })
}

/** How far the fleece reaches from the middle of the body at a place along it: 0 is straight up, positive to its left. */
function fleeceOut(z: number, angle: number): number {
  const [dx, dy] = [Math.sin(angle), Math.cos(angle)]
  let most = 0
  for (const [cx, cy, cz, r] of CURLS) {
    const [rx, ry, rz] = [r * SQUASH[0], r * SQUASH[1], r * SQUASH[2]]
    const depth = 1 - ((z - cz) / rz) ** 2
    if (depth <= 0) continue
    const [ox, oy] = [-cx, HEART - cy]
    const a = (dx / rx) ** 2 + (dy / ry) ** 2
    const b = (ox * dx) / rx ** 2 + (oy * dy) / ry ** 2
    const c = (ox / rx) ** 2 + (oy / ry) ** 2 - depth
    const root = b * b - a * c
    if (root > 0) most = Math.max(most, (-b + Math.sqrt(root)) / a)
  }
  return most
}

/** A sheet of cloth from rows of points, `paint` telling the colour of every cell; its outside is where the rows run forwards and the columns to the left. */
function cloth(s: Sculpt, rows: ReadonlyArray<readonly THREE.Vector3[]>, paint: (row: number, column: number) => readonly [string, number]): void {
  const wide = (rows[0] as readonly THREE.Vector3[]).length
  const at = (r: number, c: number): THREE.Vector3 => (rows[Math.min(rows.length - 1, Math.max(0, r))] as readonly THREE.Vector3[])[Math.min(wide - 1, Math.max(0, c))] as THREE.Vector3
  const facing = (r: number, c: number): THREE.Vector3 => at(r + 1, c).clone().sub(at(r - 1, c)).cross(at(r, c + 1).clone().sub(at(r, c - 1))).normalize()
  for (let r = 0; r + 1 < rows.length; r++) {
    for (let c = 0; c + 1 < wide; c++) {
      const corners = [[r, c], [r + 1, c], [r, c + 1], [r + 1, c + 1]] as const
      const cell = new THREE.BufferGeometry()
      cell.setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap(([i, j]) => at(i, j).toArray()), 3))
      cell.setAttribute('normal', new THREE.Float32BufferAttribute(corners.flatMap(([i, j]) => facing(i, j).toArray()), 3))
      cell.setIndex([0, 1, 2, 2, 1, 3])
      s.add(cell, ...paint(r, c))
    }
  }
}

/** A blanket over the back that hangs down on both sides, and the girth that holds it. */
function blanket(s: Sculpt, g: Grain): void {
  const turns = g.near ? [0, 0.4, 0.8, 1.2, 1.6] : [0, 0.8, 1.6]
  const across = [...turns.slice(1).map((a) => -a).reverse(), ...turns]
  const rows = [-0.34, -0.29, -0.1, 0.1, 0.15].map((z) => {
    const top = across.map((a) => {
      const r = fleeceOut(z, a) + 0.02
      return V(Math.sin(a) * r, HEART + Math.cos(a) * r, z)
    })
    const side = Math.max(...top.map((p) => p.x)) + 0.012
    const hang = (sign: number, y: number): THREE.Vector3 => V(sign * (side + (0.72 - y) * 0.12), y, z)
    return [hang(-1, 0.585), hang(-1, 0.64), ...top, hang(1, 0.64), hang(1, 0.585)]
  })
  const last = (rows[0] as THREE.Vector3[]).length - 2
  cloth(s, rows, (r, c) => (r === 0 || r === 3 || c === 0 || c === last ? [TRIM, PART.gear + 1] : [CLOTH, PART.gear]))
  const under = g.near ? 9 : 5
  const strap = [0.0, -0.05].map((z) =>
    Array.from({ length: under }, (_, i) => {
      const a = 1.75 + (i / (under - 1)) * (Math.PI * 2 - 3.5)
      const r = Math.max(fleeceOut(-0.025, a), 0.2) + 0.012
      return V(Math.sin(a) * r, HEART + Math.cos(a) * r, z)
    }),
  )
  cloth(s, strap.reverse(), () => [PAINT.bark, PART.gear + 2])
}

/** A stool turned upside down: its seat lies on the blanket, its four legs keep the load where it is. A peg for a lamp in front. */
function saddle(s: Sculpt, g: Grain): void {
  const { top, middle, wide, deep } = SEAT
  s.add(new THREE.BoxGeometry(wide, 0.05, deep).translate(0, top - 0.025, middle), PAINT.wood, PART.gear + 3)
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const [fx, fz] = [x * (wide / 2 - 0.035), middle + z * (deep / 2 - 0.035)]
      s.tube([V(fx, top - 0.01, fz), V(fx + x * 0.012, top + 0.095, fz + z * 0.012)], (t) => 0.03 - 0.008 * t, { color: TRIM, part: PART.gear + 4, sides: g.near ? 7 : 4, steps: 1, cap: true })
    }
  }
  const [px, pz] = [LAMP.at[0], LAMP.at[2]]
  s.tube([V(px, top - 0.03, middle + deep / 2 - 0.02), V(px, top + 0.03, pz - 0.03), V(px, top + 0.02, pz), V(px, top - 0.02, pz)], () => 0.011, { color: PAINT.iron, part: PART.gear + 5, sides: g.near ? 5 : 3, steps: g.near ? 6 : 3 })
}

/** Height and depth of a shelf of the rack. */
const shelf = (row: number): { y: number; z: number } => ({ y: RACK.low + row * RACK.rise, z: RACK.back + row * RACK.lean })

/** Shelves in a frame that leans on the rump, a loop on either side for a bundle, and a hook. */
function rack(s: Sculpt, g: Grain): void {
  const { rows, wide, deep } = RACK
  const pole = (points: readonly THREE.Vector3[], r: number, color: string, part: number): void => {
    s.tube(points, () => r, { color, part, sides: g.near ? 7 : 4, steps: 1, cap: true })
  }
  const [low, high] = [shelf(-0.12), shelf(rows + 0.12)]
  for (const x of [-1, 1]) {
    const px = x * (wide / 2 + 0.012)
    pole([V(px, low.y, low.z), V(px, high.y, high.z)], 0.022, PAINT.bark, PART.gear + 3)
    pole([V(px, low.y, low.z - deep), V(px, high.y, high.z - deep)], 0.018, PAINT.bark, PART.gear + 3)
    // Straps from its shoulders to the blanket.
    pole([V(px * 0.9, high.y - 0.28, high.z - 0.02), V(x * 0.2, 1.04, 0.06)], 0.014, TRIM, PART.gear + 2)
    const ring = new THREE.TorusGeometry(0.058, 0.012, g.near ? 6 : 3, g.near ? 14 : 7).rotateX(Math.PI / 2)
    const [lx, ly, lz] = [x * LOOP.at[0], LOOP.at[1], LOOP.at[2]]
    s.add(ring, TRIM, PART.gear + 5, new THREE.Matrix4().makeTranslation(lx, ly, lz))
    s.add(new THREE.BoxGeometry(0.05, 0.022, 0.03).translate(x * (wide / 2 + 0.028), ly, lz), PAINT.bark, PART.gear + 3)
  }
  for (let row = 0; row <= rows; row++) {
    const { y, z } = shelf(row)
    s.add(new THREE.BoxGeometry(wide, 0.02, deep).translate(0, y, z - deep / 2), PAINT.wood, PART.gear + 4)
    if (row < rows) s.add(new THREE.BoxGeometry(wide + 0.004, 0.045, 0.014).translate(0, y + 0.02, z - deep), CLOTH, PART.gear + 5)
  }
  const [hx, hy, hz] = HOOK.at
  s.tube([V(wide / 2, hy + 0.05, hz), V(hx, hy + 0.045, hz), V(hx, hy, hz), V(hx, hy - 0.012, hz - 0.03), V(hx, hy + 0.012, hz - 0.045)], () => 0.01, { color: PAINT.iron, part: PART.gear + 5, sides: g.near ? 5 : 3, steps: g.near ? 9 : 5 })
}

const TIPS: Record<Horns, readonly [number, number, number]> = {
  stubs: [0.068, 0.17, -0.018],
  ram: [0.12, 0.17, -0.09],
  lyre: [0.17, 0.51, 0.015],
  spiral: [0, 0.43, 0.112],
  twigs: [0.2, 0.345, -0.021],
  tuft: [0, 0.22, 0],
}

/** Names of the places on an animal at which something can sit, hang or be held. */
export type Anchor = 'back' | 'lamp' | 'hollow' | 'loop' | 'hook' | 'trail' | 'crown' | 'horn' | 'brow' | 'mouth' | 'nose' | 'grip' | 'neck' | 'flank' | 'tail'

/** Where a place is on the resting animal. `nth` tells hollows and loops apart, and the left (0) from the right (1) of what there are two of. */
export function spotOf(anchor: Anchor, horns: Horns, gear: Gear, nth: number): Spot {
  const side = nth % 2 === 0 ? 1 : -1
  switch (anchor) {
    case 'back':
      return { at: gear === 'saddle' ? [0, SEAT.top, SEAT.middle] : [0, gear === 'rack' ? 1.075 : 1.05, gear === 'rack' ? 0 : -0.1], part: PART.gear }
    case 'lamp':
      return LAMP
    case 'loop':
      return { ...LOOP, at: [side * LOOP.at[0], LOOP.at[1], LOOP.at[2]] }
    case 'hook':
      return HOOK
    case 'trail':
      return { at: [0, shelf(0).y - 0.01, RACK.back - RACK.deep], part: PART.gear, ahead: [0, 0, 1] }
    case 'hollow': {
      const { y, z } = shelf(Math.floor(nth / RACK.columns))
      const x = RACK.wide * (0.5 - ((nth % RACK.columns) + 0.5) / RACK.columns)
      return { at: [x, y + 0.01, z - RACK.deep / 2], part: PART.gear, ahead: [0, 0, -1] }
    }
    case 'crown':
      return { at: [0, POLL.y + 0.15, POLL.z + 0.01], part: PART.head }
    case 'horn': {
      const [x, y, z] = TIPS[horns]
      return { at: [side * x, POLL.y + y, POLL.z + z], part: PART.horns }
    }
    case 'brow':
      return { at: [0, POLL.y + 0.015, POLL.z + 0.1], part: PART.head }
    case 'mouth':
      return { at: [0, POLL.y - 0.075, POLL.z + 0.15], part: PART.palate }
    case 'nose':
      return { at: [0, POLL.y, SNOUT + NOSE + 0.012], part: PART.nose }
    case 'grip':
      return { at: [0, POLL.y - CURL.round, SNOUT + CURL.from], part: PART.nose }
    case 'neck':
      return { at: [0, 0.94, 0.325], part: PART.neck, up: [0, 0.92, 0.4], ahead: [0, -0.4, 0.92] }
    case 'flank':
      return { at: [side * 0.32, 0.7, -0.02], part: PART.gear, ahead: [side, 0, 0] }
    case 'tail':
      return { at: [0, 0.78, -0.51], part: PART.tail, ahead: [0, 0, -1] }
  }
}

/** Whether a triangle of a curl lies inside another curl, where nobody will ever see it. */
function buried({ curl: [sides, rows] }: Grain): (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, part: number) => boolean {
  const tight = (Math.cos(Math.PI / sides) * Math.cos(Math.PI / (2 * rows)) * 0.99) ** 2
  return (a, b, c, part) =>
    part < CURLS.length &&
    CURLS.some(([x, y, z, r], i) => i !== part && [a, b, c].every((p) => ((p.x - x) / (r * SQUASH[0])) ** 2 + ((p.y - y) / (r * SQUASH[1])) ** 2 + ((p.z - z) / (r * SQUASH[2])) ** 2 < tight))
}

function cut(kind: Horns, gear: Gear, grain: Grain): Pattern {
  const s = new Sculpt()
  body(s, grain)
  horns(s, kind, grain)
  if (gear === 'none') flowers(s, grain)
  face(s, grain)
  if (gear !== 'none') blanket(s, grain)
  if (gear === 'saddle') saddle(s, grain)
  if (gear === 'rack') rack(s, grain)
  return patternOf(s.build(), buried(grain))
}

const known = new Map<string, Cuts>()

/** The patterns from which animals with these horns and this gear are bent; all of them share one set. */
export function flockCuts(kind: Horns, gear: Gear): Cuts {
  const key = `${kind} ${gear}`
  const cuts = known.get(key) ?? [cut(kind, gear, FINE), cut(kind, gear, PLAIN)]
  known.set(key, cuts)
  return cuts
}
