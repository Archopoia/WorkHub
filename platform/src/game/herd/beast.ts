import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { CLOTH, CURL, EYE, FLOWER_AT, FORE, HEART, HIND, HIP, HORNS, JAW, KNEE, NECK, NOSE, PART, POLL, SNOUT, TRIM, flockCuts, spotOf, type Anchor, type Gear, type Horns } from '@/engine/nature/flockShape'
import { SoftBodies } from '@/engine/nature/SoftBodies'
import { pitch, roll, shrink, tip, yaw } from '@/engine/nature/turns'
import { ink } from '@/engine/render/InkMaterial'
import { paint } from '@/engine/render/palette'
import { FLOCK } from '@/science/evidence'
import { clamp, lerp } from '@/world/noise'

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
  /** Head thrown back, 0..1; with `scent` 1 the nose then points straight up. */
  lift: number
  /** Eyes shut and head let down, 0..1: laid on the ground when it lies, hanging when it stands. */
  sleep: number
  /** Yawns, 0..1: mouth wide open, eyes shut, nose rolled up. */
  yawn: number
  /** Mouth open, 0..1; about .2 closes on a rope or a loaf. */
  mouth: number
  /** Chews, 0..1. */
  chew: number
  /** Nose wound round what it holds, 0..1. */
  grip: number
  /** Nose pulled long, 0..1. */
  pull: number
  /** Ears laid back along the neck, 0..1. */
  flat: number
  /** Its left ear flicks, 0..1. */
  twitch: number
  /** Sits on its haunches, forelegs upright and hind legs stretched out in front, 0..1. */
  sit: number
  /** Stems all four feet into the ground and leans back against a rope, 0..1. */
  brace: number
  /** Shakes itself dry, 0..1. */
  shake: number
}

export function calmPose(): BeastPose {
  return { gait: 0, stride: 0, bound: 0, rest: 0, graze: 0, turn: 0, scent: 0, squash: 0, bloom: 0, time: 0, lift: 0, sleep: 0, yawn: 0, mouth: 0, chew: 0, grip: 0, pull: 0, flat: 0, twitch: 0, sit: 0, brace: 0, shake: 0 }
}

/** One animal of the kind: how large it is and what it wears. */
export interface FlockLook {
  /** 1 is .6 m high at the hip, 1.06 m at the back and 1.23 m at the crown. */
  size: number
  fleece: string
  horns: Horns
  /** Nothing when omitted. */
  gear?: Gear
  /** Its blanket, and the border of it with straps and pegs. */
  cloth?: string
  trim?: string
}

const FLEECE = [PAINT.cream, PAINT.rose, PAINT.sky, PAINT.lemon, PAINT.lavender, PAINT.leaf] as const
const SIZES = [1.08, 0.94, 1, 0.88, 1.14, 0.82] as const

/** The six that travel with the player, every one with another pair of horns. */
const OWN: readonly FlockLook[] = Array.from({ length: FLOCK }, (_, i) => ({ size: SIZES[i % SIZES.length] as number, fleece: FLEECE[i % FLEECE.length] as string, horns: HORNS[i % HORNS.length] as Horns }))

/** Any number of strangers of the same kind. The same seed brings the same ones, and no two that follow each other look alike. */
export function strangers(count: number, seed: number, { gear = 'none', sizes = [0.88, 1.12] }: { gear?: Gear; sizes?: readonly [number, number] } = {}): FlockLook[] {
  const rng = createRng(`strangers ${seed}`)
  const cloths = [PAINT.crimson, PAINT.azure, PAINT.jade, PAINT.mauve, PAINT.gold, PAINT.navy]
  const other = <T>(list: readonly T[], last: T | undefined): T => rng.pick(list.filter((x) => x !== last))
  const looks: FlockLook[] = []
  for (let i = 0; i < count; i++) {
    const last = looks[i - 1]
    const cloth = other(cloths, last?.cloth)
    looks.push({ size: rng.range(...sizes), fleece: other([...FLEECE, PAINT.bone, PAINT.sand], last?.fleece), horns: other(HORNS, last?.horns), gear, cloth, trim: cloth === PAINT.gold ? PAINT.crimson : PAINT.gold })
  }
  return looks
}

