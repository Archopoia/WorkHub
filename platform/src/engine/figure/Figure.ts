import * as THREE from 'three'
import { clamp, lerp, smoothstep } from '@/world/noise'
import { ink, inkGlobals } from '@/engine/render/InkMaterial'
import { cutFigure } from './cut'
import type { FigureLook } from './look'
import {
  bear, Bearing, blind, C, draw, foldKnees, follow, Grasp, grasp, layered, lengthOf, newPose, poseAir, poseFeet, poseGlide, poseLie, poseSeat, poseSkiff,
  rateOf, REST_HIP, type Gesture, type Pose, type Spot,
} from './poses'
import { createBones, JOINT_NAMES, JOINTS, type Bones } from './skeleton'
import { Strand } from './Strand'

export type { Gesture } from './poses'

export type FigureMode = 'ground' | 'air' | 'glide' | 'skiff' | 'sit' | 'lie'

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
  /** Height above the feet of what they sit or lie on. Near 0 is the ground, from about 0.55 the legs dangle. */
  seat: number
}

/** What a gesture is about: a point in the world that may move while the gesture lasts, and half the thickness of the thing there, in metres. */
export interface About {
  at: THREE.Vector3
  radius?: number
}

const MODES: FigureMode[] = ['ground', 'air', 'glide', 'skiff', 'sit', 'lie']

interface ActiveGesture {
  name: Gesture
  /** Seconds since it began. */
  t: number
  weight: number
  /** Held until released, or played once. */
  hold: boolean
  leaving: boolean
  about: About | null
  /** The same thing seen from the body. */
  spot: Spot
}

/** From the shoulder to the elbow, to the wrist, and on to the middle of the palm. */
const UPPER = 0.27
const LOWER = 0.25
const PALM = 0.05
/** Half the thickness of a hand that lies flat on something. */
const THICK = 0.024

/** What is left in front of a garment that lies over the knees. */
const HEMS: Record<FigureLook['garment'], number> = { robe: 0.62, coat: 0.86, tunic: 1, poncho: 1 }

