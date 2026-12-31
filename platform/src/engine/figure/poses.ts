import { clamp, lerp, smoothstep } from '@/world/noise'
import { ANKLE, JOINTS, SHIN, THIGH } from './skeleton'

/**
 * How bodies stand, sit, lie and speak without words, as formulas. Everybody is posed from here, the
 * people with a name and the light ones behind them, so that both belong to one family.
 */

/** Everything a body can say or do while it stands, walks, sits or lies. */
export type Gesture =
  | 'wave' | 'point' | 'here' | 'sweep' | 'beckon' | 'halt' | 'whistle' | 'nod' | 'refuse' | 'shrug' | 'think' | 'listen'
  | 'give' | 'take' | 'pat' | 'drink' | 'carry' | 'work' | 'write' | 'spyglass' | 'kneel'
  | 'cheer' | 'clap' | 'bow' | 'crossed' | 'mourn' | 'sigh' | 'flinch'
  | 'sleep' | 'yawn' | 'shiver' | 'proud' | 'open' | 'hush' | 'avert' | 'touch' | 'hug' | 'rummage' | 'raise' | 'hang' | 'lean'
  | 'tiptoe' | 'hop' | 'dance' | 'kick' | 'footwave' | 'footfish'

/** Named animation channels; every pose fills a flat array, so poses can be mixed. */
const CHANNELS = [
  'hipX', 'hipY', 'hipZ', 'hipRX', 'hipRY', 'hipRZ',
  'spineRX', 'spineRY', 'spineRZ',
  'chestRX', 'chestRY', 'chestRZ',
  'headRX', 'headRY', 'headRZ', 'lids', 'jaw',
  'armRX', 'armRY', 'armRZ', 'foreRX', 'foreRY', 'handRX', 'handRZ',
  'armLX', 'armLY', 'armLZ', 'foreLX', 'foreLY', 'handLX', 'handLZ',
  'legRX', 'legRY', 'legRZ', 'shinRX', 'footRX',
  'legLX', 'legLY', 'legLZ', 'shinLX', 'footLX',
] as const
type Channel = (typeof CHANNELS)[number]
/** Place of every channel in a pose. */
export const C = Object.fromEntries(CHANNELS.map((n, i) => [n, i])) as Record<Channel, number>
export type Pose = Float32Array

export const newPose = (): Pose => new Float32Array(CHANNELS.length)

export const REST_HIP = JOINTS.hips.at[1]
const HIP_TO_LEG = JOINTS.hips.at[1] - JOINTS.legR.at[1]
const REACH = THIGH + SHIN - 0.012

/** What a body is told before it is posed. One for every body, written anew for every picture. Lengths are those of somebody of 1.78 m. */
export class Bearing {
  time = 0
  seed = 0
  /** Metres per second over the ground, and the share of a stride that is done. */
  pace = 0
  phase = 0
  back = false
  /** Radians per second, positive to the right. */
  turning = 0
  /** -1 pulls, 1 pushes. */
  strain = 0
  stoop = 0
  squash = 0
  /** Metres per second upwards, for leaps. */
  rise = 0
  /** Height of what they sit or lie on, above the feet. */
  seat = 0.45
  /** Sits on the ground with the knees drawn up (1) instead of crossing the legs (0). */
  knees = 0
  /** Shares of the body that sit and lie; the rest is on its feet. */
  seated = 0
  lying = 0
  /** How much of a gesture has taken the arms already, for those that are laid on top. */
  busy = 0
  asleep = 0
  /** What gestures ask of the legs: hips lower, on the toes, feet apart, weight over the left foot, feet in front, off the ground, heels ploughing instead of steps. */
  dip = 0
  toes = 0
  apart = 0
  shift = 0
  brace = 0
  air = 0
  skid = 0
  /** Height of the ground so far ahead and to the right of the feet. */
  slope: ((forward: number, side: number) => number) | null = null

  /** Forgets what gestures asked for, before they are asked again. */
  settle(): void {
    this.busy = this.asleep = this.dip = this.toes = this.apart = this.shift = this.brace = this.air = this.skid = 0
  }

  /** Steps along; the feet cover just the ground the body does. */
  stride(dt: number): void {
    this.phase = (this.phase + dt * cadenceOf(this.pace) * smoothstep(0.05, 0.7, this.pace) * (this.back ? -1 : 1) + 1) % 1
  }
}

const cadenceOf = (pace: number): number => lerp(0.62 + 0.29 * pace, 0.95 + 0.17 * pace, smoothstep(4, 5.8, pace))

/** What a gesture is about, in the axes of the body: x to the right, y up, z to the back; and half the thickness of the thing. */
export interface Spot {
  x: number
  y: number
  z: number
  radius: number
}

/** Where a gesture wants the hands, in the axes of the body; a share of 0 leaves a hand alone. */
export class Grasp {
  right = { x: 0, y: 0, z: 0, share: 0 }
  left = { x: 0, y: 0, z: 0, share: 0 }
  /** The palms lie flat on it (1) or close round it (0). */
  flat = 0
  /** Which way flat palms look, in quarter turns: 0 down, 1 ahead with the fingers up, 2 up. */
  turn = 0
  /** Which way the elbows point: 0 down, 1 outwards. */
  wide = 0

  clear(): void {
    this.right.share = this.left.share = this.flat = this.turn = this.wide = 0
  }
}

// ---------------------------------------------------------------- the pen

let page: Pose = newPose()
let weight = 1

/** Moves a channel towards a value, as far as the gesture has got. */
function to(channel: number, value: number, share = 1): void {
  page[channel] = lerp(page[channel] as number, value, weight * share)
}

/** Adds to whatever is there. */
function add(channel: number, value: number): void {
  page[channel] = (page[channel] as number) + value * weight
}

type Values = Partial<Record<Channel, number>>
/** A posture that does not move, ready to be laid down without touching memory. */
class Still {
  private readonly channels: number[]
  private readonly values: number[]

  constructor(values: Values) {
    this.channels = Object.keys(values).map((name) => C[name as Channel])
    this.values = Object.values(values)
  }

  draw(share = 1): void {
    for (let i = 0; i < this.channels.length; i++) to(this.channels[i] as number, this.values[i] as number, share)
  }
}

const osc = (t: number, rate: number, size: number): number => Math.sin(t * rate) * size

/** Two-bone solution in the walking plane; `up` is the height of the sole, `pitch` that of the foot, toes up. */
function leg(right: boolean, forward: number, up: number, hip: number, pitch: number, share = 1): void {
  const drop = hip - HIP_TO_LEG - (up + ANKLE)
  const d = clamp(Math.hypot(forward, drop), 0.22, THIGH + SHIN - 0.004)
  const knee = Math.PI - Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN), -1, 1))
  const thigh = Math.atan2(forward, drop) + Math.acos(clamp((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d), -1, 1))
  to(right ? C.legRX : C.legLX, thigh, share)
  to(right ? C.shinRX : C.shinLX, -knee, share)
  to(right ? C.footRX : C.footLX, knee - thigh + pitch, share)
}