/** Steps in which animals sink into the dark, and what is left of their colours in the last one. */
const DUSK = 8
const GLOOM = paint('#4d5272')
const DAYLIGHT = new THREE.Color(1, 1, 1)
const SHADES = Array.from({ length: DUSK + 1 }, (_, k) => DAYLIGHT.clone().lerp(GLOOM, k / DUSK))

/** How an animal sits: how far its body tips back, how far it sinks, and how far the forelegs reach out. */
const SIT = { tilt: 0.95, drop: 0.073, fore: 0.5, hind: 1.31, splay: 0.42 } as const
/** How it braces itself: the slant of the legs before and behind, and where that takes the body. */
const BRACE = { fore: 0.65, hind: 0.35, tilt: 0.2, drop: 0.079, back: 0.285 } as const

const UP = new THREE.Vector3(0, 1, 0)
const LEG = new THREE.Vector3()
const NOWHERE = new THREE.Vector3()
/** The third of a step at which each foot of a walk leaves the ground: fore left, fore right, hind left, hind right. */
const BEAT = [0, 0.5, 0.75, 0.25] as const

/** Moves the corners of an animal of the flock. */
export function flexBeast(p: THREE.Vector3, n: THREE.Vector3, part: number, b: Readonly<BeastPose>): void {
  if (part >= PART.leg && part < PART.leg + 4) {
    leg(p, n, part - PART.leg, b)
    return
  }
  const lay = b.sleep * b.rest
  if (part >= PART.gear || (part < PART.neck && p.y < 1.05)) {
    const breath = 1 + Math.sin(b.time * 1.9) * lerp(0.012, 0.026, b.sleep)
    if (part < PART.neck) p.x *= breath
    p.y = HEART + (p.y - HEART) * breath
  } else if (part >= PART.flowers && part < PART.jaw) {
    const which = (part - PART.flowers) >> 1
    const k = clamp(b.bloom * 3 - which, 0, 1)
    const [x, y, z] = FLOWER_AT[which] as readonly [number, number, number]
    p.set(x + (p.x - x) * k, y + (p.y - y) * k - (1 - k) * 0.06, z + (p.z - z) * k)
  } else if (part === PART.nose) nose(p, n, lay, b)
  else if (part === PART.ear || part === PART.ear + 1) {
    const s = part === PART.ear ? 1 : -1
    const flick = Math.max(0, Math.sin(b.time * 2.1 + s * 1.4) - 0.93) * 3
    const back = Math.max(b.flat, b.yawn * 0.7, b.brace * 0.6)
    roll(p, n, s * 0.06, POLL.y + 0.05, s * (lerp(lerp(-0.95, 0.62, b.scent), -0.5, back) + flick + (s > 0 ? b.twitch * 1.1 : 0)))
    if (back > 0) yaw(p, n, s * 0.06, POLL.z - 0.02, s * 1.25 * back)
  } else if (part === PART.tail) p.x += Math.sin(b.time * (4 + b.scent * 12)) * (0.012 + 0.03 * b.scent) * (1 - b.sleep)
  else if (part === PART.eyes) {
    const shut = Math.max(b.sleep, b.yawn)
    if (shut > 0) shrink(p, Math.sign(p.x) * EYE.x, EYE.y, EYE.z, 1 - 0.32 * shut)
  } else if (part === PART.lid) {
    const shut = Math.max(b.sleep, b.yawn)
    const s = Math.sign(p.x)
    shrink(p, s * EYE.x, EYE.y, EYE.z, Math.min(1, shut * 8))
    roll(p, n, s * EYE.x, EYE.y, s * (1 - Math.min(1, shut)) * Math.PI)
  } else if (part === PART.jaw || part === PART.palate) {
    const open = Math.max(b.yawn, b.mouth * 0.62, b.chew * (0.2 + 0.2 * Math.sin(b.time * 10)))
    shrink(p, JAW.x, JAW.y, JAW.z, Math.min(1, open * 7))
    if (part === PART.jaw) {
      pitch(p, n, JAW.y, JAW.z, open * 1.05)
      p.x += b.chew * 0.012 * Math.sin(b.time * 5)
    }
  }
  // The tuft between the ears belongs to the head although it shares the ink of the fleece.
  const onHead = (part >= PART.head && part < PART.leg) || (part >= PART.horns && part < PART.flowers) || part === PART.jaw || part === PART.palate || (part === PART.fleece + 5 && p.z > 0.25)
  if (onHead || part === PART.neck) {
    const k = part === PART.neck ? clamp((p.y - NECK.y + 0.03) / (POLL.y - NECK.y), 0, 1) : 1
    const nod = b.sleep - lay
    if (onHead) {
      // The head stays level while the neck goes down, then follows it.
      pitch(p, n, POLL.y, POLL.z, Math.sin(b.time * 0.7) * 0.05 * (1 - b.sleep) - b.graze * 0.3 - b.scent * 0.22 - b.lift * 1.15 - b.yawn * 0.45 - lay * 1.82 - nod * 0.2 - b.brace * 0.95 + b.sit * 0.3)
      yaw(p, n, POLL.x, POLL.z, b.turn * 0.55)
    }
    pitch(p, n, NECK.y, NECK.z, k * (b.graze * 1.72 + 0.05 * Math.sin(b.gait * Math.PI * 4) * b.stride - b.lift * 0.15 + lay * 1.95 + nod * 0.72 + b.brace * 1.05 + b.sit * 0.62 - b.yawn * 0.1))
    yaw(p, n, NECK.x, NECK.z, k * b.turn * 0.45)
  }
  trunk(p, n, b)
  if (lay > 0.02 && (onHead || part === PART.neck)) p.y = Math.max(p.y, 0.015 * lay)
}

