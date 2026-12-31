import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import { ink } from '@/engine/render/InkMaterial'
import { paint } from '@/engine/render/palette'
import { Sculpt } from '@/engine/nature/Sculpt'
import { Troupe } from '@/engine/nature/Troupe'
import { clamp, lerp } from '@/world/noise'
import { pitch, roll, tip, yaw } from './turns'

/**
 * The thirsty animals that travel with the player: a pebble of fleece on stilts, ears like
 * leaves and a long soft nose. The nose hangs when there is nothing to smell and points
 * like a finger when there is water, so the animal itself is the compass.
 */

/** What an animal looks like at one moment. Everything is eased by whoever owns it. */
export interface BeastPose {
  /** Walking cycle, 0..1. */
  gait: number
  /** How far the legs swing, 0 standing, 1 a full stride. */
  stride: number
  /** 0 walks, 1 leaps like a gazelle. */
  bound: number
  /** Lies down, 0..1. */
  rest: number
  /** Head down to the ground, 0..1. */
  graze: number
  /** Head turned to the side, radians, positive to its left. */
  turn: number
  /** Ears and nose: 0 hang, 1 stand and point. */
  scent: number
  /** Presses its body down before a leap, stretches after it. */
  squash: number
  /** Flowers on its back, 0..1. */
  bloom: number
  /** Own clock for breath and tail. */
  time: number
}

export function calmPose(): BeastPose {
  return { gait: 0, stride: 0, bound: 0, rest: 0, graze: 0, turn: 0, scent: 0, squash: 0, bloom: 0, time: 0 }
}

/** Number of animals in a herd; each has its own horns and fleece. */
export const HERD_SIZE = 6

const FLEECE = [PAINT.cream, PAINT.rose, PAINT.sky, PAINT.lemon, PAINT.lavender, PAINT.leaf]
const SIZES = [1.08, 0.94, 1, 0.88, 1.14, 0.82]

const HIP = 0.6
const KNEE = 0.31
/** Where neck and body meet, and where the head sits on the neck. */
const NECK = new THREE.Vector3(0, 0.78, 0.25)
const POLL = new THREE.Vector3(0, 1.08, 0.38)

/** Ink identities; every flower takes two of them, for its face and its underside. */
const PART = { fleece: 0, neck: 6, head: 7, eyes: 8, nose: 9, ear: 10, leg: 12, tail: 16, horns: 17, flowers: 24 } as const

/** Where the three flowers sit on its back. */
const FLOWER_AT: ReadonlyArray<readonly [number, number, number]> = [[0.05, 1.065, -0.12], [-0.13, 0.95, 0.05], [0.12, 0.93, -0.22]]

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)