const hipNow = (): number => REST_HIP + (page[C.hipY] as number)

// ---------------------------------------------------------------- standing, sitting, lying

const FOOT = { x: 0, y: 0, pitch: 0, down: false }

/** Path of a foot relative to the body: x forward, y up from flat ground. */
function footAt(phase: number, duty: number, half: number, lift: number, run: number, go: number): typeof FOOT {
  if (phase < duty) {
    const u = phase / duty
    const heel = smoothstep(0.62, 1, u)
    FOOT.x = lerp(half, -half, u)
    FOOT.y = heel * 0.055 * go
    FOOT.pitch = (0.22 * (1 - smoothstep(0, 0.22, u)) - heel * 0.62) * go
    FOOT.down = true
    return FOOT
  }
  const s = (phase - duty) / (1 - duty)
  FOOT.x = lerp(-half, half, s * s * (3 - 2 * s))
  FOOT.y = (Math.sin(Math.PI * Math.pow(s, lerp(0.85, 0.62, run))) * lift + (1 - s) * 0.055) * go
  FOOT.pitch = (lerp(-0.62, 0.25, smoothstep(0.1, 0.85, s)) - run * 0.45 * Math.sin(Math.PI * s)) * go
  FOOT.down = false
  return FOOT
}

/** On one's feet: standing, walking either way, running, bent, hauling. */
export function poseFeet(p: Pose, b: Bearing): void {
  page = p
  weight = 1
  const v = b.pace
  const go = smoothstep(0.05, 0.7, v) * (1 - b.skid)
  const run = smoothstep(4, 5.8, v) * (1 - b.skid)
  const cadence = cadenceOf(v)
  const duty = lerp(lerp(0.62, 0.5, smoothstep(1.2, 3.4, v)), 0.32, run)
  const half = go > 0 ? Math.min(0.62, (v * duty) / Math.max(0.3, cadence) / 2) * (1 - b.skid) : 0
  const lift = lerp(0.05 + 0.03 * v, 0.24, run) + b.toes * 0.09
  const breath = Math.sin(b.time * 1.55)
  const sway = Math.sin(b.time * 0.43 + b.seed)
  const push = Math.max(0, b.strain)
  const pull = Math.max(0, -b.strain)
  const { stoop, toes } = b
  // Feet go in front of the body to pull and stay behind it to push.
  const brace = pull * 0.17 - push * 0.24 + b.brace
  const spread = Math.max(pull, push) * 0.1 * (1 - go) + stoop * 0.07
  const heel = toes * 0.078
  const point = toes * 0.8
  const right = footAt(b.phase, duty, half, lift, run, go)
  const rightX = right.x + brace + spread
  const rightY = right.y + heel
  const rightPitch = right.pitch - point
  const rightDown = right.down
  const left = footAt((b.phase + 0.5) % 1, duty, half, lift, run, go)
  const leftX = left.x + brace - spread
  const leftY = left.y + heel
  const leftPitch = left.pitch - point
  const rise = b.slope?.(rightX, 0.095) ?? 0
  const fall = b.slope?.(leftX, -0.095) ?? 0
  let hip = REST_HIP - 0.012 - run * 0.03 - b.squash * 0.26 - pull * 0.09 - push * 0.06 - stoop * 0.4 + heel - b.dip
  if (rightDown) hip = Math.min(hip, rise + rightY + ANKLE + Math.sqrt(Math.max(0.05, REACH * REACH - rightX * rightX)) + HIP_TO_LEG)
  if (left.down) hip = Math.min(hip, fall + leftY + ANKLE + Math.sqrt(Math.max(0.05, REACH * REACH - leftX * leftX)) + HIP_TO_LEG)
  hip += run * go * 0.035 * Math.sin(b.phase * Math.PI * 4 + 1.1) + breath * 0.003 * (1 - go)
  p[C.hipX] = b.shift
  p[C.hipY] = hip - REST_HIP + b.air
  leg(true, rightX, rightY + rise, hip, rightPitch)
  leg(false, leftX, leftY + fall, hip, leftPitch)
  const over = b.shift / 0.86
  p[C.legRZ] = 0.03 + b.apart - over
  p[C.legLZ] = -0.03 - b.apart - over

  const cycle = b.phase * Math.PI * 2
  const swing = Math.cos(cycle) * go
  const amp = lerp(0.18 + 0.12 * v, 0.95, run)
  const tilt = b.turning * 0.05 * smoothstep(1, 6, v)
  p[C.hipRX] = -0.05 * go - 0.12 * run + pull * 0.3 - push * 0.44 - stoop * 0.5
  p[C.hipRY] = swing * lerp(0.13, 0.2, run)
  p[C.hipRZ] = Math.sin(cycle) * 0.035 * go - tilt + sway * 0.012 * (1 - go)
  p[C.spineRX] = -0.03 * go - 0.08 * run - b.squash * 0.5 - pull * 0.12 - stoop * 0.5
  p[C.spineRY] = -swing * 0.12
  p[C.chestRX] = breath * 0.012 * (1 - go) - 0.03 * run - pull * 0.06 - stoop * 0.22
  p[C.chestRY] = -swing * lerp(0.16, 0.26, run)
  p[C.headRX] = 0.06 * go + 0.17 * run - pull * 0.12 + push * 0.34 + stoop * 0.3
  p[C.headRY] = swing * 0.12
  const hang = 0.1 + 0.05 * go
  p[C.armRX] = -swing * amp - run * 0.12
  p[C.armLX] = swing * amp - run * 0.12
  p[C.armRZ] = hang + breath * 0.008
  p[C.armLZ] = -hang - breath * 0.008
  p[C.foreRX] = lerp(0.18 + 0.08 * go, 1.42, run) + Math.max(0, -swing) * 0.35 * go
  p[C.foreLX] = lerp(0.18 + 0.08 * go, 1.42, run) + Math.max(0, swing) * 0.35 * go
  p[C.handRX] = 0.08
  p[C.handLX] = 0.08
}

const TAILOR = new Still({
  legRX: 1.46, legRY: -1.49, legRZ: 0.6, shinRX: -2.24, footRX: -0.35, legLX: 1.45, legLY: 1.51, legLZ: -0.42, shinLX: -2.38, footLX: -0.35,
  armRX: 0.1, armRY: 0.46, armRZ: 0.77, foreRX: 1.36, armLX: 0.1, armLY: -0.46, armLZ: -0.77, foreLX: 1.36, spineRX: -0.12,
})
const DRAWN = new Still({ armRX: 1.29, armRY: 0.87, armRZ: 0.46, foreRX: 1.15, armLX: 1.24, armLY: -1.03, armLZ: -0.27, foreLX: 1.06, spineRX: -0.3, chestRX: -0.1 })

/**
 * Seated on anything: on the ground with crossed legs or drawn up knees, on a stool with both feet flat,
 * and where the feet find no ground the legs dangle.
 */