/** Hangs in a curl, stands out and trembles, or winds itself round something. */
function nose(p: THREE.Vector3, n: THREE.Vector3, lay: number, b: Readonly<BeastPose>): void {
  const along = Math.max(0, p.z - SNOUT) * (1 + 0.9 * b.pull)
  const calm = lerp(lerp(3.4, -0.7, b.scent), 0.5, b.graze) + Math.sin(b.time * (3 + b.scent * 14)) * (0.12 + 0.1 * b.scent) * (1 - Math.max(b.grip, b.sleep * 0.8))
  const curl = lerp(lerp(lerp(calm, 0.9, lay), -5.4, b.yawn), 0, b.pull)
  const across = p.y - POLL.y
  const a = along * curl
  p.z = SNOUT + along * Math.cos(a * 0.6) + across * Math.sin(a) * 0.9
  p.y = POLL.y - along * Math.sin(a * 0.75) + across * Math.cos(a)
  if (b.grip <= 0 || along <= CURL.from) {
    tip(n, a)
    return
  }
  const from = CURL.from * curl
  const wound = from + (along - CURL.from) / CURL.round
  const z = SNOUT + CURL.from * Math.cos(from * 0.6) + CURL.round * (Math.sin(wound) - Math.sin(from)) + across * Math.sin(wound)
  const y = POLL.y - CURL.from * Math.sin(from * 0.75) + CURL.round * (Math.cos(wound) - Math.cos(from)) + across * Math.cos(wound)
  p.z = lerp(p.z, z, b.grip)
  p.y = lerp(p.y, y, b.grip)
  tip(n, lerp(a, wound, b.grip))
}

/** What body, neck and head do together: bob, rock, press down, lie down, sit, lean back, shake. */
function trunk(p: THREE.Vector3, n: THREE.Vector3, b: Readonly<BeastPose>): void {
  const beat = b.gait * Math.PI * 2
  pitch(p, n, HEART, 0, Math.sin(beat + 0.7) * 0.2 * b.bound * b.stride + b.graze * 0.14)
  p.y += Math.abs(Math.sin(beat)) * 0.03 * b.stride * (1 - b.bound) - b.squash * 0.1 - b.rest * 0.42
  p.x += Math.sin(beat) * 0.014 * b.stride * (1 - b.bound)
  if (b.shake > 0) roll(p, n, 0, HEART, b.shake * (0.36 + 0.5 * Math.max(0, p.z)) * Math.sin(b.time * 34 - p.z * 5))
  posture(p, n, b)
}

/** Sitting down and bracing itself turn the whole body, and the hips with it. */
function posture(p: THREE.Vector3, n: THREE.Vector3, { sit, brace }: Readonly<BeastPose>): void {
  if (sit > 0) {
    pitch(p, n, HIP, FORE, -SIT.tilt * sit)
    p.y -= SIT.drop * sit
  }
  if (brace > 0) {
    pitch(p, n, HEART, 0, BRACE.tilt * brace)
    p.y -= BRACE.drop * brace
    p.z -= BRACE.back * brace
  }
}