function template(): THREE.BufferGeometry {
  const s = new Sculpt()
  const white = '#ffffff'
  const skin = PAINT.plum
  // The fleece: a few big curls that overlap like clouds.
  const curls: ReadonlyArray<readonly [number, number, number, number]> = [
    [0, 0.76, 0.02, 0.27], [0, 0.73, -0.22, 0.225], [0, 0.75, 0.2, 0.2], [0.13, 0.7, -0.05, 0.2], [-0.13, 0.7, 0.08, 0.2], [0, 0.9, -0.1, 0.17],
  ]
  curls.forEach(([x, y, z, r], i) => s.ball([x, y, z], r, white, PART.fleece + i, { squash: [1, 0.92, 1.08], sides: 13, rows: 9 }))
  s.tube([V(0, 0.76, 0.2), V(0, 0.92, 0.33), POLL.clone()], (t) => 0.105 - 0.035 * t, { color: skin, part: PART.neck, sides: 9, steps: 6 })
  s.ball([POLL.x, POLL.y + 0.015, POLL.z + 0.05], 0.105, skin, PART.head, { squash: [0.92, 0.92, 1.28], sides: 12, rows: 8 })
  s.ball([POLL.x, POLL.y + 0.1, POLL.z + 0.01], 0.075, white, PART.fleece + 5, { squash: [1.1, 0.75, 1.1], sides: 9, rows: 6 })
  s.tube([V(0, POLL.y, POLL.z + 0.13), V(0, POLL.y, POLL.z + 0.27), V(0, POLL.y, POLL.z + 0.42)], (t) => 0.062 - 0.026 * t, { color: skin, bands: [skin, skin, PAINT.mauve], part: PART.nose, sides: 8, steps: 8, cap: true })
  for (const side of [-1, 1]) {
    s.ball([side * 0.082, POLL.y + 0.035, POLL.z + 0.09], 0.034, PAINT.bone, PART.eyes, { sides: 9, rows: 6 })
    s.ball([side * 0.103, POLL.y + 0.038, POLL.z + 0.1], 0.019, PAINT.night, PART.eyes, { sides: 7, rows: 5 })
    s.leaf({ at: [side * 0.06, POLL.y + 0.05, POLL.z - 0.02], yaw: side * 1.35, length: 0.36, width: 0.072, rise: 0.9, bend: 0.7, steps: 5, fold: 0.35, color: skin, under: PAINT.rose, part: PART.ear + (side > 0 ? 0 : 1) })
    for (const end of [1, -1]) {
      const id = PART.leg + (side > 0 ? 0 : 1) + (end > 0 ? 0 : 2)
      const x = side * 0.125
      const z = end > 0 ? 0.19 : -0.23
      s.tube([V(x, HIP + 0.05, z), V(x, 0.45, z + end * 0.012), V(x, KNEE, z), V(x, 0.16, z - 0.012), V(x, 0.05, z)], (t) => 0.044 - 0.02 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5) + (t > 0.93 ? 0.012 : 0), { color: skin, part: id, sides: 7, steps: 9 })
      s.tube([V(x, 0.055, z), V(x, 0, z + 0.01)], (t) => 0.034 + 0.008 * t, { color: PAINT.bone, part: id, sides: 7, steps: 1, cap: true })
    }
  }
  s.ball([0, 0.78, -0.45], 0.075, white, PART.tail, { sides: 8, rows: 6 })
  horns(s)
  // Three flowers that open on its back when a place has woken.
  FLOWER_AT.forEach(([x, y, z], i) => {
    const color = [PAINT.coral, PAINT.gold, PAINT.azure][i] as string
    s.star([x, y, z], 0.085, { petals: 6, waist: 0.55, rise: 0.02, hollow: 0.01, round: true, top: color, under: PAINT.leaf, part: PART.flowers + i * 2, turn: [z * 0.6, 0, -x * 2.2] })
    s.ball([x, y + 0.02, z], 0.024, PAINT.lemon, PART.flowers + i * 2 + 1, { sides: 6, rows: 4 })
  })
  return s.build()
}

/** Every animal wears another pair: stubs, ram, lyre, one spiral, twigs, none but a tuft. */
function horns(s: Sculpt): void {
  const { y, z } = POLL
  const bone = PAINT.bone
  for (const side of [-1, 1]) {
    s.tube([V(side * 0.045, y + 0.07, z), V(side * 0.07, y + 0.19, z - 0.02)], (t) => 0.026 * (1 - t) + 0.006, { color: bone, part: PART.horns, sides: 6, steps: 3, point: true })
    s.tube([V(side * 0.05, y + 0.08, z - 0.02), V(side * 0.12, y + 0.16, z - 0.09), V(side * 0.17, y + 0.06, z - 0.15), V(side * 0.18, y - 0.04, z - 0.05), V(side * 0.19, y, z + 0.04)], (t) => 0.036 * (1 - t) + 0.008, { color: PAINT.ochre, bands: [PAINT.ochre, bone], part: PART.horns + 1, sides: 7, steps: 11, point: true })
    s.tube([V(side * 0.04, y + 0.08, z), V(side * 0.14, y + 0.24, z - 0.05), V(side * 0.11, y + 0.42, z - 0.02), V(side * 0.18, y + 0.54, z + 0.02)], (t) => 0.026 * (1 - t) + 0.006, { color: PAINT.night, part: PART.horns + 2, sides: 6, steps: 8, point: true })
    s.tube([V(side * 0.045, y + 0.08, z), V(side * 0.1, y + 0.23, z - 0.03), V(side * 0.21, y + 0.36, z - 0.02)], (t) => 0.02 * (1 - t) + 0.006, { color: PAINT.bark, part: PART.horns + 4, sides: 5, steps: 5, point: true })
    s.tube([V(side * 0.1, y + 0.23, z - 0.03), V(side * 0.08, y + 0.38, z + 0.04)], (t) => 0.015 * (1 - t) + 0.005, { color: PAINT.bark, part: PART.horns + 4, sides: 5, steps: 3, point: true })
  }
  s.tube([V(0, y + 0.08, z + 0.02), V(0, y + 0.26, z + 0.06), V(0, y + 0.46, z + 0.12)], (t) => 0.034 * (1 - t) + 0.005, { color: PAINT.gold, bands: [PAINT.gold, bone], part: PART.horns + 3, sides: 7, steps: 9, point: true })
  s.ball([0, y + 0.16, z], 0.06, '#ffffff', PART.horns + 5, { squash: [0.8, 1.2, 0.8], sides: 8, rows: 6 })
}