export function poseSeat(p: Pose, b: Bearing): void {
  page = p
  weight = 1
  const breath = Math.sin(b.time * 1.4 + b.seed)
  const high = b.seat
  const hip = high + lerp(0.12, 0.08, smoothstep(0.12, 0.36, high))
  p[C.hipY] = hip - REST_HIP
  p[C.legRZ] = 0.14
  p[C.legLZ] = -0.14
  p[C.spineRX] = -0.07 + breath * 0.012
  p[C.chestRX] = breath * 0.01
  // The hands lie on the thighs, which come up as the seat gets lower.
  const up = 1 - smoothstep(0.24, 0.45, high)
  p[C.armRX] = lerp(0.26, 0.4, up)
  p[C.armLX] = lerp(0.19, 0.34, up)
  p[C.armRY] = lerp(0.72, 0.42, up)
  p[C.armLY] = -lerp(0.77, 0.44, up)
  p[C.armRZ] = lerp(0.38, 0.62, up)
  p[C.armLZ] = -lerp(0.4, 0.63, up)
  p[C.foreRX] = lerp(1.2, 1.69, up)
  p[C.foreLX] = lerp(1.29, 1.77, up)
  const ahead = 0.42 + (0.45 - Math.min(high, 0.52)) * 0.45
  leg(true, ahead, 0, hip, 0)
  leg(false, ahead + 0.03, 0, hip, 0)
  const dangle = smoothstep(0.5, 0.6, high)
  if (dangle > 0) {
    const lazy = Math.sin(b.time * 1.9 + b.seed) * 0.13
    to(C.legRX, 1.44, dangle)
    to(C.legLX, 1.38, dangle)
    to(C.shinRX, -1.44 + lazy, dangle)
    to(C.shinLX, -1.38 - lazy, dangle)
    to(C.footRX, -0.22, dangle)
    to(C.footLX, -0.22, dangle)
  }
  const floor = 1 - smoothstep(0.16, 0.24, high)
  if (floor > 0) {
    TAILOR.draw(floor * (1 - b.knees))
    if (b.knees > 0) DRAWN.draw(floor * b.knees)
  }
}

const PILLOW = new Still({ armRX: 0.62, armRY: 1.18, armRZ: 2.35, foreRX: 2.2, armLX: 0.62, armLY: -1.18, armLZ: -2.35, foreLX: 2.2, headRX: -0.42 })
const CURLED = new Still({
  legRX: 2.5, legRZ: 0.03, shinRX: -1.5, footRX: -0.3, legLX: 2.2, legLZ: -0.03, shinLX: -1.15, footLX: -0.3,
  spineRX: -0.22, chestRX: -0.16, headRX: -0.34, armRX: 1.1, armRY: 0.4, armRZ: -0.05, foreRX: 1.95, armLX: 1.0, armLY: -0.4, armLZ: 0.05, foreLX: 2.0,
})

/** Lying: awake on the back, one knee up and the hands under the head; asleep curled up on one side. The hips are above the feet's place, the head behind it. */
export function poseLie(p: Pose, b: Bearing): void {
  page = p
  weight = 1
  const breath = Math.sin(b.time * 1.15 + b.seed)
  const side = Math.sin(b.seed * 7.3) > 0 ? 1 : -1
  p[C.hipY] = b.seat + 0.12 + b.asleep * 0.045 - REST_HIP
  p[C.hipRX] = 1.5
  p[C.chestRX] = breath * 0.02
  p[C.legLX] = 1.53
  p[C.legLZ] = -0.07
  p[C.shinLX] = -0.05
  p[C.footLX] = -0.12
  p[C.legRZ] = 0.06
  leg(true, 0.5, b.seat, b.seat + 0.12, 0)
  PILLOW.draw()
  if (b.asleep === 0) return
  CURLED.draw(b.asleep)
  to(C.hipRY, side * 1.32, b.asleep)
  to(C.headRZ, side * -0.12, b.asleep)
  p[C.chestRX] = (p[C.chestRX] as number) + breath * 0.012 * b.asleep
}

/** Lets a body go down by way of its knees and not like a plank; `down` is how much of it lies. */
export function foldKnees(p: Pose, down: number): void {
  const half = 4 * down * (1 - down)
  if (half < 0.01) return
  page = p
  weight = half
  leg(true, 0.42, 0, hipNow(), 0, 0.9)
  leg(false, 0.46, 0, hipNow(), 0, 0.9)
  add(C.spineRX, -0.35)
  add(C.headRX, -0.3)
}

/** In the air after a leap. */
export function poseAir(p: Pose, b: Bearing): void {
  const rise = clamp(b.rise / 6, -1, 1)
  p[C.hipY] = 0
  p[C.legRX] = 0.75 + rise * 0.25
  p[C.shinRX] = -1.15 - rise * 0.2
  p[C.legLX] = -0.12 - rise * 0.2
  p[C.shinLX] = -0.55
  p[C.footRX] = -0.2
  p[C.footLX] = -0.45
  p[C.spineRX] = -0.1
  p[C.headRX] = rise < 0 ? -0.18 : 0.12
  p[C.armRX] = 0.35
  p[C.armLX] = -0.25
  p[C.armRZ] = 0.75 - rise * 0.35
  p[C.armLZ] = -0.75 + rise * 0.35
  p[C.foreRX] = 0.55
  p[C.foreLX] = 0.55
}

/** Gliding on spread cloth. `turning` is the raw rate. */
export function poseGlide(p: Pose, b: Bearing, turning: number): void {
  const s = Math.sin(b.time * 2.1)
  p[C.hipRX] = -0.62
  p[C.hipRZ] = -clamp(turning, -2, 2) * 0.16
  p[C.legRX] = -0.12 + s * 0.05
  p[C.legLX] = -0.2 - s * 0.05
  p[C.shinRX] = -0.35
  p[C.shinLX] = -0.5
  p[C.footRX] = -0.6
  p[C.footLX] = -0.6
  p[C.headRX] = 0.42
  p[C.armRZ] = 1.42 + s * 0.03
  p[C.armLZ] = -1.42 - s * 0.03
  p[C.armRX] = 0.25
  p[C.armLX] = 0.25
  p[C.foreRX] = 0.12
  p[C.foreLX] = 0.12
}

/** Standing on something that sails; `speed` in metres per second. */
export function poseSkiff(p: Pose, b: Bearing, speed: number, turning: number): void {
  page = p
  weight = 1
  const hum = Math.sin(b.time * 13) * 0.004 * smoothstep(4, 18, speed)
  const crouch = 0.13 + b.squash * 0.3 + smoothstep(10, 26, speed) * 0.07
  const hip = REST_HIP - crouch + hum
  p[C.hipY] = hip - REST_HIP
  leg(true, 0.2, 0, hip, 0)
  leg(false, -0.26, 0, hip, 0)
  p[C.legRZ] = 0.1
  p[C.legLZ] = -0.12
  const turn = clamp(turning, -2.4, 2.4)
  p[C.hipRX] = -0.16 - smoothstep(8, 26, speed) * 0.12
  p[C.hipRZ] = -turn * 0.12
  p[C.spineRY] = turn * 0.12
  p[C.headRX] = 0.16
  p[C.headRY] = turn * 0.14
  p[C.armRX] = 1.12
  p[C.armRZ] = 0.12
  p[C.foreRX] = 0.42
  p[C.armLX] = 0.95
  p[C.armLZ] = -0.2
  p[C.foreLX] = 0.62
}