function leg(p: THREE.Vector3, n: THREE.Vector3, which: number, b: Readonly<BeastPose>): void {
  const front = which < 2
  const z = front ? FORE : HIND
  // Walks in four beats; leaps with both front and then both hind legs.
  const beat = (b.gait + lerp(BEAT[which] as number, front ? 0.08 * (which % 2) : 0.5 + 0.08 * (which % 2), b.bound)) * Math.PI * 2
  const reach = lerp(0.42, 0.98, b.bound) * b.stride
  const swing = Math.sin(beat) * reach
  const lift = Math.max(0, Math.cos(beat)) * b.stride
  const fold = lift * lerp(0.9, 1.35, b.bound) * (front ? 1 : -1)
  // Below the knee.
  if (KNEE - p.y > 0) pitch(p, n, KNEE, z, b.rest * (front ? 2.5 : -2.4) + fold + (front ? 0 : b.sit * 0.3))
  pitch(p, n, HIP, z, swing + b.rest * (front ? -1.35 : 1.3) - fold * 0.45 - b.sit * (front ? SIT.fore : SIT.hind) - b.brace * (front ? BRACE.fore : BRACE.hind))
  const beatBody = b.gait * Math.PI * 2
  p.y += Math.abs(Math.sin(beatBody)) * 0.03 * b.stride * (1 - b.bound) - b.squash * 0.1 * clamp(p.y / HIP, 0, 1) - b.rest * 0.42
  if (b.sit > 0 || b.brace > 0) {
    const side = which % 2 === 0 ? 1 : -1
    if (!front) yaw(p, n, side * 0.125, z, side * SIT.splay * b.sit)
    posture(LEG.set(0, HIP, z), NOWHERE, b)
    p.y += LEG.y - HIP
    p.z += LEG.z - z
    if (b.sit > 0) p.y = Math.max(p.y, 0.025 * b.sit)
  }
  if (b.rest > 0.02) p.y = Math.max(p.y, 0.03 * b.rest)
}

/** Share of a bound spent in the air: it leaves the ground at 0 and lands here. */
export const LANDS_AT = 0.6

/**
 * Moves the legs of a pose as fast as an animal of this size goes, in metres per second, so that no foot slips.
 * Returns how high a bound carries it just now, metres; that belongs on top of the ground it is drawn on.
 */
export function stepOn(pose: BeastPose, speed: number, dt: number, size = 1): number {
  const v = speed / size
  pose.bound += ((v > 4 ? 1 : 0) - pose.bound) * (1 - Math.exp(-8 * dt))
  pose.stride += (clamp(v / 1.3, 0, 1) - pose.stride) * (1 - Math.exp(-10 * dt))
  pose.gait = (pose.gait + (dt * v) / lerp(0.95, 2.1 + v * 0.2, pose.bound)) % 1
  const u = pose.gait / LANDS_AT
  return u >= 1 ? 0 : 4 * u * (1 - u) * (0.22 + Math.min(v, 26) * 0.045) * pose.bound * pose.stride * size
}

/** What may be brought to a point: the tip of the nose, the middle of what it holds, or the mouth. */
export type Reaching = Extract<Anchor, 'nose' | 'grip' | 'mouth'>

const FROM = new THREE.Vector3()
const MOVED = new THREE.Vector3()
/** What bends an animal towards a point: head up or down, to a side, and how far the nose stands out. */
const BENDS = [{ low: -1, high: 1.05 }, { low: -1.9, high: 1.9 }, { low: 0, high: 1 }] as const

/**
 * Draws animals of the flock's kind as one thing: the six that follow the player, or any others, in any number,
 * size and fleece, with or without something strapped to their backs. Those that keep their pose cost nothing.
 */