/** Draws the whole herd as one thing. */
export class BeastBodies {
  readonly object: THREE.Object3D
  private readonly troupe: Troupe
  private pose = calmPose()
  private who = 0
  private readonly matrix = new THREE.Matrix4()
  private readonly basis = new THREE.Matrix4()
  private readonly up = new THREE.Vector3()
  private readonly side = new THREE.Vector3()
  private readonly front = new THREE.Vector3()

  constructor() {
    this.troupe = new Troupe(template(), HERD_SIZE, ink({ vertexColors: true, hatch: 0.55, line: 1 }), FLEECE.map(paint))
    this.troupe.mesh.castShadow = true
    this.troupe.mesh.receiveShadow = true
    this.troupe.mesh.name = 'herd'
    this.object = this.troupe.mesh
  }

  sizeOf(i: number): number {
    return SIZES[i % SIZES.length] as number
  }

  /** Stands animal `i` at a place, `heading` 0 towards +z, on ground that falls along `slope`. */
  draw(i: number, at: THREE.Vector3, heading: number, slope: THREE.Vector3, pose: BeastPose): void {
    this.pose = pose
    this.who = i
    const { up, side, front } = this
    // Legs are long enough to take up most of a slope; the body only leans a little.
    up.copy(slope).lerp(UP, 0.65).normalize()
    front.set(Math.sin(heading), 0, Math.cos(heading))
    side.crossVectors(up, front).normalize()
    front.crossVectors(side, up)
    const size = this.sizeOf(i)
    this.basis.makeBasis(side, up, front)
    this.matrix.makeScale(size, size, size).premultiply(this.basis).setPosition(at.x, at.y, at.z)
    this.troupe.pose(i, this.matrix, this.bend)
  }

  hide(i: number): void {
    this.troupe.hide(i)
  }

  commit(): void {
    this.troupe.commit()
  }

  dispose(): void {
    this.object.removeFromParent()
    this.troupe.dispose()
  }