// ---------------------------------------------------------------- gestures

/** One gesture. `t` is how long it has lasted, seconds; `at` what it is about, if anything. */
interface Draft {
  /** Seconds it lasts when it is not held. */
  once?: number
  /** How quickly a body takes it up, per second. */
  rate?: number
  /** Laid over another gesture instead of taking its place: said with the head, the eyes or one foot alone. */
  layer?: true
  /** The head belongs to it, so the eyes do not wander meanwhile. */
  blind?: true
  /** Its picture is the same at all times. */
  rests?: true
  /** What it asks of the legs, before they are placed. */
  bear?(w: number, t: number, b: Bearing, at: Spot | null): void
  draw(t: number, b: Bearing, at: Spot | null): void
  /** Where the hands go when it is about something. */
  grasp?(at: Spot, t: number, hands: Grasp): void
}

/** Something that is only taken up and held. */
function held(values: Values, more: Partial<Draft> = {}): Draft {
  const still = new Still(values)
  return { rests: true, draw: () => still.draw(), ...more }
}

/** A posture and what moves in it. */
function lively(values: Values, move: (t: number, b: Bearing, at: Spot | null) => void, more: Partial<Draft> = {}): Draft {
  const still = new Still(values)
  return {
    draw: (t, b, at) => {
      still.draw()
      move(t, b, at)
    },
    ...more,
  }
}

const FOLDED: Values = { armRX: 0.58, armRY: 1.4, armRZ: 0.04, foreRX: 1.48, armLX: 0.58, armLY: -1.43, armLZ: 0.02, foreLX: 1.22 }
const folded = new Still(FOLDED)
const roped = new Still({ hipRX: 0.33, spineRX: 0.02, chestRX: -0.03, headRX: -0.16, armRX: 1.2, foreRX: 0.1, armLX: 1.2, foreLX: 0.1 })
const loose = new Still({ spineRX: -0.17, chestRX: -0.15, armRX: 0.22, armRZ: 0.05, foreRX: 0.14, armLX: 0.26, armLZ: -0.05, foreLX: 0.1 })
const lap = new Still({ spineRX: -0.27, chestRX: -0.19, armRX: 0.34, armRY: 0.77, armRZ: 0.38, foreRX: 1.66, armLX: 0.32, armLY: -0.79, armLZ: -0.39, foreLX: 1.68 })
const swimming = new Still({ hipRX: 0.17, spineRX: 0.06, headRX: 0.12, armRX: -0.45, armRY: 0.98, armRZ: 0.53, foreRX: 0.83, armLX: -0.45, armLY: -0.98, armLZ: -0.53, foreLX: 0.83 })

/** How far back somebody hangs whose arms are stretched out to a rope there. */
const hangBack = (at: Spot): number => clamp(Math.asin(clamp((at.z + 0.05 + Math.sqrt(Math.max(0.01, 0.29 - (at.y - 1.3) ** 2))) / 0.475, -1, 1)), 0.02, 0.62)

/** How far a yawn has got: it comes slowly, is held and lets go. Whoever is told to go on yawns again after a while. */
const yawnAt = (t: number): number => smoothstep(0, 0.9, t % 6.5) * (1 - smoothstep(2.4, 3.1, t % 6.5))
/** Up and down of somebody hopping: above 0 in the air, below on a bent knee. */
const hopAt = (t: number): number => {
  const u = (t * 1.75) % 1
  return u < 0.34 ? -Math.sin((u / 0.34) * Math.PI) : Math.sin(((u - 0.34) / 0.66) * Math.PI)
}
/** Bends down for what lies low and goes on the toes for what is out of reach. */
const fetch = (w: number, b: Bearing, at: Spot | null): void => {
  if (!at) return
  b.stoop = Math.max(b.stoop, w * clamp((0.95 - at.y) / 0.62, 0, 1))
  b.toes = Math.max(b.toes, w * smoothstep(1.86, 1.98, at.y))
}
/** The hand on the side of a thing is laid on it. */
const nearHand = (at: Spot, hands: Grasp): { x: number; y: number; z: number; share: number } => {
  const hand = at.x < -0.1 ? hands.left : hands.right
  hand.share = 1
  hands.turn = smoothstep(0.85, 1.2, at.y)
  hand.x = at.x
  hand.y = at.y
  hand.z = at.z
  return hand
}

