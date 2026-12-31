import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import { Sculpt } from '@/engine/nature/Sculpt'
import { Troupe } from '@/engine/nature/Troupe'
import { ink, inkGlobals } from '@/engine/render/InkMaterial'
import type { World } from '@/engine/World'
import { clamp, lerp, smoothstep } from '@/world/noise'
import type { Feel } from './hands/reach'
import { pitch, roll, yaw } from './herd/turns'

/** What the bird does while it sits. */
export type Pastime = 'rest' | 'write' | 'sleep' | 'look'

const PART = { body: 0, head: 1, eyes: 2, beak: 3, crest: 5, wing: 8, tail: 10, leg: 12 } as const
const SHOULDER = new THREE.Vector3(0.075, 0.27, 0.02)
const NAPE = new THREE.Vector3(0, 0.31, 0.09)

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)

/** A secretary bird the size of a hand: its beak is a pen, its crest and tail are quills. */
function template(): THREE.BufferGeometry {
  const s = new Sculpt()
  s.ball([0, 0.215, -0.01], 0.105, PAINT.bone, PART.body, { squash: [0.88, 1, 1.35], sides: 13, rows: 9, turn: [0.35, 0, 0] })
  s.ball([0, 0.375, 0.115], 0.07, PAINT.bone, PART.head, { sides: 12, rows: 8 })
  s.tube([NAPE.clone().setZ(0.05), V(0, 0.33, 0.1)], () => 0.05, { color: PAINT.bone, part: PART.head, sides: 9, steps: 2 })
  s.tube([V(0, 0.37, 0.165), V(0, 0.355, 0.23), V(0, 0.325, 0.31)], (t) => 0.031 * (1 - t) + 0.004, { color: PAINT.gold, bands: [PAINT.gold, PAINT.gold, PAINT.gold, PAINT.night], part: PART.beak, sides: 8, steps: 8, point: true })
  for (const side of [-1, 1]) {
    s.ball([side * 0.052, 0.39, 0.145], 0.022, PAINT.coral, PART.eyes, { sides: 8, rows: 6 })
    s.ball([side * 0.066, 0.391, 0.153], 0.011, PAINT.night, PART.eyes, { sides: 6, rows: 5 })
    s.leaf({ at: [side * SHOULDER.x, SHOULDER.y, SHOULDER.z], yaw: (side * Math.PI) / 2, length: 0.46, width: 0.115, rise: 0.12, bend: 0.32, teeth: 6, notch: 0.32, fold: 0.06, color: PAINT.azure, half: PAINT.night, under: PAINT.sky, part: PART.wing + (side > 0 ? 0 : 1) })
    s.leaf({ at: [side * 0.02, 0.2, -0.12], yaw: Math.PI + side * 0.13, length: 0.4, width: 0.04, rise: -0.15, bend: -0.5, teeth: 5, notch: 0.4, color: PAINT.night, under: PAINT.plum, part: PART.tail + (side > 0 ? 0 : 1) })
    s.tube([V(side * 0.04, 0.14, 0), V(side * 0.045, 0.07, -0.015), V(side * 0.045, 0.012, 0.005)], () => 0.0085, { color: PAINT.ochre, part: PART.leg, sides: 5, steps: 5 })
    for (const toe of [-0.5, 0, 0.5]) s.tube([V(side * 0.045, 0.012, 0.005), V(side * 0.045 + toe * 0.05, 0.006, 0.055)], (t) => 0.008 * (1 - t) + 0.002, { color: PAINT.ochre, part: PART.leg, sides: 4, steps: 1, point: true })
  }
  const quills: ReadonlyArray<readonly [number, number, string]> = [[-0.34, 1.05, PAINT.night], [0, 1.25, PAINT.crimson], [0.34, 1.0, PAINT.night]]
  quills.forEach(([a, rise, color], i) => {
    s.leaf({ at: [a * 0.07, 0.435, 0.085], yaw: Math.PI + a, length: 0.24, width: 0.027, rise, bend: 1.15, teeth: 4, notch: 0.42, color, under: color, part: PART.crest + i })
  })
  return s.build()
}

/** The strip of paper it writes on: metres per line, most lines kept in view, pieces the paper bends in. */
const LINE = 0.06
const MOST = 30
/** Seconds it takes over a line, whatever happens around it: the paper says that notes are taken, never how many or how good. */
const PACE = 2.8
const ROWS = 30
/** Half the width of the paper. */
const HALF = 0.062

/** The paper it writes on. It grows for as long as notes are taken, and is rolled up again afterwards. */
class Strip {
  readonly mesh: THREE.Mesh
  /** Lines written so far; the last one may be half finished. */
  lines = 0
  private shown = 0
  private readonly position: THREE.BufferAttribute
  private readonly normal: THREE.BufferAttribute
  private readonly spine: THREE.Vector3[] = Array.from({ length: ROWS + 1 }, () => new THREE.Vector3())

