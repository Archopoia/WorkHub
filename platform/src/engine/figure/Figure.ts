import * as THREE from 'three'
import { clamp, lerp, smoothstep } from '@/world/noise'
import { ink, inkGlobals } from '@/engine/render/InkMaterial'
import { cutFigure } from './cut'
import type { FigureLook } from './look'
import { ANKLE, createBones, JOINT_NAMES, JOINTS, SHIN, THIGH, type Bones } from './skeleton'
import { Strand } from './Strand'

export type FigureMode = 'ground' | 'air' | 'glide' | 'skiff' | 'sit'

/** Everything a body can say without words. */
export type Gesture =
  | 'wave' | 'point' | 'here' | 'sweep' | 'beckon' | 'halt' | 'whistle' | 'nod' | 'refuse' | 'shrug' | 'think' | 'listen'
  | 'give' | 'take' | 'pat' | 'drink' | 'carry' | 'work' | 'write' | 'spyglass' | 'kneel'
  | 'cheer' | 'clap' | 'bow' | 'crossed' | 'mourn' | 'sigh' | 'flinch'

/** What the body is told about the world; the figure decides how that looks. */
export interface FigureMotion {
  mode: FigureMode
  /** Horizontal speed, m/s. */
  speed: number
  /** World velocity, for cloth. */
  velocity: THREE.Vector3
  /** The body faces one way and goes the other. */
  back: boolean
  /** Radians per second, positive to the right. */
  turning: number
  /** Work against something heavy: 1 pushes with the whole body, -1 pulls. */
  strain: number
  /** Bends down for something near the ground, 0..1. */
  stoop: number
  /** Impact of the last landing, decays inside the figure. */
  landed: number
  /** Seat height above the feet, for sitting. */
  seat: number
}

/** Named animation channels; every pose fills a flat array so poses can be mixed. */
const CHANNELS = [
  'hipY', 'hipZ', 'hipRX', 'hipRY', 'hipRZ',
  'spineRX', 'spineRY', 'spineRZ',
  'chestRX', 'chestRY', 'chestRZ',
  'headRX', 'headRY', 'headRZ',
  'armRX', 'armRY', 'armRZ', 'foreRX', 'foreRY', 'handRX', 'handRZ',
  'armLX', 'armLY', 'armLZ', 'foreLX', 'foreLY', 'handLX', 'handLZ',
  'legRX', 'legRZ', 'shinRX', 'footRX',
  'legLX', 'legLZ', 'shinLX', 'footLX',
] as const
type Channel = (typeof CHANNELS)[number]
const C = Object.fromEntries(CHANNELS.map((n, i) => [n, i])) as Record<Channel, number>
const N = CHANNELS.length
type Pose = Float32Array

const REST_HIP = JOINTS.hips.at[1]
const HIP_TO_LEG = JOINTS.hips.at[1] - JOINTS.legR.at[1]
const MODES: FigureMode[] = ['ground', 'air', 'glide', 'skiff', 'sit']

interface ActiveGesture {
  name: Gesture
  /** Seconds since it began. */
  t: number
  weight: number
  /** Held until released, or played once. */
  hold: boolean
  leaving: boolean
}

const ONCE_LENGTH: Partial<Record<Gesture, number>> = {
  wave: 1.9, point: 1.8, here: 1.7, sweep: 2.1, halt: 1.6, whistle: 1.1, nod: 1.1, refuse: 1.3, give: 1.5, take: 1.2, pat: 1.6, drink: 1.8,
  cheer: 1.8, clap: 1.7, shrug: 1.4, bow: 1.7, beckon: 1.6, sigh: 2, flinch: 0.9, listen: 2.2,
}

/** Said with the head alone, so the arms can go on with what they do. */
const HEAD_ONLY: ReadonlySet<Gesture> = new Set<Gesture>(['nod', 'refuse'])