const DRAFTS: Record<Gesture, Draft> = {
  wave: lively({ armRX: 0.25, armRZ: 2.35, foreRY: 0.4, chestRZ: 0.05 }, (t) => {
    to(C.foreRX, 0.55 + osc(t, 11, 0.35))
    to(C.handRZ, osc(t, 11, 0.25))
  }, { once: 1.9 }),
  point: held({ armRX: 1.52, armRZ: 0.06, foreRX: 0.05, handRX: 0, chestRY: -0.22, headRY: -0.05 }, {
    once: 1.8,
    grasp: (at, _t, hands) => {
      // The whole arm lies in the line from the shoulder to the thing.
      const hand = nearHand(at, hands)
      const side = hand === hands.left ? -0.185 : 0.185
      const l = 0.565 / Math.max(0.565, Math.hypot(at.x - side, at.y - 1.42, at.z))
      hand.x = side + (at.x - side) * l
      hand.y = 1.42 + (at.y - 1.42) * l
      hand.z = at.z * l
    },
  }),
  give: held({ armRX: 1.05, armRZ: 0.02, foreRX: 0.45, handRX: 0.35, armLX: 0.85, armLZ: -0.05, foreLX: 0.7, spineRX: -0.14 }, { once: 1.5 }),
  think: lively({ armRX: 0.72, armRZ: -0.28, foreRX: 2.12, handRX: 0.2, armLX: 0.55, armLZ: 0.32, foreLX: 1.45, headRZ: 0.08 }, (t) => to(C.headRX, -0.1 + osc(t, 0.9, 0.03))),
  crossed: held({ ...FOLDED, spineRX: 0.04 }),
  cheer: lively({ armRX: 0.2, foreRX: 0.35, armLX: 0.2, foreLX: 0.35, headRX: 0.2 }, (t) => {
    to(C.armRZ, 2.6 + osc(t, 9, 0.15))
    to(C.armLZ, -2.6 - osc(t, 9, 0.15))
  }, { once: 1.8, bear: (w, t, b) => { b.air += w * Math.max(0, osc(t, 9, 0.055)); b.dip += w * Math.max(0, osc(t, -9, 0.05)) } }),
  shrug: held({ armRX: 0.35, armRZ: 0.42, foreRX: 1.35, foreRY: -0.8, handRX: -0.5, armLX: 0.35, armLZ: -0.42, foreLX: 1.35, foreLY: 0.8, handLX: -0.5, headRZ: 0.14 }, { once: 1.4 }),
  carry: held({ armRX: 0.72, armRZ: 0.02, foreRX: 1.02, armLX: 0.72, armLZ: -0.02, foreLX: 1.02, spineRX: 0.05 }),
  work: lively({ armRZ: 0.1, armLX: 0.85, armLZ: -0.1, foreLX: 0.8, spineRX: -0.24, headRX: -0.1 }, (t) => {
    to(C.armRX, 0.95 + osc(t, 5.2, 0.22))
    to(C.foreRX, 0.75 - osc(t, 5.2, 0.3))
  }),
  spyglass: held({ armRX: 1.28, armRZ: 0.12, foreRX: 1.72, armLX: 1.42, armLZ: 0.12, foreLX: 0.95, headRX: 0.02, spineRX: 0.03 }),
  kneel: held({ hipY: 0.5 - REST_HIP, legRX: 1.42, shinRX: -1.55, footRX: 0.12, legLX: -0.12, shinLX: -1.5, footLX: -0.35, spineRX: -0.2, armRX: 0.75, foreRX: 0.6, armLX: 0.6, foreLX: 0.75, headRX: -0.16 }),
  bow: lively({ headRX: -0.15, armRX: 0.72, armRZ: -0.35, foreRX: 1.65 }, (t) => {
    const deep = Math.sin(Math.min(1, t / 1.5) * Math.PI)
    to(C.spineRX, -0.42 * deep)
    to(C.chestRX, -0.25 * deep)
  }, { once: 1.7 }),
  beckon: lively({ armRX: 1.35, armRZ: 0.2 }, (t) => {
    to(C.foreRX, 0.65 + osc(t, 8, 0.5))
    to(C.handRX, osc(t, 8, 0.4))
  }, { once: 1.6 }),
  here: lively({ armRZ: 0.08, foreRX: 0.12, handRX: -0.1, headRX: -0.22, spineRX: -0.1 }, (t) => to(C.armRX, 0.78 + osc(t, 7, 0.07)), { once: 1.7 }),
  sweep: lively({ armRX: 1.42, foreRX: 0.12, handRX: -0.15 }, (t) => {
    const across = Math.sin(clamp(t / 1.7, 0, 1) * Math.PI - Math.PI / 2)
    to(C.armRZ, 0.1 + across * 0.75)
    to(C.chestRY, -across * 0.32)
    to(C.headRY, -across * 0.4)
  }, { once: 2.1 }),
  halt: held({ armRX: 1.38, armRZ: 0.05, foreRX: 0.22, handRX: 1.25, spineRX: 0.05 }, { once: 1.6 }),
  whistle: held({ armRX: 0.86, armRZ: -0.22, foreRX: 2.2, handRX: 0.15, chestRX: 0.1, headRX: 0.14 }, { once: 1.1 }),
  nod: { layer: true, once: 1.1, draw: (t) => to(C.headRX, -0.12 + osc(t, 11, 0.24)) },
  refuse: lively({ headRX: -0.08 }, (t) => to(C.headRY, osc(t, 10, 0.45)), { layer: true, once: 1.3 }),
  listen: held({ armRX: 0.95, armRZ: 0.35, foreRX: 2.15, headRZ: -0.22, headRY: 0.3 }, { once: 2.2 }),
  take: held({ armRX: 1.12, armRZ: 0.04, foreRX: 0.3, handRX: -0.4, spineRX: -0.1 }, { once: 1.2 }),
  pat: lively({ armRZ: 0.05, handRX: -0.3, spineRX: -0.16, headRX: -0.24 }, (t) => {
    to(C.armRX, 0.92 + osc(t, 9, 0.12))
    to(C.foreRX, 0.35 - osc(t, 9, 0.12))
  }, {
    once: 1.6,
    bear: (w, _t, b, at) => fetch(w, b, at),
    grasp: (at, t, hands) => {
      // Lifts off towards the body from a wall, and upwards from anything low.
      const off = Math.max(0, Math.sin(t * 9)) * 0.09
      const hand = nearHand(at, hands)
      hands.flat = 1
      if (at.y < 1.05) hand.y += off
      else hand.z += off
    },
  }),
  drink: lively({ armRX: 0.88, armRZ: -0.2, foreRX: 2.05, armLX: 0.88, armLZ: 0.2, foreLX: 2.05 }, (t) => to(C.headRX, 0.3 * smoothstep(0.3, 0.9, t)), { once: 1.8 }),
  clap: lively({ armRX: 0.85, foreRX: 1.15, armLX: 0.85, foreLX: 1.15, headRX: 0.08 }, (t) => {
    to(C.armRZ, -0.12 + osc(t, 17, 0.12))
    to(C.armLZ, 0.12 - osc(t, 17, 0.12))
  }, { once: 1.7 }),
  sigh: lively({ headRX: -0.34, spineRX: -0.12 }, (t) => to(C.chestRX, 0.12 * Math.sin(clamp(t / 0.9, 0, 1) * Math.PI) - 0.1), { once: 2 }),
  flinch: held({ armRX: 0.9, armRZ: 0.35, foreRX: 1.7, armLX: 0.9, armLZ: -0.35, foreLX: 1.7, spineRX: 0.24, headRX: 0.1 }, { once: 0.9, bear: (w, _t, b) => { b.dip += w * 0.07 } }),
  write: lively({ armLX: 0.62, armLZ: 0.05, foreLX: 1.32, armRX: 0.68, armRZ: -0.12, headRX: -0.36, spineRX: -0.05 }, (t) => {
    to(C.foreRX, 1.38 + osc(t, 9, 0.06))
    to(C.handRZ, osc(t, 13, 0.12))
  }),
  mourn: held({ headRX: -0.48, spineRX: -0.16, chestRX: -0.12, armRX: 0.3, armLX: 0.3, foreRX: 0.7, foreLX: 0.7, armRZ: -0.1, armLZ: 0.1 }),

  sleep: {
    layer: true,
    blind: true,
    once: 5,
    bear: (w, _t, b) => {
      b.asleep = w
      b.dip += w * 0.05 * (1 - b.busy)
    },
    draw: (t, b) => {
      to(C.lids, 1)
      const up = 1 - b.lying
      const free = 1 - b.busy
      // The head sinks lower and lower, and comes up with a start.
      const u = (t / 7.5 + Math.abs(b.seed) * 0.37) % 1
      const sunk = u < 0.9 ? smoothstep(0, 0.9, u) : 1 - smoothstep(0.9, 0.94, u)
      to(C.headRX, -0.62 - sunk * 0.3, up)
      to(C.headRZ, Math.sin(b.seed * 3.1) * 0.16, up)
      loose.draw(free * up * (1 - b.seated))
      lap.draw(free * up * b.seated)
      add(C.chestRX, osc(t, 1.15, 0.022) * up)
      add(C.hipRZ, osc(t, 0.6, 0.035) * free * up * (1 - b.seated))
      add(C.hipRX, osc(t, 0.43, 0.03) * free * up * (1 - b.seated))
    },
  },
  yawn: {
    once: 3.2,
    bear: (w, t, b) => { b.toes += w * 0.45 * yawnAt(t) },
    draw: (t) => {
      const e = yawnAt(t)
      to(C.armRX, 0.38, e)
      to(C.armRY, -1.39, e)
      to(C.armRZ, 2.3, e)
      to(C.foreRX, 0.5, e)
      to(C.armLX, 0.94, e)
      to(C.armLY, 1.08, e)
      to(C.armLZ, -2.6, e)
      to(C.foreLX, 1.67, e)
      to(C.spineRX, 0.15, e)
      to(C.spineRZ, 0.15, e)
      to(C.chestRX, 0.13, e)
      to(C.chestRZ, 0.13, e)
      to(C.headRX, 0.34, e)
      to(C.jaw, 1, e)
      to(C.lids, 1, e)
    },
  },
  shiver: lively({ spineRX: -0.24, chestRX: -0.16, headRX: -0.24, lids: 0.45, armRX: 0.94, armRY: 1.69, armRZ: -0.24, armLX: 0.88, armLY: -1.51, armLZ: 0.06 }, (t, b) => {
    to(C.foreRX, 1.81 + osc(t, 8, 0.12))
    to(C.foreLX, 1.7 - osc(t, 8, 0.12))
    to(C.legRZ, -0.05, 1 - b.seated)
    to(C.legLZ, 0.05, 1 - b.seated)
    add(C.spineRZ, osc(t, 47, 0.014) + osc(t, 31, 0.01))
    add(C.headRY, osc(t, 53, 0.03))
  }, { once: 2.6, bear: (w, _t, b) => { b.dip += w * 0.085 } }),
  proud: lively({ hipRX: 0.05, spineRX: 0.11, chestRX: 0.12, headRX: 0.26, lids: 0.7, armRX: -0.19, armRY: 1.3, armRZ: 0.8, foreRX: 1.55, handRX: 0.5, armLX: -0.19, armLY: -1.3, armLZ: -0.8, foreLX: 1.55, handLX: 0.5 }, (t) => {
    add(C.chestRY, osc(t, 0.8, 0.12))
  }, { once: 3, bear: (w, t, b) => { b.apart += w * 0.13; b.toes += w * 0.4 * Math.max(0, Math.sin(t * 1.5)) } }),
  open: lively({ armRX: 0.5, armRY: -0.83, foreRX: 0.2, foreRY: -0.9, armLX: 0.5, armLY: 0.83, foreLX: 0.2, foreLY: 0.9, spineRX: 0.05, chestRX: 0.06, headRX: 0.06 }, (t) => {
    to(C.armRZ, 1.12 + osc(t, 2.6, 0.07))
    to(C.armLZ, -1.12 - osc(t, 2.6, 0.07))
  }, { once: 1.9 }),
  hush: lively({ hipRX: -0.14, spineRX: -0.2, chestRX: -0.09, headRX: 0.18, armRX: 1.51, armRY: 1.85, armRZ: -1.2, foreRX: 2.08, armLY: 0.18, armLZ: -0.63, foreLX: 0.6, handLX: 0.9 }, (t) => {
    to(C.armLX, 0.75 + osc(t, 5, 0.1))
  }, { once: 1.9, bear: (w, _t, b) => { b.dip += w * 0.09 } }),
  avert: held({ hipRZ: 0.08, spineRZ: 0.16, spineRY: 0.1, chestRZ: 0.12, chestRY: 0.1, headRY: 1.0, headRX: 0.14, lids: 0.6, armRX: 0.3, armRY: -1.33, armRZ: 1.12, foreRX: 0.1, armLX: 1.2, armLY: -0.83, armLZ: -0.38, foreLX: 1.58, handLX: 0.8 }, {
    once: 2,
    blind: true,
    bear: (w, _t, b) => {
      b.shift -= w * 0.05
      b.apart += w * 0.08
    },
  }),
  touch: held({ armRX: 1.25, armRZ: 0.05, foreRX: 0.3, handRX: 1.1, spineRX: -0.1, chestRY: 0.1, headRX: -0.1 }, {
    once: 1.8,
    bear: (w, _t, b, at) => fetch(w, b, at),
    grasp: (at, _t, hands) => {
      hands.flat = 1
      nearHand(at, hands)
    },
  }),
  hug: lively({ hipRX: -0.05, spineRX: -0.14, chestRX: -0.05, headRY: 1.0, headRZ: 0.2, headRX: 0.02, lids: 0.85, armRX: 1.35, armRY: 1.2, armRZ: 0.35, foreRX: 1.1, armLX: 1.3, armLY: -1.2, armLZ: -0.35, foreLX: 1.15 }, (_t, b) => {
    // Fond enough to take a foot off the ground.
    const free = 1 - Math.max(b.seated, b.lying)
    to(C.legLX, -0.12, free)
    to(C.shinLX, -1.35, free)
    to(C.footLX, -0.4, free)
  }, {
    once: 2.6,
    blind: true,
    rests: true,
    bear: (w, _t, b, at) => {
      fetch(w, b, at)
      b.shift += w * 0.05
      b.toes += w * 0.25
    },
    grasp: (at, _t, hands) => {
      // Each arm goes round its own side as far as it gets.
      hands.wide = 1
      for (const side of [1, -1]) {
        const hand = side > 0 ? hands.right : hands.left
        const out = at.radius + 0.035
        let round = 2.75
        do {
          hand.x = at.x + Math.sin(round) * out * side
          hand.z = at.z - Math.cos(Math.PI - round) * out
          round -= 0.12
        } while (round > 0.4 && Math.hypot(hand.x - 0.185 * side, hand.z + 0.05) > 0.5)
        hand.y = at.y + 0.06 * side
        hand.share = 1
      }
    },
  }),
  rummage: lively({ hipRX: -0.3, spineRX: -0.42, spineRZ: -0.16, chestRX: -0.16, chestRZ: -0.12, headRX: 0.5, headRZ: 0.1, armRX: 1.1, armRY: 0.56, armRZ: 0.35, foreRX: 0.15, armLX: 0.74, armLY: -0.36, armLZ: -0.68, foreLX: 1.5 }, (t) => {
    to(C.headRY, 0.75 + osc(t, 1.3, 0.12))
    add(C.armRX, osc(t, 5.3, 0.13))
    add(C.armRZ, osc(t, 4.1, 0.16))
    add(C.chestRY, osc(t, 5.3, 0.06))
  }, {
    once: 2.8,
    blind: true,
    bear: (w, _t, b, at) => {
      b.stoop = Math.max(b.stoop, w * (at ? clamp((1.02 - at.y) / 0.75, 0.2, 1) : 0.4))
      b.apart += w * 0.05
    },
    grasp: (at, t, hands) => {
      const { right } = hands
      right.share = 1
      right.x = at.x + osc(t, 4.1, 0.06)
      right.y = at.y - 0.16 + osc(t, 5.3, 0.05)
      right.z = at.z + osc(t + 0.4, 4.1, 0.06)
    },
  }),
  raise: held({ armRX: 0.3, armRY: -1.6, armRZ: 2.95, foreRX: 0.35, handRX: 1.1, armLX: 0.3, armLY: 1.6, armLZ: -2.95, foreLX: 0.35, handLX: 1.1, spineRX: 0.05, chestRX: 0.05, headRX: 0.42 }, {
    bear: (w, _t, b, at) => {
      b.dip += w * 0.03
      b.apart += w * 0.06
      fetch(w, b, at)
    },
    grasp: (at, _t, hands) => {
      const { right, left } = hands
      hands.flat = 1
      hands.turn = 2
      right.share = left.share = 1
      right.y = left.y = at.y
      right.z = left.z = at.z
      right.x = at.x + 0.15
      left.x = at.x - 0.15
    },
  }),
  hang: lively({ armRX: 0.2, armRY: -2.62, armRZ: 3.2, foreRX: 0.1, armLX: 0.2, armLY: 2.62, armLZ: -3.2, foreLX: 0.1, spineRX: 0.05, chestRX: 0.04, headRX: 0.3, footRX: -0.75, footLX: -0.8 }, (t, b) => {
    // Legs trail behind whatever carries them off.
    const trail = clamp(b.pace * 0.12, 0, 0.75) * (b.back ? -1 : 1)
    const sway = osc(t, 1.7, 0.09)
    to(C.hipX, 0)
    to(C.hipRX, -trail * 0.55 + sway * 0.4)
    to(C.hipRZ, osc(t, 1.3, 0.05))
    to(C.legRX, -trail - 0.05 + sway)
    to(C.shinRX, -0.18 - trail * 0.3)
    to(C.legLX, -trail - 0.2 + sway * 1.3)
    to(C.shinLX, -0.42 - trail * 0.3)
  }, {
    bear: (w, _t, b, at) => {
      b.skid = Math.max(b.skid, w)
      if (at) b.air += w * Math.max(0, at.y - 1.93)
    },
    grasp: (at, _t, { right, left }) => {
      right.share = left.share = 1
      right.y = left.y = at.y
      right.z = left.z = at.z
      right.x = at.x + 0.06
      left.x = at.x - 0.06
    },
  }),
  lean: {
    bear: (w, _t, b, at) => {
      if (!at) {
        b.brace += w * 0.17
        return
      }
      // Whoever is pulled along ploughs with the heels.
      const drawn = smoothstep(0.2, 0.7, b.pace)
      b.skid = Math.max(b.skid, w)
      b.brace += w * (0.06 + hangBack(at) * 0.75 + drawn * 0.14)
      b.dip += w * (0.02 + drawn * 0.16)
      b.apart += w * 0.05
    },
    draw: (t, b, at) => {
      if (at) {
        const drawn = smoothstep(0.2, 0.7, b.pace)
        roped.draw()
        to(C.hipRX, hangBack(at) + osc(t, 0.7, 0.018))
        add(C.footRX, drawn * 0.45)
        add(C.footLX, drawn * 0.5)
        return
      }
      const up = 1 - Math.max(b.seated, b.lying)
      folded.draw()
      to(C.hipRX, 0.17, up)
      to(C.spineRX, 0.03)
      to(C.headRX, -0.06)
      leg(true, -0.06, 0.36, hipNow(), -1.2, up)
      to(C.legRZ, 0.12, up)
    },
    grasp: (at, _t, { right, left }) => {
      right.share = left.share = 1
      right.y = left.y = at.y
      right.x = at.x + 0.045
      left.x = at.x - 0.045
      right.z = at.z - 0.05
      left.z = at.z + 0.05
    },
  },
  tiptoe: lively({ hipRX: -0.14, spineRX: -0.24, chestRX: -0.1, headRX: 0.28, armRX: 0.44, armRY: -0.25, armRZ: 1.3, foreRX: 2.1, handRX: -1.2, armLX: 0.44, armLY: 0.25, armLZ: -1.3, foreLX: 2.1, handLX: -1.2 }, (t, b) => {
    add(C.armRX, Math.cos(b.phase * Math.PI * 2) * 0.1)
    add(C.armLX, -Math.cos(b.phase * Math.PI * 2) * 0.1)
    add(C.headRY, osc(t, 0.9, 0.2))
  }, { once: 3, bear: (w, _t, b) => { b.toes = Math.max(b.toes, w); b.dip += w * 0.1; b.apart += w * 0.05 } }),
  hop: lively({ spineRX: -0.24, chestRX: -0.08, headRX: 0.05, armRX: 0.92, armRY: 0.96, armRZ: -0.04, foreRX: 0.35, armLX: -0.11, armLY: 1.19, foreLX: 0.95, legRX: 1.62, legRY: -0.3, legRZ: 0.12, shinRX: -2.1, footRX: 0.3 }, (t) => {
    to(C.armLZ, -1.35 - hopAt(t) * 0.3)
    add(C.hipRZ, osc(t, 5.5, 0.05))
  }, {
    once: 2.3,
    bear: (w, t, b) => {
      const h = hopAt(t)
      b.air += w * Math.max(0, h) * 0.13
      b.dip += w * (0.03 + Math.max(0, -h) * 0.09)
      b.shift -= w * 0.06
      b.toes += w * Math.max(0, h) * 0.8
      b.skid = Math.max(b.skid, w)
    },
  }),
  dance: {
    once: 4.2,
    bear: (w, t, b) => {
      const a = Math.sin(t * Math.PI * 2)
      b.shift -= w * a * 0.05
      b.dip += w * (0.03 + 0.05 * (1 - Math.abs(a)))
      b.air += w * 0.03 * Math.max(0, Math.abs(a) - 0.6)
    },
    draw: (t, b) => {
      const a = Math.sin(t * Math.PI * 2)
      const turn = Math.sin(t * Math.PI)
      const steps = (1 - 0.65 * smoothstep(0.05, 0.7, b.pace)) * (1 - Math.max(b.seated, b.lying))
      const right = Math.max(0, a) * steps
      const left = Math.max(0, -a) * steps
      const hip = hipNow()
      if (right > 0) leg(true, 0.16, 0.24, hip, -0.5, right)
      if (left > 0) leg(false, 0.16, 0.24, hip, -0.5, left)
      to(C.legRZ, 0.42, right)
      to(C.legLZ, -0.42, left)
      add(C.hipRZ, a * 0.1)
      add(C.spineRZ, -a * 0.14)
      add(C.chestRZ, -a * 0.08)
      to(C.chestRY, turn * 0.32)
      add(C.headRZ, a * 0.16)
      to(C.headRX, 0.1)
      // One arm flies up while the other sweeps out, and they change places.
      const up = 0.5 + 0.5 * turn
      to(C.armRX, 0.2)
      to(C.armRY, -1.3)
      to(C.armRZ, lerp(1.0, 2.4, up))
      to(C.foreRX, 0.95)
      to(C.armLX, 0.2)
      to(C.armLY, 1.3)
      to(C.armLZ, -lerp(2.4, 1.0, up))
      to(C.foreLX, 0.95)
    },
  },
  kick: {
    once: 2,
    bear: (w, _t, b) => { b.shift -= w * 0.05 * (1 - b.seated) },
    draw: (t, b) => {
      const a = Math.sin(t * 11)
      const sat = b.seated
      swimming.draw(sat)
      add(C.chestRX, osc(t, 19, 0.02) * sat)
      to(C.legRX, 1.52 + a * 0.24, sat)
      to(C.legLX, 1.52 - a * 0.24, sat)
      to(C.shinRX, -0.36 + a * 0.18, sat)
      to(C.shinLX, -0.36 - a * 0.18, sat)
      to(C.footRX, -0.55, sat)
      to(C.footLX, -0.55, sat)
      const swing = Math.sin(t * 5)
      const up = 1 - Math.max(sat, b.lying)
      to(C.legRX, 0.42 + swing * 0.75, up)
      to(C.legRZ, 0.2 + swing * 0.16, up)
      to(C.shinRX, -0.55 + swing * 0.5, up)
      to(C.footRX, -0.2, up)
      to(C.armRX, -swing * 0.5, up)
      to(C.armLX, swing * 0.6, up)
      to(C.armLZ, -0.5, up)
    },
  },
  footwave: {
    layer: true,
    once: 2.2,
    bear: (w, _t, b) => { b.shift -= w * 0.06 },
    draw: (t, b) => {
      const wag = osc(t, 8.5, 1)
      const up = 1 - b.seated
      to(C.legRX, lerp(1.62, 1.12, up))
      to(C.legRY, 0)
      to(C.legRZ, lerp(0.24, 0.5, up) + wag * 0.2)
      to(C.shinRX, -0.16)
      to(C.footRX, 0.3 + wag * 0.32)
      add(C.hipRX, 0.09 * up)
      add(C.spineRX, 0.05 * up)
      add(C.spineRZ, 0.12 * up)
    },
  },
  footfish: {
    layer: true,
    once: 2.8,
    bear: (w, _t, b) => {
      b.shift -= w * 0.06
      b.dip += w * 0.1
    },
    draw: (t, b, at) => {
      const hip = hipNow()
      const x = (at?.x ?? 0.5) + osc(t, 2.3, 0.1)
      const z = Math.min(-0.2, (at?.z ?? -0.46) + osc(t + 0.6, 2.3, 0.1))
      const y = Math.max(0, at?.y ?? 0.02) + 0.03 + Math.max(0, osc(t, 4.6, 0.04))
      const ahead = clamp(-z - 0.1, 0.1, 0.66)
      leg(true, ahead, y, hip, -0.55)
      to(C.legRY, 0)
      to(C.legRZ, clamp(Math.atan2(x - 0.095, Math.hypot(ahead, hip - y - 0.1)), -0.35, 0.75))
      to(C.headRX, -0.5, 1 - 0.6 * b.busy)
      add(C.headRY, -clamp(x, -0.5, 0.5) * 0.8)
      add(C.spineRZ, 0.08)
      add(C.hipRX, 0.08)
    },
  },
}