  constructor() {
    // The paper itself, then one short stroke of ink per line, a hair in front of it.
    const corners = (ROWS + 1) * 2 + MOST * 4
    const color = new Float32Array(corners * 3)
    const paper = new THREE.Color(PAINT.bone)
    const written = new THREE.Color(PAINT.night)
    const index: number[] = []
    for (let i = 0; i < corners; i++) (i < (ROWS + 1) * 2 ? paper : written).toArray(color, i * 3)
    const quad = (k: number): void => void index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
    for (let r = 0; r < ROWS; r++) quad(r * 2)
    for (let l = 0; l < MOST; l++) quad((ROWS + 1) * 2 + l * 4)
    const g = new THREE.BufferGeometry()
    this.position = new THREE.BufferAttribute(new Float32Array(corners * 3), 3).setUsage(THREE.DynamicDrawUsage)
    this.normal = new THREE.BufferAttribute(new Float32Array(corners * 3), 3).setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('position', this.position)
    g.setAttribute('normal', this.normal)
    g.setAttribute('color', new THREE.BufferAttribute(color, 3))
    g.setIndex(index)
    this.mesh = new THREE.Mesh(g, ink({ vertexColors: true, side: THREE.DoubleSide, hatch: 0, glow: 0.35, line: 0.6 }))
    this.mesh.frustumCulled = false
    this.mesh.castShadow = true
    this.mesh.visible = false
    this.mesh.name = 'strip'
  }

  /** Hangs down in front of the bird, runs out over the ground, and moves in the wind. */
  frame(dt: number, at: THREE.Vector3, heading: number, floor: number, time: number, out: boolean): void {
    this.shown = lerp(this.shown, out ? Math.min(MOST, this.lines + 4) : 0, 1 - Math.exp(-(out ? 5 : 9) * dt))
    this.mesh.visible = this.shown > 0.2
    if (!this.mesh.visible) return
    const step = (this.shown * LINE) / ROWS
    const fx = Math.sin(heading)
    const fz = Math.cos(heading)
    const wind = inkGlobals.uWind.value
    const p = new THREE.Vector3(at.x + fx * 0.25, at.y + 0.015, at.z + fz * 0.25)
    this.spine.forEach((spine, r) => {
      const s = r * step
      const sway = Math.sin(time * 2.4 - s * 5) * 0.05 * smoothstep(0.1, 0.8, s)
      spine.set(p.x + fx * sway, p.y, p.z + fz * sway)
      this.pair(r * 2, spine, HALF, 0, fx, fz)
      if (p.y - step > floor + 0.015) {
        p.y -= step * 0.96
        p.x += (fx * 0.25 + wind.x * 0.04) * step
        p.z += (fz * 0.25 + wind.y * 0.04) * step
      } else {
        p.y = floor + 0.015 + 0.012 * Math.sin(s * 9)
        p.x += fx * step * 0.95
        p.z += fz * step * 0.95
      }
    })
    const first = (ROWS + 1) * 2
    const finished = Math.floor(this.lines)
    for (let l = 0; l < MOST; l++) {
      const s = (l + 0.6 + this.lines - finished) * LINE
      const on = l < finished && s < this.shown * LINE - LINE * 0.6
      const width = HALF * (0.5 + 0.32 * Math.sin((finished - l) * 2.7 + 1))
      for (const [k, d] of [[0, 0], [2, 0.016]] as const) {
        const u = Math.min(ROWS - 1e-3, (s + d) / step)
        const r = Math.floor(u)
        p.lerpVectors(this.spine[r] as THREE.Vector3, this.spine[r + 1] as THREE.Vector3, u - r)
        this.pair(first + l * 4 + k, p, on ? width : 0, 0.006, fx, fz)
      }
    }
    this.position.needsUpdate = true
    this.normal.needsUpdate = true
  }

  /** Two corners left and right of the middle of the paper. */
  private pair(i: number, p: THREE.Vector3, half: number, front: number, fx: number, fz: number): void {
    const y = p.y + front * 0.6
    this.position.setXYZ(i, p.x - fz * half + fx * front, y, p.z + fx * half + fz * front)
    this.position.setXYZ(i + 1, p.x + fz * half + fx * front, y, p.z - fx * half + fz * front)
    this.normal.setXYZ(i, fx, 0.25, fz)
    this.normal.setXYZ(i + 1, fx, 0.25, fz)
  }
}

/** Where it flies when nothing else is asked: beside the head, a little ahead. */
const ASIDE = V(0.95, 2.25, 0.7)