export class BeastBodies {
  /** Belongs into the scene, unmoved. */
  readonly object: THREE.Object3D
  private readonly flesh: SoftBodies<BeastPose>
  private readonly looks: readonly FlockLook[]
  private readonly stains: Array<{ color: THREE.Color; height: number } | null>
  private readonly gloom: Uint8Array
  private readonly breathing: Uint8Array
  private readonly matrix = new THREE.Matrix4()
  private readonly basis = new THREE.Matrix4()
  private readonly up = new THREE.Vector3()
  private readonly side = new THREE.Vector3()
  private readonly front = new THREE.Vector3()
  private readonly pose = calmPose()
  /** Slopes and values of the search for a point, kept so that it leaves nothing behind. */
  private readonly slopes = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const
  private readonly bends = [0, 0, 0]

  /** Without `looks` the six of the flock. */
  constructor(looks: readonly FlockLook[] = OWN) {
    this.looks = looks
    this.stains = looks.map(() => null)
    this.gloom = new Uint8Array(looks.length)
    this.breathing = new Uint8Array(looks.length)
    const hues = looks.map(({ fleece, cloth = CLOTH, trim = TRIM }) => ({ fleece: paint(fleece), cloth: paint(cloth), trim: paint(trim) }))
    const [cloth, trim] = [paint(CLOTH), paint(TRIM)]
    const alike = (a: THREE.Color, b: THREE.Color): boolean => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) < 0.04
    this.flesh = new SoftBodies(
      looks.map(({ horns, gear = 'none' }) => flockCuts(horns, gear)),
      {
        name: 'herd',
        flex: flexBeast,
        material: ink({ vertexColors: true, hatch: 0.55, line: 1 }),
        calm: calmPose,
        // The six keep the first numbers; strangers may stand beside them.
        first: looks === OWN ? 0 : FLOCK,
        dress: (i, color, part, y) => {
          const own = hues[i] as (typeof hues)[number]
          if (Math.min(color.r, color.g, color.b) > 0.98) color.copy(own.fleece)
          else if (part >= PART.gear) {
            if (alike(color, cloth)) color.copy(own.cloth)
            else if (alike(color, trim)) color.copy(own.trim)
          }
          const stain = this.stains[i]
          if (stain && y < stain.height && part !== PART.eyes) color.lerp(stain.color, 0.86)
        },
      },
    )
    this.object = this.flesh.object
  }

  get count(): number {
    return this.looks.length
  }

  sizeOf(i: number): number {
    return (this.looks[i % this.looks.length] as FlockLook).size
  }

  /** Stands animal `i` at a place, `heading` 0 towards +z, on ground that falls along `slope`. */
  draw(i: number, at: THREE.Vector3, heading: number, slope: THREE.Vector3, pose: Readonly<BeastPose>): void {
    const { up, side, front } = this
    // Legs are long enough to take up most of a slope; the body only leans a little.
    up.copy(slope).lerp(UP, 0.65).normalize()
    front.set(Math.sin(heading), 0, Math.cos(heading))
    side.crossVectors(up, front).normalize()
    front.crossVectors(side, up)
    this.place(i, this.basis.makeBasis(side, up, front).setPosition(at), pose)
  }

  /** Puts animal `i` anywhere: in a boat that rocks, over a shoulder, upside down. `at` is the point between its feet, front +z, up +y, without its size. */
  place(i: number, at: THREE.Matrix4, pose: Readonly<BeastPose>): void {
    const size = this.sizeOf(i)
    this.flesh.draw(i, this.matrix.makeScale(size, size, size).premultiply(at), pose)
  }

  hide(i: number): void {
    this.flesh.hide(i)
  }

  /**
   * Shows what has been drawn since the last picture. `eye` is where the viewer is: with it, animals far away are
   * drawn more simply. The six are near enough to do without; two hundred are not.
   */
  commit(eye?: THREE.Vector3): void {
    this.flesh.commit(eye)
  }

  /**
   * Where a place on animal `i` is in the world, as it was last drawn: position and rotation without scale, +z ahead
   * and +y up as that part of the body is turned. `nth` tells apart what there are several of: 0 is on its left, 1 on
   * its right; the hollows of a rack are counted from the lowest row up, four to a row.
   */
  where(i: number, anchor: Anchor, out: THREE.Matrix4, nth = 0): THREE.Matrix4 {
    const { horns, gear = 'none' } = this.looks[i] as FlockLook
    return this.flesh.where(i, spotOf(anchor, horns, gear, nth), out)
  }

  /** Lets the nearest sleepers breathe while nobody else draws them. */
  breathe(dt: number, eye: THREE.Vector3, most = 5, within = 9): void {
    const { breathing, flesh, pose } = this
    breathing.fill(0)
    for (let k = 0; k < most; k++) {
      let next = -1
      let near = within * within
      for (let i = 0; i < this.count; i++) {
        if (breathing[i] || flesh.poseOf(i).sleep < 0.5) continue
        const away = FROM.setFromMatrixPosition(flesh.placeOf(i)).distanceToSquared(eye)
        if (away >= near) continue
        near = away
        next = i
      }
      if (next < 0) return
      breathing[next] = 1
      Object.assign(pose, flesh.poseOf(next))
      pose.time += dt
      flesh.draw(next, flesh.placeOf(next), pose)
    }
  }

  /**
   * Bends neck and nose of `pose` so that animal `i`, where it was last drawn, brings the tip of its nose, what it
   * holds in it or its mouth to a point in the world. Returns how far away from it that stays, metres: more than a
   * finger's breadth means that the animal has to come nearer.
   */
  reach(i: number, to: THREE.Vector3, pose: BeastPose, by: Reaching = 'nose'): number {
    const { bends, slopes } = this
    const { size } = this.looks[i] as FlockLook
    const free = by === 'mouth' ? 2 : 3
    bends[0] = pose.graze - pose.lift
    bends[1] = pose.turn
    bends[2] = pose.scent
    const place = this.flesh.placeOf(i)
    const { at, part } = spotOf(by, 'stubs', 'none', 0)
    const miss = (out: THREE.Vector3): THREE.Vector3 => {
      this.bow(pose)
      flexBeast(out.set(at[0], at[1], at[2]), NOWHERE.set(0, 1, 0), part, pose)
      return out.applyMatrix4(place).sub(to)
    }
    miss(FROM)
    for (let turn = 0; turn < 14 && FROM.length() > 0.002 * size; turn++) {
      for (let k = 0; k < free; k++) {
        const kept = bends[k] as number
        bends[k] = kept + 0.01
        miss(slopes[k] as THREE.Vector3).sub(FROM).multiplyScalar(100)
        bends[k] = kept
      }
      // One bend after the other takes what it can of the rest, each a little less than all of it.
      MOVED.copy(FROM)
      for (let round = 0; round < 6; round++) {
        for (let k = 0; k < free; k++) {
          const slope = slopes[k] as THREE.Vector3
          const { low, high } = BENDS[k] as (typeof BENDS)[number]
          const before = bends[k] as number
          bends[k] = clamp(before - clamp(MOVED.dot(slope) / (slope.lengthSq() + 0.002), -0.5, 0.5), low, high)
          MOVED.addScaledVector(slope, (bends[k] as number) - before)
        }
      }
      miss(FROM)
    }
    this.bow(pose)
    return FROM.length()
  }

  /** Dyes everything of animal `i` that is lower than `height` while it stands, metres; null washes it clean. */
  stain(i: number, color: string | null, height = 0): void {
    this.stains[i] = color === null ? null : { color: paint(color), height: height / this.sizeOf(i) }
    this.flesh.redress(i)
  }

  /** Lets animal `i` sink into the dark: 0 is as light as the place it stands in, 1 a dark lump without a line in it. Cheap enough for every picture. */
  dim(i: number, dark: number): void {
    const step = Math.round(clamp(dark, 0, 1) * DUSK)
    if (this.gloom[i] === step) return
    this.gloom[i] = step
    const shade = SHADES[step] as THREE.Color
    const light = 1 - step / DUSK
    this.flesh.dip(i, ink({ color: `#${shade.getHexString(THREE.LinearSRGBColorSpace)}`, vertexColors: true, hatch: 0.55 * light, line: light, joined: light === 0 }), shade)
  }

  dispose(): void {
    this.flesh.dispose()
  }

  /** Writes what the search has found into the pose. */
  private bow(pose: BeastPose): void {
    const [tilt, turn, out] = this.bends as [number, number, number]
    pose.graze = Math.max(0, tilt)
    pose.lift = Math.max(0, -tilt)
    pose.turn = turn
    pose.scent = out
  }
}

/** How far the tip of the nose of an animal of size 1 is from where its neck begins when both are stretched out, metres. */
export const NOSE_REACH = NECK.distanceTo(POLL) + SNOUT - POLL.z + NOSE