/** A person: one skinned mesh, animated from formulas instead of clips. */
export class Figure {
  readonly object = new THREE.Group()
  readonly bones: Bones
  mesh: THREE.SkinnedMesh
  readonly motion: FigureMotion = { mode: 'ground', speed: 0, velocity: new THREE.Vector3(), back: false, turning: 0, strain: 0, stoop: 0, landed: 0, seat: 0.45 }
  /** World point the person looks at, or null to look ahead. */
  gaze: THREE.Vector3 | null = null
  talking = false
  /** Raised (1) or worried (-1) brows. */
  mood = 0
  /** World targets for the hands; null leaves them to the animation. `firm` 1 closes the hands on it, less only stretches towards it. */
  readonly reach: { right: THREE.Vector3 | null; left: THREE.Vector3 | null; firm: number } = { right: null, left: null, firm: 1 }
  /** Ground height under a world point; lets feet follow slopes. */
  ground: ((x: number, z: number) => number) | null = null

  private readonly skeleton: THREE.Skeleton
  private readonly strands: Strand[] = []
  private readonly weights: Record<FigureMode, number> = { ground: 1, air: 0, glide: 0, skiff: 0, sit: 0 }
  private readonly out: Pose = new Float32Array(N)
  private readonly scratch: Pose = new Float32Array(N)
  private readonly gestures: ActiveGesture[] = []
  private phase = 0
  private time: number
  private readonly seed: number
  private squash = 0
  private blink = 2
  private headYaw = 0
  private headPitch = 0
  private reachR = 0
  private reachL = 0
  private readonly heldR = new THREE.Vector3()
  private readonly heldL = new THREE.Vector3()
  private lean = 0
  private strain = 0
  private stoop = 0
  private readonly air = new THREE.Vector3()
  private look: FigureLook

  constructor(look: FigureLook, seed = 1) {
    this.look = look
    this.seed = seed * 1.618
    this.time = seed * 3.7
    this.bones = createBones()
    this.bones.root.updateMatrixWorld(true)
    this.skeleton = new THREE.Skeleton(JOINT_NAMES.map((n) => this.bones[n]))
    this.mesh = this.sew(look)
    this.object.add(this.mesh)
    this.object.scale.setScalar(look.size)
    this.dressStrands()
  }

  /** Changes clothes without changing the body. */
  wear(look: FigureLook): void {
    this.look = look
    this.object.remove(this.mesh)
    this.mesh.geometry.dispose()
    this.mesh = this.sew(look)
    this.object.add(this.mesh)
    this.object.scale.setScalar(look.size)
    this.dressStrands()
  }

  get wearing(): FigureLook {
    return this.look
  }

  place(position: THREE.Vector3, yaw: number): void {
    this.object.position.copy(position)
    this.object.rotation.y = -yaw
  }

  /** Forget cloth motion after a teleport. */
  settle(): void {
    for (const s of this.strands) s.reset()
  }

  gesture(name: Gesture, hold = false): void {
    if (!HEAD_ONLY.has(name)) for (const g of this.gestures) if (g.name !== name && !HEAD_ONLY.has(g.name)) g.leaving = true
    const known = this.gestures.find((g) => g.name === name)
    if (known) {
      known.leaving = false
      known.hold = hold
      if (!hold) known.t = 0
      return
    }
    this.gestures.push({ name, t: 0, weight: 0, hold, leaving: false })
  }

  release(name?: Gesture): void {
    for (const g of this.gestures) if (!name || g.name === name) g.leaving = true
  }

  /** World position a little above the head: where speech balloons point. */
  crown(out: THREE.Vector3): THREE.Vector3 {
    this.bones.head.getWorldPosition(out)
    out.y += 0.34 * this.look.size
    return out
  }

  update(dt: number): void {
    this.time += dt
    const m = this.motion
    for (const mode of MODES) this.weights[mode] = approach(this.weights[mode], m.mode === mode ? 1 : 0, mode === 'air' ? 9 : 7, dt)
    let total = 0
    for (const mode of MODES) total += this.weights[mode]
    this.out.fill(0)
    for (const mode of MODES) {
      const w = this.weights[mode] / total
      if (w < 0.004) continue
      this.scratch.fill(0)
      if (mode === 'ground') this.poseGround(this.scratch, dt)
      else if (mode === 'air') this.poseAir(this.scratch)
      else if (mode === 'glide') this.poseGlide(this.scratch)
      else if (mode === 'skiff') this.poseSkiff(this.scratch)
      else this.poseSit(this.scratch)
      for (let i = 0; i < N; i++) this.out[i] = (this.out[i] as number) + (this.scratch[i] as number) * w
    }
    this.applyGestures(dt)
    this.applyGaze(dt)
    this.write()
    this.applyReach(dt)
    this.applyFace(dt)
    this.applyCloth(dt)
  }