/** Seconds a gesture lasts when it is not held. */
export const lengthOf = (name: Gesture): number => DRAFTS[name].once ?? 2

/** How quickly a body takes it up, per second. */
export const rateOf = (name: Gesture): number => DRAFTS[name].rate ?? 8

/** Said with the head, the eyes or one foot alone, so it goes on top of whatever else is being done. */
export const layered = (name: Gesture): boolean => DRAFTS[name].layer === true

/** The head is busy with it. */
export const blind = (name: Gesture): boolean => DRAFTS[name].blind === true

/** Looks the same at all times, so nobody has to be drawn anew because of it. */
export const resting = (name: Gesture): boolean => DRAFTS[name].rests === true

/** Asks a gesture what it needs of the legs; before the body is put on them. */
export function bear(name: Gesture, w: number, t: number, b: Bearing, at: Spot | null): void {
  DRAFTS[name].bear?.(w, t, b, at)
}

/** Lays a gesture over a pose, by a weight between 0 and 1. */
export function draw(name: Gesture, p: Pose, w: number, t: number, b: Bearing, at: Spot | null): void {
  page = p
  weight = w
  DRAFTS[name].draw(t, b, at)
}

/** Where the hands belong when a gesture is about something. False when it leaves them to the pose. */
export function grasp(name: Gesture, at: Spot, t: number, hands: Grasp): boolean {
  hands.clear()
  const draft = DRAFTS[name]
  draft.grasp?.(at, t, hands)
  return draft.grasp !== undefined
}