// Reused for every body and every picture, so that nobody leaves litter behind.
const M = new THREE.Matrix4()
const Q = new THREE.Quaternion()
const Q2 = new THREE.Quaternion()
const LOCAL = new THREE.Vector3()
const HAND = new THREE.Vector3()
const ELBOW = new THREE.Vector3()
const HINT = new THREE.Vector3()
const AXIS = new THREE.Vector3()
const PALMS = new THREE.Vector3()
const FINGERS = new THREE.Vector3()
const AIM = new THREE.Vector3()
const X = new THREE.Vector3(1, 0, 0)
const hands = new Grasp()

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
  private readonly weights: Record<FigureMode, number> = { ground: 1, air: 0, glide: 0, skiff: 0, sit: 0, lie: 0 }
  private readonly bearing = new Bearing()
  private readonly out: Pose = newPose()
  private readonly scratch: Pose = newPose()
  private readonly gestures: ActiveGesture[] = []
  private time: number
  private readonly seed: number
  private squash = 0
  private stoop = 0
  private blink = 2
  private headYaw = 0
  private headPitch = 0
  private reachR = 0
  private reachL = 0
  private readonly heldR = new THREE.Vector3()
  private readonly heldL = new THREE.Vector3()
  private readonly air = new THREE.Vector3()
  private look: FigureLook

  constructor(look: FigureLook, seed = 1) {
    this.look = look
    this.seed = seed * 1.618
    this.time = seed * 3.7
    this.bearing.seed = this.seed
    this.bearing.knees = Math.sin(seed * 5.1) > 0.2 ? 1 : 0
    this.bearing.slope = (forward, side) => this.groundOffset(forward, side)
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

  /**
   * Does something, once or until it is released. With `about` it is done to a thing in the world and the hands
   * close on it. A gesture takes the place of the one before; nod, refuse, sleep, footwave and footfish go on top.
   */
  gesture(name: Gesture, hold = false, about: About | null = null): void {
    if (!layered(name)) for (const g of this.gestures) if (g.name !== name && !layered(g.name)) g.leaving = true
    const known = this.gestures.find((g) => g.name === name)
    if (known) {
      known.leaving = false
      known.hold = hold
      known.about = about
      if (!hold) known.t = 0
      return
    }
    this.gestures.push({ name, t: 0, weight: 0, hold, leaving: false, about, spot: { x: 0, y: 0, z: 0, radius: 0 } })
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

  /** World position of the middle of a palm, as it was drawn last. */
  hand(side: 'right' | 'left', out: THREE.Vector3): THREE.Vector3 {
    return out.set(0, -PALM, 0).applyMatrix4((side === 'right' ? this.bones.handR : this.bones.handL).matrixWorld)
  }

  /** World position of the lips, as they were drawn last. */
  mouth(out: THREE.Vector3): THREE.Vector3 {
    return out.setFromMatrixPosition(this.bones.mouth.matrixWorld)
  }

  update(dt: number): void {
    this.time += dt
    const { motion: m, weights, bearing: b, out, scratch } = this
    let total = 0
    for (const mode of MODES) total += weights[mode] = approach(weights[mode], m.mode === mode ? 1 : 0, mode === 'air' ? 9 : 7, dt)
    b.settle()
    b.time = this.time
    b.pace = m.speed / this.look.size
    b.back = m.back
    b.rise = m.velocity.y
    b.seat = m.seat / this.look.size
    b.squash = this.squash
    b.strain = approach(b.strain, m.strain, 7, dt)
    b.stoop = this.stoop = approach(this.stoop, m.stoop, 11, dt)
    b.turning = lerp(b.turning, clamp(m.turning, -3, 3), 1 - Math.exp(-6 * dt))
    b.seated = weights.sit / total
    b.lying = weights.lie / total
    this.readGestures(dt)
    b.stride(dt)
    out.fill(0)
    for (const mode of MODES) {
      const w = weights[mode] / total
      if (w < 0.004) continue
      scratch.fill(0)
      if (mode === 'ground') poseFeet(scratch, b)
      else if (mode === 'air') poseAir(scratch, b)
      else if (mode === 'glide') poseGlide(scratch, b, m.turning)
      else if (mode === 'skiff') poseSkiff(scratch, b, m.speed, m.turning)
      else if (mode === 'sit') poseSeat(scratch, b)
      else poseLie(scratch, b)
      for (let i = 0; i < out.length; i++) out[i] = (out[i] as number) + (scratch[i] as number) * w
    }
    foldKnees(out, b.lying)
    const blindness = this.applyGestures()
    this.applyGaze(dt, 1 - blindness)
    this.write()
    this.applyGrasps()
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

  // ---------------------------------------------------------------- overlays

  /** How far every gesture has got, what it is about, and what it needs of the legs. */
  private readGestures(dt: number): void {
    const { gestures, bearing } = this
    for (let i = gestures.length - 1; i >= 0; i--) {
      const g = gestures[i] as ActiveGesture
      g.t += dt
      if (!g.hold && g.t > lengthOf(g.name) - 0.35) g.leaving = true
      g.weight = approach(g.weight, g.leaving ? 0 : 1, g.leaving ? 6 : rateOf(g.name), dt)
      if (g.leaving && g.weight < 0.01) {
        gestures.splice(i, 1)
        continue
      }
      if (g.about) this.sight(g.about, g.spot)
      if (!layered(g.name)) bearing.busy = Math.max(bearing.busy, g.weight)
    }
    for (const g of gestures) bear(g.name, g.weight, g.t, bearing, g.about && g.spot)
  }

  /** A point of the world in the axes of the body, in metres of somebody of 1.78 m. */
  private sight({ at, radius = 0 }: About, spot: Spot): void {
    const { position, rotation } = this.object
    const { size } = this.look
    const c = Math.cos(rotation.y)
    const s = Math.sin(rotation.y)
    const dx = (at.x - position.x) / size
    const dz = (at.z - position.z) / size
    spot.x = dx * c - dz * s
    spot.z = dx * s + dz * c
    spot.y = (at.y - position.y) / size
    spot.radius = radius / size
  }

  /** Lays the gestures over the pose, those on top last. Returns how little of the head is left for looking about. */
  private applyGestures(): number {
    const { gestures, bearing, out } = this
    let blindness = 0
    for (let i = gestures.length - 1; i >= 0; i--) {
      const g = gestures[i] as ActiveGesture
      if (blind(g.name)) blindness = Math.max(blindness, g.weight)
      if (layered(g.name)) continue
      draw(g.name, out, g.weight, g.t, bearing, g.about && g.spot)
      if (g.about && grasp(g.name, g.spot, g.t, hands)) follow(out, hands, g.weight)
    }
    for (let i = gestures.length - 1; i >= 0; i--) {
      const g = gestures[i] as ActiveGesture
      if (layered(g.name)) draw(g.name, out, g.weight, g.t, bearing, g.about && g.spot)
    }
    return blindness
  }

  private applyGaze(dt: number, free: number): void {
    const { out, motion } = this
    let yaw = 0
    let pitch = 0
    if (this.gaze) {
      const o = this.object
      const dx = this.gaze.x - o.position.x
      const dz = this.gaze.z - o.position.z
      const dy = this.gaze.y - (o.position.y + ((this.bearing.lying > 0.5 ? 0.2 : 1.66) + (out[C.hipY] as number) * (1 - this.bearing.lying)) * this.look.size)
      let a = Math.atan2(dx, -dz) + o.rotation.y
      a = Math.atan2(Math.sin(a), Math.cos(a))
      if (this.bearing.lying > 0.5) {
        // On their back they look up; whoever stands beside them is to the side.
        yaw = clamp(Math.atan2(Math.sin(a) * Math.hypot(dx, dz), Math.max(0.1, dy)), -1.15, 1.15)
      } else if (Math.abs(a) < 2.2) {
        yaw = clamp(a, -1.15, 1.15)
        pitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.6, 0.6)
      }
    } else if ((motion.mode === 'ground' || motion.mode === 'sit') && motion.speed < 0.2) {
      const g = Math.sin(this.time * 0.31 + this.seed * 2) + Math.sin(this.time * 0.17 + this.seed)
      yaw = smoothstep(0.7, 1.4, Math.abs(g)) * Math.sign(g) * 0.42
    }
    this.headYaw = approach(this.headYaw, yaw * free, 5, dt)
    this.headPitch = approach(this.headPitch, pitch * free, 5, dt)
    out[C.headRY] = (out[C.headRY] as number) - this.headYaw * 0.68
    out[C.chestRY] = (out[C.chestRY] as number) - this.headYaw * 0.24
    out[C.headRX] = (out[C.headRX] as number) + this.headPitch * 0.8
    if (this.talking) {
      const n = Math.sin(this.time * 5.3 + this.seed) * Math.sin(this.time * 1.7)
      out[C.headRX] = (out[C.headRX] as number) + n * 0.055
      out[C.headRZ] = (out[C.headRZ] as number) + Math.sin(this.time * 2.3 + this.seed) * 0.03
      if (this.gestures.length === 0) {
        const g = 0.5 + 0.5 * Math.sin(this.time * 1.9 + this.seed)
        out[C.foreRX] = (out[C.foreRX] as number) + 0.75 * g
        out[C.armRX] = (out[C.armRX] as number) + 0.22 * g
        out[C.foreRY] = (out[C.foreRY] as number) - 0.4 * g
      }
    }
  }

  private value(channel: number): number {
    return this.out[channel] as number
  }

  private write(): void {
    const b = this.bones
    this.squash = Math.max(this.squash, clamp((this.motion.landed - 3) / 9, 0, 1))
    this.motion.landed = 0
    const tilt = this.value(C.hipRX)
    b.hips.position.set(this.value(C.hipX), REST_HIP + this.value(C.hipY), this.value(C.hipZ))
    b.hips.rotation.set(tilt, this.value(C.hipRY), this.value(C.hipRZ))
    b.spine.rotation.set(this.value(C.spineRX), this.value(C.spineRY), this.value(C.spineRZ))
    b.chest.rotation.set(this.value(C.chestRX), this.value(C.chestRY), this.value(C.chestRZ))
    b.neck.rotation.set(this.value(C.headRX) * 0.4, this.value(C.headRY) * 0.4, this.value(C.headRZ) * 0.4)
    b.head.rotation.set(this.value(C.headRX) * 0.6, this.value(C.headRY) * 0.6, this.value(C.headRZ) * 0.6)
    b.armR.rotation.set(this.value(C.armRX), this.value(C.armRY), this.value(C.armRZ), 'ZXY')
    b.armL.rotation.set(this.value(C.armLX), this.value(C.armLY), this.value(C.armLZ), 'ZXY')
    b.foreR.rotation.set(this.value(C.foreRX), this.value(C.foreRY), 0)
    b.foreL.rotation.set(this.value(C.foreLX), this.value(C.foreLY), 0)
    b.handR.rotation.set(this.value(C.handRX), 0, this.value(C.handRZ))
    b.handL.rotation.set(this.value(C.handLX), 0, this.value(C.handLZ))
    // Legs stay in world pitch: undo the tilt of the hips, and their swing as long as the feet are below them.
    const swing = this.value(C.hipRY) * 0.8 * (1 - this.bearing.lying)
    b.legR.rotation.set(this.value(C.legRX) - tilt, this.value(C.legRY) - swing, this.value(C.legRZ), 'XZY')
    b.legL.rotation.set(this.value(C.legLX) - tilt, this.value(C.legLY) - swing, this.value(C.legLZ), 'XZY')
    b.shinR.rotation.set(this.value(C.shinRX), 0, 0)
    b.shinL.rotation.set(this.value(C.shinLX), 0, 0)
    b.footR.rotation.set(this.value(C.footRX), 0, 0)
    b.footL.rotation.set(this.value(C.footLX), 0, 0)
    // Cloth is pushed by whichever thigh is further out.
    const r = this.value(C.legRX) - tilt
    const l = this.value(C.legLX) - tilt
    b.skirtF.rotation.x = Math.max(0, r, l) * 0.82
    b.skirtB.rotation.x = Math.min(0, r + this.value(C.shinRX) * 0.35, l + this.value(C.shinLX) * 0.35) * 0.82
    b.skirtR.rotation.z = 0.04 + Math.max(0, this.value(C.legRZ)) * 0.8
    b.skirtL.rotation.z = -0.04 + Math.min(0, this.value(C.legLZ)) * 0.8
    b.skirtR.rotation.x = r * 0.4
    b.skirtL.rotation.x = l * 0.4
    // Long cloth falls over a raised knee instead of standing out like a tent.
    const raised = smoothstep(0.35, 1.1, Math.max(r, l))
    const over = lerp(1, HEMS[this.look.garment], raised)
    b.skirtF.scale.y = over
    b.skirtR.scale.y = b.skirtL.scale.y = lerp(1, over, 0.5)
  }

  /** Closes the hands on the things that gestures are about. */
  private applyGrasps(): void {
    const { position, rotation } = this.object
    const { size } = this.look
    for (const g of this.gestures) {
      if (!g.about || !grasp(g.name, g.spot, g.t, hands)) continue
      const c = Math.cos(rotation.y) * size
      const s = Math.sin(rotation.y) * size
      for (let side = 1; side >= -1; side -= 2) {
        const hand = side > 0 ? hands.right : hands.left
        if (hand.share === 0) continue
        AIM.set(position.x + hand.x * c + hand.z * s, position.y + hand.y * size, position.z - hand.x * s + hand.z * c)
        this.solveArm(side, AIM, g.weight * hand.share, hands.wide, hands.flat, hands.turn * (Math.PI / 2))
      }
    }
  }

  private applyReach(dt: number): void {
    const { right, left, firm } = this.reach
    if (right) this.heldR.copy(right)
    if (left) this.heldL.copy(left)
    this.reachR = approach(this.reachR, right ? firm : 0, 10, dt)
    this.reachL = approach(this.reachL, left ? firm : 0, 10, dt)
    if (this.reachR > 0.01) this.solveArm(1, this.heldR, this.reachR)
    if (this.reachL > 0.01) this.solveArm(-1, this.heldL, this.reachL)
  }

  /** Bends an arm until the palm is where it is wanted, by a weight; the palm closes round the point or lies `flat` on it, turned by an angle from facing down. */
  private solveArm(side: number, target: THREE.Vector3, w: number, wide = 0, flat = 0, turn = 0): void {
    const { bones } = this
    const arm = side > 0 ? bones.armR : bones.armL
    const fore = side > 0 ? bones.foreR : bones.foreL
    bones.chest.updateWorldMatrix(true, false)
    LOCAL.copy(target)
    const { size } = this.look
    if (flat > 0) {
      const yaw = -this.object.rotation.y
      FINGERS.set(Math.sin(yaw) * Math.cos(turn), Math.sin(turn), -Math.cos(yaw) * Math.cos(turn))
      PALMS.set(Math.sin(yaw) * Math.sin(turn), -Math.cos(turn), -Math.cos(yaw) * Math.sin(turn))
      LOCAL.addScaledVector(PALMS, -THICK * size * flat).addScaledVector(FINGERS, -PALM * size * flat)
    }
    LOCAL.applyMatrix4(M.copy(bones.chest.matrixWorld).invert()).sub(arm.position)
    const lower = LOWER + PALM * (1 - flat)
    const d = clamp(LOCAL.length(), 0.12, UPPER + lower - 0.004)
    const bend = Math.PI - Math.acos(clamp((UPPER * UPPER + lower * lower - d * d) / (2 * UPPER * lower), -1, 1))
    HAND.set(0, -UPPER - lower * Math.cos(bend), -lower * Math.sin(bend)).normalize()
    const dir = LOCAL.normalize()
    Q.setFromUnitVectors(HAND, dir)
    // Swing the elbow down and outwards around the shoulder-hand line.
    ELBOW.set(0, -UPPER, 0).applyQuaternion(Q)
    HINT.set(side * lerp(0.55, 1, wide), lerp(-1, -0.25, wide), lerp(0.35, 0.1, wide))
    ELBOW.addScaledVector(dir, -ELBOW.dot(dir)).normalize()
    HINT.addScaledVector(dir, -HINT.dot(dir)).normalize()
    const angle = Math.atan2(AXIS.crossVectors(ELBOW, HINT).dot(dir), clamp(ELBOW.dot(HINT), -1, 1))
    Q.premultiply(Q2.setFromAxisAngle(dir, angle))
    arm.quaternion.slerp(Q, w)
    fore.quaternion.slerp(Q2.setFromAxisAngle(X, bend), w)
    if (flat > 0) {
      const hand = side > 0 ? bones.handR : bones.handL
      fore.updateWorldMatrix(true, false)
      // A palm looks inwards, the fingers point down the arm.
      HINT.copy(PALMS).multiplyScalar(-side)
      ELBOW.copy(FINGERS).negate()
      M.makeBasis(HINT, ELBOW, AXIS.crossVectors(HINT, ELBOW))
      Q.setFromRotationMatrix(M)
      Q2.setFromRotationMatrix(M.extractRotation(fore.matrixWorld)).invert()
      hand.quaternion.slerp(Q.premultiply(Q2), w * flat)
    }
  }

  private applyFace(dt: number): void {
    const lids = this.value(C.lids)
    const jaw = this.value(C.jaw)
    this.squash = approach(this.squash, 0, 5, dt)
    this.blink -= dt
    if (this.blink < -0.13) this.blink = 1.6 + ((Math.sin(this.time * 91.7 + this.seed) + 1) / 2) * 3.4
    this.bones.eyes.scale.y = Math.min(this.blink < 0 ? 0.12 : 1, 1 - lids * 0.88)
    this.bones.brows.position.y = JOINTS.brows.at[1] - JOINTS.head.at[1] + this.mood * 0.009
    const open = this.talking ? 1 + Math.max(0, Math.sin(this.time * 17 + this.seed) * Math.sin(this.time * 6.1)) * 4.6 : 1
    this.bones.mouth.scale.set(this.talking ? 0.82 : 1 - jaw * 0.2, open + jaw * 6.5, 1)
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