  dispose(): void {
    this.mesh.geometry.dispose()
    this.skeleton.dispose()
  }

  private sew(look: FigureLook): THREE.SkinnedMesh {
    const mesh = new THREE.SkinnedMesh(cutFigure(look), ink({ vertexColors: true, pattern: 'cloth', scale: 0.115, local: true, side: THREE.DoubleSide, hatch: 0.8 }))
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.add(this.bones.root)
    mesh.bind(this.skeleton, new THREE.Matrix4())
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.05, 0), 2.1)
    return mesh
  }

  private dressStrands(): void {
    this.strands.length = 0
    if (this.look.cape) this.strands.push(new Strand(this.bones, { joints: ['cape1', 'cape2', 'cape3', 'cape4'], tail: 0.17, drag: 0.042, stiffness: 2.2, gravity: 9, clearance: 0.05 }))
    if (this.look.scarf) this.strands.push(new Strand(this.bones, { joints: ['scarf1', 'scarf2', 'scarf3', 'scarf4'], tail: 0.17, drag: 0.075, stiffness: 1.1, gravity: 7, clearance: 0.06 }))
    this.strands.push(new Strand(this.bones, { joints: ['tip'], tail: 0.3, drag: 0.02, stiffness: 14, gravity: 0, clearance: -1 }))
  }

  // ---------------------------------------------------------------- poses

  private poseGround(p: Pose, dt: number): void {
    const v = this.motion.speed / this.look.size
    const go = smoothstep(0.05, 0.7, v)
    const run = smoothstep(4, 5.8, v)
    const cadence = lerp(0.62 + 0.29 * v, 0.95 + 0.17 * v, run)
    this.phase = (this.phase + dt * cadence * go * (this.motion.back ? -1 : 1) + 1) % 1
    const duty = lerp(lerp(0.62, 0.5, smoothstep(1.2, 3.4, v)), 0.32, run)
    const half = Math.min(0.62, (v * duty) / Math.max(0.3, cadence) / 2)
    const lift = lerp(0.05 + 0.03 * v, 0.24, run)
    const breath = Math.sin(this.time * 1.55)
    const sway = Math.sin(this.time * 0.43 + this.seed)

    this.strain = approach(this.strain, this.motion.strain, 7, dt)
    this.stoop = approach(this.stoop, this.motion.stoop, 11, dt)
    const push = Math.max(0, this.strain)
    const pull = Math.max(0, -this.strain)
    const { stoop } = this
    // Feet go in front of the body to pull and stay behind it to push.
    const brace = pull * 0.17 - push * 0.24
    const stand = REST_HIP - 0.012 - run * 0.03 - this.squash * 0.26 - pull * 0.09 - push * 0.06 - stoop * 0.4
    const right = this.footTarget(this.phase, duty, half, lift, run, go)
    const left = this.footTarget((this.phase + 0.5) % 1, duty, half, lift, run, go)
    const spread = Math.max(pull, push) * 0.1 * (1 - go) + stoop * 0.07
    right.x += brace + spread
    left.x += brace - spread
    const slopeR = this.groundOffset(right.x, 0.095)
    const slopeL = this.groundOffset(left.x, -0.095)
    let hip = stand
    for (const [f, off] of [[right, slopeR], [left, slopeL]] as const) {
      if (f.stance < 0.5) continue
      const reach = THIGH + SHIN - 0.012
      hip = Math.min(hip, off + f.y + ANKLE + Math.sqrt(Math.max(0.05, reach * reach - f.x * f.x)) + HIP_TO_LEG)
    }
    hip += run * go * 0.035 * Math.sin(this.phase * Math.PI * 4 + 1.1) + breath * 0.003 * (1 - go)
    p[C.hipY] = hip - REST_HIP
    p[C.hipZ] = 0
    this.leg(p, 'R', right.x, right.y + slopeR, hip, right.pitch)
    this.leg(p, 'L', left.x, left.y + slopeL, hip, left.pitch)
    p[C.legRZ] = 0.03
    p[C.legLZ] = -0.03

    const cycle = this.phase * Math.PI * 2
    const swing = Math.cos(cycle) * go
    const amp = lerp(0.18 + 0.12 * v, 0.95, run)
    this.lean = lerp(this.lean, clamp(this.motion.turning, -3, 3), 1 - Math.exp(-6 * dt))
    const tilt = this.lean * 0.05 * smoothstep(1, 6, v)
    p[C.hipRX] = -0.05 * go - 0.12 * run + pull * 0.3 - push * 0.44 - stoop * 0.5
    p[C.hipRY] = swing * lerp(0.13, 0.2, run)
    p[C.hipRZ] = Math.sin(cycle) * 0.035 * go - tilt + sway * 0.012 * (1 - go)
    p[C.spineRX] = -0.03 * go - 0.08 * run - this.squash * 0.5 - pull * 0.12 - stoop * 0.5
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

  /** Foot path relative to the body: x forward, y up from flat ground. */
  private footTarget(phase: number, duty: number, half: number, lift: number, run: number, go: number): { x: number; y: number; pitch: number; stance: number } {
    if (phase < duty) {
      const u = phase / duty
      const x = lerp(half, -half, u)
      const heel = smoothstep(0.62, 1, u)
      return { x, y: heel * 0.055 * go, pitch: (0.22 * (1 - smoothstep(0, 0.22, u)) - heel * 0.62) * go, stance: 1 }
    }
    const s = (phase - duty) / (1 - duty)
    const e = s * s * (3 - 2 * s)
    const x = lerp(-half, half, e)
    const y = (Math.sin(Math.PI * Math.pow(s, lerp(0.85, 0.62, run))) * lift + (1 - s) * 0.055) * go
    const pitch = (lerp(-0.62, 0.25, smoothstep(0.1, 0.85, s)) - run * 0.45 * Math.sin(Math.PI * s)) * go
    return { x, y, pitch, stance: 0 }
  }

  private groundOffset(forward: number, side: number): number {
    if (!this.ground) return 0
    const o = this.object
    const s = this.look.size
    const yaw = -o.rotation.y
    const fx = Math.sin(yaw)
    const fz = -Math.cos(yaw)
    const x = o.position.x + (fx * forward - fz * side) * s
    const z = o.position.z + (fz * forward + fx * side) * s
    return clamp((this.ground(x, z) - o.position.y) / s, -0.42, 0.42)
  }

  /** Two-bone solution in the walking plane. */
  private leg(p: Pose, side: 'R' | 'L', forward: number, up: number, hip: number, pitch: number): void {
    const drop = hip - HIP_TO_LEG - (up + ANKLE)
    const d = clamp(Math.hypot(forward, drop), 0.22, THIGH + SHIN - 0.004)
    const knee = Math.PI - Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN), -1, 1))
    const aim = Math.atan2(forward, drop)
    const thigh = aim + Math.acos(clamp((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d), -1, 1))
    p[C[`leg${side}X`]] = thigh
    p[C[`shin${side}X`]] = -knee
    p[C[`foot${side}X`]] = knee - thigh + pitch
  }

  private poseAir(p: Pose): void {
    const rise = clamp(this.motion.velocity.y / 6, -1, 1)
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

  private poseGlide(p: Pose): void {
    const s = Math.sin(this.time * 2.1)
    p[C.hipRX] = -0.62
    p[C.hipRZ] = -clamp(this.motion.turning, -2, 2) * 0.16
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

  private poseSkiff(p: Pose): void {
    const hum = Math.sin(this.time * 13) * 0.004 * smoothstep(4, 18, this.motion.speed)
    const crouch = 0.13 + this.squash * 0.3 + smoothstep(10, 26, this.motion.speed) * 0.07
    const hip = REST_HIP - crouch + hum
    p[C.hipY] = hip - REST_HIP
    this.leg(p, 'R', 0.2, 0, hip, 0)
    this.leg(p, 'L', -0.26, 0, hip, 0)
    p[C.legRZ] = 0.1
    p[C.legLZ] = -0.12
    const turn = clamp(this.motion.turning, -2.4, 2.4)
    p[C.hipRX] = -0.16 - smoothstep(8, 26, this.motion.speed) * 0.12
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

  private poseSit(p: Pose): void {
    const breath = Math.sin(this.time * 1.4 + this.seed)
    p[C.hipY] = this.motion.seat + 0.08 - REST_HIP
    p[C.legRX] = 1.42
    p[C.legLX] = 1.36
    p[C.legRZ] = 0.14
    p[C.legLZ] = -0.14
    p[C.shinRX] = -1.36
    p[C.shinLX] = -1.44
    p[C.footRX] = -0.04
    p[C.footLX] = 0.06
    p[C.spineRX] = -0.07 + breath * 0.012
    p[C.chestRX] = breath * 0.01
    p[C.armRX] = 0.52
    p[C.armLX] = 0.5
    p[C.armRZ] = 0.1
    p[C.armLZ] = -0.1
    p[C.foreRX] = 0.92
    p[C.foreLX] = 0.95
  }

  // ---------------------------------------------------------------- overlays

  private applyGestures(dt: number): void {
    for (let i = this.gestures.length - 1; i >= 0; i--) {
      const g = this.gestures[i] as ActiveGesture
      g.t += dt
      const length = ONCE_LENGTH[g.name] ?? 2
      if (!g.hold && g.t > length - 0.35) g.leaving = true
      g.weight = approach(g.weight, g.leaving ? 0 : 1, g.leaving ? 6 : 8, dt)
      if (g.leaving && g.weight < 0.01) {
        this.gestures.splice(i, 1)
        continue
      }
      this.gesturePose(g)
    }
  }

  private mix(channel: Channel, value: number, w: number): void {
    const i = C[channel]
    this.out[i] = lerp(this.out[i] as number, value, w)
  }

  private gesturePose({ name, t, weight: w }: ActiveGesture): void {
    const set = (values: Partial<Record<Channel, number>>, k = w): void => {
      for (const [c, v] of Object.entries(values) as Array<[Channel, number]>) this.mix(c, v, k)
    }
    const osc = (f: number, a: number): number => Math.sin(t * f) * a
    switch (name) {
      case 'wave':
        set({ armRX: 0.25, armRZ: 2.35, foreRX: 0.55 + osc(11, 0.35), foreRY: 0.4, handRZ: osc(11, 0.25), chestRZ: 0.05 })
        break
      case 'point':
        set({ armRX: 1.52, armRZ: 0.06, foreRX: 0.05, handRX: 0, chestRY: -0.22, headRY: -0.05 })
        break
      case 'give':
        set({ armRX: 1.05, armRZ: 0.02, foreRX: 0.45, handRX: 0.35, armLX: 0.85, armLZ: -0.05, foreLX: 0.7, spineRX: -0.14 })
        break
      case 'think':
        set({ armRX: 0.72, armRZ: -0.28, foreRX: 2.12, handRX: 0.2, armLX: 0.55, armLZ: 0.32, foreLX: 1.45, headRX: -0.1 + osc(0.9, 0.03), headRZ: 0.08 })
        break
      case 'crossed':
        set({ armRX: 0.52, armRZ: -0.3, foreRX: 1.62, foreRY: 0.35, armLX: 0.62, armLZ: 0.32, foreLX: 1.55, foreLY: -0.35, spineRX: 0.04 })
        break
      case 'cheer':
        set({ armRX: 0.2, armRZ: 2.6 + osc(9, 0.15), foreRX: 0.35, armLX: 0.2, armLZ: -2.6 - osc(9, 0.15), foreLX: 0.35, headRX: 0.2, hipY: Math.abs(osc(9, 0.05)) - 0.02 })
        break
      case 'shrug':
        set({ armRX: 0.35, armRZ: 0.42, foreRX: 1.35, foreRY: -0.8, handRX: -0.5, armLX: 0.35, armLZ: -0.42, foreLX: 1.35, foreLY: 0.8, handLX: -0.5, headRZ: 0.14 })
        break
      case 'carry':
        set({ armRX: 0.72, armRZ: 0.02, foreRX: 1.02, armLX: 0.72, armLZ: -0.02, foreLX: 1.02, spineRX: 0.05 })
        break
      case 'work':
        set({ armRX: 0.95 + osc(5.2, 0.22), armRZ: 0.1, foreRX: 0.75 - osc(5.2, 0.3), armLX: 0.85, armLZ: -0.1, foreLX: 0.8, spineRX: -0.24, headRX: -0.1 })
        break
      case 'spyglass':
        set({ armRX: 1.28, armRZ: 0.12, foreRX: 1.72, armLX: 1.42, armLZ: 0.12, foreLX: 0.95, headRX: 0.02, spineRX: 0.03 })
        break
      case 'kneel': {
        const hip = 0.5
        this.mix('hipY', hip - REST_HIP, w)
        set({ legRX: 1.42, shinRX: -1.55, footRX: 0.12, legLX: -0.12, shinLX: -1.5, footLX: -0.35, spineRX: -0.2, armRX: 0.75, foreRX: 0.6, armLX: 0.6, foreLX: 0.75, headRX: -0.16 })
        break
      }
      case 'bow':
        set({ spineRX: -0.42 * Math.sin(Math.min(1, t / 1.5) * Math.PI), chestRX: -0.25 * Math.sin(Math.min(1, t / 1.5) * Math.PI), headRX: -0.15, armRX: 0.72, armRZ: -0.35, foreRX: 1.65 })
        break
      case 'beckon':
        set({ armRX: 1.35, armRZ: 0.2, foreRX: 0.65 + osc(8, 0.5), handRX: osc(8, 0.4) })
        break
      case 'here':
        set({ armRX: 0.78 + osc(7, 0.07), armRZ: 0.08, foreRX: 0.12, handRX: -0.1, headRX: -0.22, spineRX: -0.1 })
        break
      case 'sweep': {
        const across = Math.sin(clamp(t / 1.7, 0, 1) * Math.PI - Math.PI / 2)
        set({ armRX: 1.42, armRZ: 0.1 + across * 0.75, foreRX: 0.12, handRX: -0.15, chestRY: -across * 0.32, headRY: -across * 0.4 })
        break
      }
      case 'halt':
        set({ armRX: 1.38, armRZ: 0.05, foreRX: 0.22, handRX: 1.25, spineRX: 0.05 })
        break
      case 'whistle':
        set({ armRX: 0.86, armRZ: -0.22, foreRX: 2.2, handRX: 0.15, chestRX: 0.1, headRX: 0.14 })
        break
      case 'nod':
        set({ headRX: -0.12 + osc(11, 0.24) })
        break
      case 'refuse':
        set({ headRY: osc(10, 0.45), headRX: -0.08 })
        break
      case 'listen':
        set({ armRX: 0.95, armRZ: 0.35, foreRX: 2.15, headRZ: -0.22, headRY: 0.3 })
        break
      case 'take':
        set({ armRX: 1.12, armRZ: 0.04, foreRX: 0.3, handRX: -0.4, spineRX: -0.1 })
        break
      case 'pat':
        set({ armRX: 0.92 + osc(9, 0.12), armRZ: 0.05, foreRX: 0.35 - osc(9, 0.12), handRX: -0.3, spineRX: -0.16, headRX: -0.24 })
        break
      case 'drink':
        set({ armRX: 0.88, armRZ: -0.2, foreRX: 2.05, armLX: 0.88, armLZ: 0.2, foreLX: 2.05, headRX: 0.3 * smoothstep(0.3, 0.9, t) })
        break
      case 'clap':
        set({ armRX: 0.85, armRZ: -0.12 + osc(17, 0.12), foreRX: 1.15, armLX: 0.85, armLZ: 0.12 - osc(17, 0.12), foreLX: 1.15, headRX: 0.08 })
        break
      case 'sigh':
        set({ headRX: -0.34, chestRX: 0.12 * Math.sin(clamp(t / 0.9, 0, 1) * Math.PI) - 0.1, spineRX: -0.12 })
        break
      case 'flinch':
        set({ armRX: 0.9, armRZ: 0.35, foreRX: 1.7, armLX: 0.9, armLZ: -0.35, foreLX: 1.7, spineRX: 0.24, headRX: 0.1, hipY: -0.07 })
        break
      case 'write':
        set({ armLX: 0.62, armLZ: 0.05, foreLX: 1.32, armRX: 0.68, armRZ: -0.12, foreRX: 1.38 + osc(9, 0.06), handRZ: osc(13, 0.12), headRX: -0.36, spineRX: -0.05 })
        break
      case 'mourn':
        set({ headRX: -0.48, spineRX: -0.16, chestRX: -0.12, armRX: 0.3, armLX: 0.3, foreRX: 0.7, foreLX: 0.7, armRZ: -0.1, armLZ: 0.1 })
        break
    }
  }

  private applyGaze(dt: number): void {
    let yaw = 0
    let pitch = 0
    if (this.gaze) {
      const o = this.object
      const dx = this.gaze.x - o.position.x
      const dz = this.gaze.z - o.position.z
      const dy = this.gaze.y - (o.position.y + 1.66 * this.look.size)
      const body = -o.rotation.y
      let a = Math.atan2(dx, -dz) - body
      a = Math.atan2(Math.sin(a), Math.cos(a))
      if (Math.abs(a) < 2.2) {
        yaw = clamp(a, -1.15, 1.15)
        pitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.6, 0.6)
      }
    } else if (this.motion.mode === 'ground' && this.motion.speed < 0.2) {
      const g = Math.sin(this.time * 0.31 + this.seed * 2) + Math.sin(this.time * 0.17 + this.seed)
      yaw = smoothstep(0.7, 1.4, Math.abs(g)) * Math.sign(g) * 0.42
    }
    this.headYaw = approach(this.headYaw, yaw, 5, dt)
    this.headPitch = approach(this.headPitch, pitch, 5, dt)
    const i = C.headRY
    this.out[i] = (this.out[i] as number) - this.headYaw * 0.68
    this.out[C.chestRY] = (this.out[C.chestRY] as number) - this.headYaw * 0.24
    this.out[C.headRX] = (this.out[C.headRX] as number) + this.headPitch * 0.8
    if (this.talking) {
      const n = Math.sin(this.time * 5.3 + this.seed) * Math.sin(this.time * 1.7)
      this.out[C.headRX] = (this.out[C.headRX] as number) + n * 0.055
      this.out[C.headRZ] = (this.out[C.headRZ] as number) + Math.sin(this.time * 2.3 + this.seed) * 0.03
      if (this.gestures.length === 0) {
        const g = 0.5 + 0.5 * Math.sin(this.time * 1.9 + this.seed)
        this.out[C.foreRX] = (this.out[C.foreRX] as number) + 0.75 * g
        this.out[C.armRX] = (this.out[C.armRX] as number) + 0.22 * g
        this.out[C.foreRY] = (this.out[C.foreRY] as number) - 0.4 * g
      }
    }
  }

  private write(): void {
    const b = this.bones
    const o = this.out
    const v = (c: Channel): number => o[C[c]] as number
    this.squash = Math.max(this.squash, clamp((this.motion.landed - 3) / 9, 0, 1))
    this.motion.landed = 0
    b.hips.position.set(0, REST_HIP + v('hipY'), v('hipZ'))
    b.hips.rotation.set(v('hipRX'), v('hipRY'), v('hipRZ'))
    b.spine.rotation.set(v('spineRX'), v('spineRY'), v('spineRZ'))
    b.chest.rotation.set(v('chestRX'), v('chestRY'), v('chestRZ'))
    b.neck.rotation.set(v('headRX') * 0.4, v('headRY') * 0.4, v('headRZ') * 0.4)
    b.head.rotation.set(v('headRX') * 0.6, v('headRY') * 0.6, v('headRZ') * 0.6)
    b.armR.rotation.set(v('armRX'), v('armRY'), v('armRZ'), 'ZXY')
    b.armL.rotation.set(v('armLX'), v('armLY'), v('armLZ'), 'ZXY')
    b.foreR.rotation.set(v('foreRX'), v('foreRY'), 0)
    b.foreL.rotation.set(v('foreLX'), v('foreLY'), 0)
    b.handR.rotation.set(v('handRX'), 0, v('handRZ'))
    b.handL.rotation.set(v('handLX'), 0, v('handLZ'))
    // Legs stay in world pitch: undo the tilt of the hips.
    const tilt = v('hipRX')
    b.legR.rotation.set(v('legRX') - tilt, -v('hipRY') * 0.8, v('legRZ'))
    b.legL.rotation.set(v('legLX') - tilt, -v('hipRY') * 0.8, v('legLZ'))
    b.shinR.rotation.set(v('shinRX'), 0, 0)
    b.shinL.rotation.set(v('shinLX'), 0, 0)
    b.footR.rotation.set(v('footRX'), 0, 0)
    b.footL.rotation.set(v('footLX'), 0, 0)
    // Cloth is pushed by whichever thigh is further out.
    const r = v('legRX') - tilt
    const l = v('legLX') - tilt
    b.skirtF.rotation.x = Math.max(0, r, l) * 0.82
    b.skirtB.rotation.x = Math.min(0, r + v('shinRX') * 0.35, l + v('shinLX') * 0.35) * 0.82
    b.skirtR.rotation.z = 0.04 + Math.max(0, v('legRZ')) * 0.8
    b.skirtL.rotation.z = -0.04 + Math.min(0, v('legLZ')) * 0.8
    b.skirtR.rotation.x = r * 0.4
    b.skirtL.rotation.x = l * 0.4
  }

  private applyReach(dt: number): void {
    const { right, left, firm } = this.reach
    if (right) this.heldR.copy(right)
    if (left) this.heldL.copy(left)
    this.reachR = approach(this.reachR, right ? firm : 0, 10, dt)
    this.reachL = approach(this.reachL, left ? firm : 0, 10, dt)
    if (this.reachR > 0.01) this.solveArm('R', this.heldR, this.reachR)
    if (this.reachL > 0.01) this.solveArm('L', this.heldL, this.reachL)
  }

  private solveArm(side: 'R' | 'L', target: THREE.Vector3, w: number): void {
    const arm = this.bones[`arm${side}`]
    const fore = this.bones[`fore${side}`]
    const parent = arm.parent as THREE.Object3D
    parent.updateWorldMatrix(true, false)
    const local = target.clone().applyMatrix4(parent.matrixWorld.clone().invert()).sub(arm.position)
    const a = 0.27
    const b = 0.3
    const d = clamp(local.length(), 0.12, a + b - 0.004)
    const bend = Math.PI - Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1))
    const hand = new THREE.Vector3(0, -a - b * Math.cos(bend), -b * Math.sin(bend)).normalize()
    const dir = local.normalize()
    const q = new THREE.Quaternion().setFromUnitVectors(hand, dir)
    // Swing the elbow down and outwards around the shoulder-hand line.
    const elbow = new THREE.Vector3(0, -a, 0).applyQuaternion(q)
    const hint = new THREE.Vector3(side === 'R' ? 0.55 : -0.55, -1, 0.35)
    const flat = (v: THREE.Vector3): THREE.Vector3 => v.addScaledVector(dir, -v.dot(dir)).normalize()
    const e = flat(elbow)
    const h = flat(hint)
    const angle = Math.atan2(new THREE.Vector3().crossVectors(e, h).dot(dir), clamp(e.dot(h), -1, 1))
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(dir, angle))
    arm.quaternion.slerp(q, w)
    fore.quaternion.slerp(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), bend), w)
  }

  private applyFace(dt: number): void {
    this.squash = approach(this.squash, 0, 5, dt)
    this.blink -= dt
    if (this.blink < -0.13) this.blink = 1.6 + ((Math.sin(this.time * 91.7 + this.seed) + 1) / 2) * 3.4
    this.bones.eyes.scale.y = this.blink < 0 ? 0.12 : 1
    this.bones.brows.position.y = JOINTS.brows.at[1] - JOINTS.head.at[1] + this.mood * 0.009
    const open = this.talking ? 1 + Math.max(0, Math.sin(this.time * 17 + this.seed) * Math.sin(this.time * 6.1)) * 4.6 : 1
    this.bones.mouth.scale.set(this.talking ? 0.82 : 1, open, 1)
  }

  private applyCloth(dt: number): void {
    const wind = inkGlobals.uWind.value
    const gust = 1.1 + 0.6 * Math.sin(this.time * 0.7 + this.seed)
    this.air.set(wind.x * gust, 0, wind.y * gust).sub(this.motion.velocity)
    this.object.updateMatrixWorld(true)
    for (const s of this.strands) s.update(dt, this.air, this.time, this.seed)
  }
}

function approach(from: number, to: number, rate: number, dt: number): number {
  return from + (to - from) * (1 - Math.exp(-rate * dt))
}