/**
 * Plume, the scribe. It flies along with the player and sits down where there is something to
 * do next. Whenever a place takes notes it writes, evenly and without a sound: as long as its
 * strip of paper hangs there, what one does is being recorded.
 */
export class Plume {
  readonly position = new THREE.Vector3()
  /** Heading, 0 towards +z. */
  heading = 0
  private readonly velocity = new THREE.Vector3()
  private readonly troupe: Troupe
  private readonly strip = new Strip()
  private perchAt: (() => THREE.Vector3) | null = null
  private doing: Pastime = 'rest'
  private seated = false
  private showing: { at: () => THREE.Vector3; left: number } | null = null
  private time = 3
  private beat = 0
  private open = 1
  private asleep = 0
  private hop = 0
  private readonly goal = new THREE.Vector3()
  private readonly matrix = new THREE.Matrix4()
  private readonly turn = new THREE.Quaternion()
  private readonly lean = new THREE.Euler(0, 0, 0, 'YXZ')
  private readonly size = new THREE.Vector3(1.12, 1.12, 1.12)

  constructor(
    private readonly world: World,
    private readonly feel: Feel,
  ) {
    this.troupe = new Troupe(template(), 1, ink({ vertexColors: true, side: THREE.DoubleSide, hatch: 0.35, glow: 0.2, line: 0.95 }))
    this.troupe.mesh.castShadow = true
    this.troupe.mesh.name = 'plume'
    world.scene.add(this.troupe.mesh, this.strip.mesh)
  }

  /** Flies along with the player again. */
  come(): void {
    this.perchAt = null
    this.showing = null
    this.doing = 'rest'
  }

  /** Sits down somewhere and does something there. */
  perch(at: THREE.Vector3 | (() => THREE.Vector3), doing: Pastime = 'rest'): void {
    this.perchAt = typeof at === 'function' ? at : () => at
    this.doing = doing
    if (doing === 'write' && this.strip.lines === 0) this.strip.lines = 1
  }

  /** Points something out by sitting on it for a while, then goes back to what it did. */
  show(at: () => THREE.Vector3, seconds = 5): void {
    this.showing = { at, left: seconds }
  }

  get pointing(): boolean {
    return this.showing !== null
  }

  /** Starts a fresh strip. */
  tear(): void {
    this.strip.lines = 0
  }

  arrive(near: THREE.Vector3): void {
    this.position.copy(near).add(V(1, 2.2, 0))
    this.velocity.set(0, 0, 0)
    this.seated = false
  }

  /** Flap of surprise or joy. */
  flutter(): void {
    this.hop = 1
  }

  frame(dt: number, player: THREE.Vector3, playerYaw: number, playerSpeed: number): void {
    if (dt <= 0) return
    this.time += dt
    const { position, velocity, goal } = this
    if (this.showing) {
      this.showing.left -= dt
      if (this.showing.left <= 0) this.showing = null
    }
    const seat = this.showing?.at ?? this.perchAt
    const fx = Math.sin(playerYaw)
    const fz = -Math.cos(playerYaw)
    if (seat) goal.copy(seat())
    else {
      const wide = 1 + smoothstep(3, 16, playerSpeed) * 1.4
      goal.set(
        player.x + fx * ASIDE.z * wide - fz * ASIDE.x * wide + Math.sin(this.time * 0.7) * 0.35,
        player.y + ASIDE.y + Math.sin(this.time * 1.13) * 0.16,
        player.z + fz * ASIDE.z * wide + fx * ASIDE.x * wide + Math.cos(this.time * 0.83) * 0.35,
      )
    }
    const far = position.distanceTo(goal)
    if (far > 90) this.arrive(player)
    if (seat && this.seated && far < 0.35) position.copy(goal)
    else if (seat && far < 0.07) {
      this.seated = true
      velocity.set(0, 0, 0)
      this.hop = 0.5
    } else {
      if (this.seated) {
        this.feel.hear('wings', position, 0.6)
        this.seated = false
      }
      const flat = Math.hypot(goal.x - position.x, goal.z - position.z)
      const climb = seat ? Math.min(1.4, flat * 0.16) : 0
      const most = Math.max(7, playerSpeed * 1.35 + 3)
      const pull = seat && far < 1.2 ? 4.2 : 2.6
      const k = 1 - Math.exp(-(far < 1 ? 7 : 4) * dt)
      velocity.x += (clamp((goal.x - position.x) * pull, -most, most) - velocity.x) * k
      velocity.y += (clamp((goal.y + climb - position.y) * pull, -most, most) - velocity.y) * k
      velocity.z += (clamp((goal.z - position.z) * pull, -most, most) - velocity.z) * k
      position.addScaledVector(velocity, dt)
      position.y = Math.max(position.y, this.world.heightAt(position.x, position.z) + 0.02)
    }
    this.pose(dt, player, playerYaw)
  }