export const GESTURES = Object.keys(DRAFTS) as Gesture[]

/** Lets the trunk go after the hands when a thing is out of reach of the arms alone. */
export function follow(p: Pose, hands: Grasp, w: number): void {
  const limb = hands.flat > 0 ? 0.48 : 0.53
  page = p
  // Each time the shoulders come nearer; three times is as near as they get.
  for (let k = 0; k < 3; k++) {
    const hips = p[C.hipRX] as number
    const spine = hips + (p[C.spineRX] as number)
    const chest = spine + (p[C.chestRX] as number)
    const x = p[C.hipX] as number
    const y = REST_HIP + (p[C.hipY] as number) + 0.11 * Math.cos(hips) + 0.19 * Math.cos(spine) + 0.175 * Math.cos(chest)
    const z = (p[C.hipZ] as number) + 0.11 * Math.sin(hips) + 0.19 * Math.sin(spine) + 0.175 * Math.sin(chest)
    let need = 0
    let ahead = 0
    let aside = 0
    for (let side = 1; side >= -1; side -= 2) {
      const hand = side > 0 ? hands.right : hands.left
      if (hand.share === 0) continue
      const dx = hand.x - x - side * 0.185
      const dy = hand.y - y
      const dz = hand.z - z
      const far = Math.hypot(dx, dy, dz)
      if (far - limb <= need) continue
      need = far - limb
      ahead = Math.max(0, -dz, -dy * 0.7) / far
      aside = dx / far
    }
    if (need === 0) return
    weight = w * Math.min(0.62, need / 0.3)
    add(C.spineRX, -0.5 * ahead)
    add(C.chestRX, -0.26 * ahead)
    add(C.headRX, 0.42 * ahead)
    add(C.spineRZ, -0.36 * aside)
    add(C.headRZ, 0.16 * aside)
  }
}