  private readonly bend = (p: THREE.Vector3, n: THREE.Vector3, part: number): void => {
    const b = this.pose
    if (part >= PART.leg && part < PART.leg + 4) {
      this.leg(p, n, part - PART.leg)
      return
    }
    if (part >= PART.horns && part < PART.flowers && part - PART.horns !== this.who) {
      p.copy(POLL)
      return
    }
    if (part >= PART.flowers) {
      const which = (part - PART.flowers) >> 1
      const k = clamp(b.bloom * 3 - which, 0, 1)
      const [x, y, z] = FLOWER_AT[which] as readonly [number, number, number]
      p.set(x + (p.x - x) * k, y + (p.y - y) * k - (1 - k) * 0.06, z + (p.z - z) * k)
    } else if (part === PART.nose) {
      // Hangs in a curl, or stands out and trembles.
      const along = Math.max(0, p.z - POLL.z - 0.13)
      const curl = lerp(lerp(3.4, -0.7, b.scent), 0.5, b.graze) + Math.sin(b.time * (3 + b.scent * 14)) * (0.12 + 0.1 * b.scent)
      const a = along * curl
      const across = p.y - POLL.y
      p.z = POLL.z + 0.13 + along * Math.cos(a * 0.6) + across * Math.sin(a) * 0.9
      p.y = POLL.y - along * Math.sin(a * 0.75) + across * Math.cos(a)
      tip(n, a)
    } else if (part === PART.ear || part === PART.ear + 1) {
      const s = part === PART.ear ? 1 : -1
      const flick = Math.max(0, Math.sin(b.time * 2.1 + s * 1.4) - 0.93) * 3
      roll(p, n, s * 0.06, POLL.y + 0.05, s * (lerp(-0.95, 0.62, b.scent) + flick))
    } else if (part === PART.tail) {
      p.x += Math.sin(b.time * (4 + b.scent * 12)) * (0.012 + 0.03 * b.scent)
    } else if (part < PART.neck && p.y < 1.05) {
      const breath = 1 + Math.sin(b.time * 1.9) * 0.012
      p.x *= breath
      p.y = 0.76 + (p.y - 0.76) * breath
    }
    // The tuft between the ears belongs to the head although it shares the ink of the fleece.
    const onHead = (part >= PART.head && part < PART.leg) || (part >= PART.horns && part < PART.flowers) || (part === PART.fleece + 5 && p.z > 0.25)
    if (onHead || part === PART.neck) {
      const k = part === PART.neck ? clamp((p.y - NECK.y + 0.03) / (POLL.y - NECK.y), 0, 1) : 1
      if (onHead) {
        // The head stays level while the neck goes down, then follows it.
        pitch(p, n, POLL.y, POLL.z, Math.sin(b.time * 0.7) * 0.05 - b.graze * 0.3 - b.scent * 0.22)
        yaw(p, n, POLL.x, POLL.z, b.turn * 0.55)
      }
      pitch(p, n, NECK.y, NECK.z, k * (b.graze * 1.72 + 0.05 * Math.sin(b.gait * Math.PI * 4) * b.stride))
      yaw(p, n, NECK.x, NECK.z, k * b.turn * 0.45)
    }
    this.trunk(p, n)
  }

  /** What body, neck and head do together: bob, rock, press down, lie down. */
  private trunk(p: THREE.Vector3, n: THREE.Vector3): void {
    const b = this.pose
    const beat = b.gait * Math.PI * 2
    pitch(p, n, 0.76, 0, Math.sin(beat + 0.7) * 0.2 * b.bound * b.stride + b.graze * 0.14)
    p.y += Math.abs(Math.sin(beat)) * 0.03 * b.stride * (1 - b.bound) - b.squash * 0.1 - b.rest * 0.42
    p.x += Math.sin(beat) * 0.014 * b.stride * (1 - b.bound)
  }

  private leg(p: THREE.Vector3, n: THREE.Vector3, leg: number): void {
    const b = this.pose
    const front = leg < 2
    const z = front ? 0.19 : -0.23
    // Walks in four beats; leaps with both front and then both hind legs.
    const beat = (b.gait + lerp([0, 0.5, 0.75, 0.25][leg] as number, front ? 0.08 * (leg % 2) : 0.5 + 0.08 * (leg % 2), b.bound)) * Math.PI * 2
    const reach = lerp(0.42, 0.98, b.bound) * b.stride
    const swing = Math.sin(beat) * reach
    const lift = Math.max(0, Math.cos(beat)) * b.stride
    const fold = lift * lerp(0.9, 1.35, b.bound) * (front ? 1 : -1)
    const down = KNEE - p.y
    if (down > 0) {
      // Below the knee.
      pitch(p, n, KNEE, z, b.rest * (front ? 2.5 : -2.4) + fold)
    }
    pitch(p, n, HIP, z, swing + b.rest * (front ? -1.35 : 1.3) - fold * 0.45)
    const beatBody = b.gait * Math.PI * 2
    p.y += Math.abs(Math.sin(beatBody)) * 0.03 * b.stride * (1 - b.bound) - b.squash * 0.1 * clamp(p.y / HIP, 0, 1) - b.rest * 0.42
    if (b.rest > 0.02) p.y = Math.max(p.y, 0.03 * b.rest)
  }
}

const UP = new THREE.Vector3(0, 1, 0)

/** Share of a bound spent in the air: it leaves the ground at 0 and lands here. */
export const LANDS_AT = 0.6