  dispose(): void {
    this.troupe.mesh.removeFromParent()
    this.strip.mesh.removeFromParent()
    this.troupe.dispose()
    this.strip.mesh.geometry.dispose()
  }

  private pose(dt: number, player: THREE.Vector3, playerYaw: number): void {
    const { velocity, position } = this
    const speed = Math.hypot(velocity.x, velocity.z)
    const facing = this.seated ? Math.atan2(player.x - position.x, player.z - position.z) : speed > 0.7 ? Math.atan2(velocity.x, velocity.z) : Math.PI - playerYaw
    const turn = Math.atan2(Math.sin(facing - this.heading), Math.cos(facing - this.heading))
    this.heading += clamp(turn, -7 * dt, 7 * dt)
    const doing = this.showing ? 'look' : this.doing
    const flying = this.seated ? 0 : 1
    this.open += (flying - this.open) * (1 - Math.exp(-11 * dt))
    this.asleep += ((this.seated && doing === 'sleep' ? 1 : 0) - this.asleep) * (1 - Math.exp(-2.5 * dt))
    this.hop = Math.max(0, this.hop - dt * 2.2)
    // Beats when it climbs or hangs in the air, sails when it is fast.
    const effort = flying * clamp(0.35 + velocity.y * 0.3 + (1 - speed / 9), 0.12, 1)
    this.beat += dt * lerp(5, 17, effort)
    this.lean.set(this.seated ? 0 : clamp(speed * 0.045 - velocity.y * 0.05, -0.4, 0.6), this.heading, this.seated ? 0 : clamp(turn * 0.8, -0.7, 0.7))
    this.matrix.compose(position, this.turn.setFromEuler(this.lean), this.size)
    if (this.hop > 0 && this.seated) this.matrix.elements[13] = position.y + Math.sin(this.hop * Math.PI) * 0.07
    const flap = Math.sin(this.beat) * lerp(0.16, 0.85, effort) * this.open + this.hop * Math.sin(this.time * 32) * 0.5
    const writing = this.seated && doing === 'write'
    if (writing) this.strip.lines += dt / PACE
    this.troupe.pose(0, this.matrix, (p, n, part) => this.bend(p, n, part, flap, writing, doing))
    this.troupe.commit()
    this.strip.frame(dt, position, this.heading, this.world.heightAt(position.x, position.z), this.time, writing)
  }

  private bend(p: THREE.Vector3, n: THREE.Vector3, part: number, flap: number, writing: boolean, doing: Pastime): void {
    const { time, open, asleep } = this
    if (part === PART.wing || part === PART.wing + 1) {
      const s = part === PART.wing ? 1 : -1
      const shut = 1 - open
      roll(p, n, s * SHOULDER.x, SHOULDER.y, s * (flap - shut * 1.12))
      yaw(p, n, s * SHOULDER.x, SHOULDER.z, s * (shut * 1.28 + 0.12 * open))
      return
    }
    if (part === PART.leg) {
      if (open > 0.05) pitch(p, n, 0.14, 0, -1.25 * open)
      return
    }
    if (part === PART.tail || part === PART.tail + 1) {
      const far = clamp((-0.12 - p.z) / 0.4, 0, 1)
      p.y += Math.sin(time * 3.1 - far * 3 + part) * 0.035 * far + flap * 0.05 * far
      p.x += Math.sin(time * 1.7 - far * 2 + part * 2) * 0.03 * far
      return
    }
    if (part === PART.body) {
      const breath = 1 + Math.sin(time * (asleep > 0.5 ? 1.4 : 3)) * 0.015 + asleep * 0.08
      p.x *= breath
      return
    }
    if (part >= PART.crest && part < PART.crest + 3) {
      const up = clamp(this.hop + (doing === 'look' ? 0.6 : 0), 0, 1)
      pitch(p, n, 0.435, 0.085, 0.35 * (1 - up) + Math.sin(time * 2.3 + part) * 0.05 - open * 0.45)
    }
    // Head, eyes, beak and crest move as one.
    let down = 0
    let side = Math.sin(time * 0.9) * 0.25 * (1 - open)
    if (writing) {
      // Four fifths of the time it writes, then it lifts the pen and begins another line.
      const stroke = 1 - 0.8 * smoothstep(0.74, 0.86, this.strip.lines % 1)
      down = 0.95 + Math.sin(time * 15) * 0.07 * stroke
      side = Math.sin(time * 5.2) * 0.26 * stroke
    } else if (doing === 'look' && this.seated) down = Math.sin(time * 6) * 0.18
    pitch(p, n, NAPE.y, NAPE.z, down * (1 - asleep) + asleep * 0.5)
    yaw(p, n, NAPE.x, NAPE.z, side * (1 - asleep) + asleep * 2.7)
  }
}
