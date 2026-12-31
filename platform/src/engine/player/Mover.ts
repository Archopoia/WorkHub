import * as THREE from 'three'
import { clamp, lerp } from '@/world/noise'

/**
 * How the player's body moves. Fixed numbers for everybody: nothing bought, earned or worn
 * may touch them, because any difference here would leak into what is being measured.
 * tests/invariance.test.ts holds this module to that promise.
 */
export const MOVEMENT = Object.freeze({
  walk: 3.4,
  run: 6.6,
  accel: 26,
  airAccel: 9,
  turn: 13,
  /** With something in the arms. */
  laden: 3.1,
  jump: 6.4,
  gravity: 17.5,
  /** The cloak pulls a fall towards this speed while the weight goes on pulling down: in the end the body sinks at 4.7 m/s. */
  glideFall: 2.3,
  glideSpeed: 9.5,
  coyote: 0.12,
  radius: 0.38,
  height: 1.75,
  climbSlope: 1.05,
  stepUp: 0.55,
  skiffCruise: 15.5,
  skiffMax: 27,
  skiffTurn: 2.15,
  skiffGrip: 3.1,
  skiffDrag: 0.022,
})

/** How quickly a spread cloak takes hold of a fall, per second. */
const CLOAK = 7
/** Pace at which one sinks in still air under a spread cloak, metres per second. */
export const SINK = MOVEMENT.glideFall + MOVEMENT.gravity / CLOAK

export type MoveMode = 'foot' | 'air' | 'glide' | 'skiff'

export interface Ground {
  heightAt(x: number, z: number): number
}

/** Air that rises at a point: how fast it lifts a spread cloak, and at what pace one drifts in it, metres per second. */
export interface Updraft {
  rise: number
  pace: number
  /** How surely it carries, 0 at its rim to 1: that much of the drift is gone for whoever does not steer, who rises on the spot. */
  hold: number
}

/** Upright cylinder or box that blocks the way. `top` lets the player stand on it. */
export interface Solid {
  x: number
  z: number
  /** Cylinder radius, or half extents of an oriented box. */
  radius?: number
  half?: readonly [number, number]
  yaw?: number
  bottom: number
  top: number
  /** Can be walked on when the player is above it. */
  walkable?: boolean
  /**
   * Height of the surface at a point, for tops that are not level: steps, basins, trenches.
   * Takes a point in the axes of the solid, answers in world height, never above `top`.
   */
  relief?(x: number, z: number): number
}

/** Height of a solid's surface under a world point; points beside it count as its nearest edge. */
export function topAt(s: Solid, x: number, z: number): number {
  if (!s.relief) return s.top
  const dx = x - s.x
  const dz = z - s.z
  const c = Math.cos(s.yaw ?? 0)
  const n = Math.sin(s.yaw ?? 0)
  const [hx, hz] = s.half ?? [s.radius ?? 0, s.radius ?? 0]
  return s.relief(clamp(dx * c - dz * n, -hx, hx), clamp(dx * n + dz * c, -hz, hz))
}

/** Whether a point lies within a solid seen from above, `margin` metres added all around. */
export function covers(s: Solid, x: number, z: number, margin: number): boolean {
  const dx = x - s.x
  const dz = z - s.z
  if (s.radius !== undefined) return Math.hypot(dx, dz) < s.radius + margin
  if (!s.half) return false
  const c = Math.cos(s.yaw ?? 0)
  const n = Math.sin(s.yaw ?? 0)
  return Math.abs(dx * c - dz * n) < s.half[0] + margin && Math.abs(dx * n + dz * c) < s.half[1] + margin
}

/** Highest surface that somebody whose feet are at `feet` can stand on or step up to. */
export function floorUnder(ground: Ground, solids: SolidIndex, x: number, z: number, feet: number, step: number = MOVEMENT.stepUp): number {
  let h = ground.heightAt(x, z)
  solids.near(x, z, (s) => {
    if (!s.walkable || s.top <= h || (!s.relief && s.top > feet + step) || !covers(s, x, z, 0)) return
    const top = topAt(s, x, z)
    if (top > h && top <= feet + step) h = top
  })
  return h
}

/** Slides a body out of everything solid; `touched` is told the direction of each push. */
export function pushOut(solids: SolidIndex, p: THREE.Vector3, radius: number, height: number, step: number, touched?: (nx: number, nz: number) => void): void {
  solids.near(p.x, p.z, (s) => {
    const spare = s.walkable ? step - 0.05 : 0.05
    if (p.y + height < s.bottom || p.y > s.top - spare || (s.relief && p.y > topAt(s, p.x, p.z) - spare)) return
    const dx = p.x - s.x
    const dz = p.z - s.z
    let nx = 0
    let nz = 0
    let depth = 0
    if (s.radius !== undefined) {
      const d = Math.hypot(dx, dz) || 1e-4
      depth = s.radius + radius - d
      nx = dx / d
      nz = dz / d
    } else {
      const [hx, hz] = s.half ?? [0, 0]
      const c = Math.cos(s.yaw ?? 0)
      const n = Math.sin(s.yaw ?? 0)
      const lx = dx * c - dz * n
      const lz = dx * n + dz * c
      const ox = hx + radius - Math.abs(lx)
      const oz = hz + radius - Math.abs(lz)
      if (ox <= 0 || oz <= 0) return
      if (ox < oz) {
        depth = ox
        nx = Math.sign(lx) * c
        nz = -Math.sign(lx) * n
      } else {
        depth = oz
        nx = Math.sign(lz) * n
        nz = Math.sign(lz) * c
      }
    }
    if (depth <= 0) return
    p.x += nx * depth
    p.z += nz * depth
    touched?.(nx, nz)
  })
}

export interface MoveIntent {
  /** Desired horizontal direction in world space, length 0..1. */
  x: number
  z: number
  run: boolean
  jump: boolean
  jumpHeld: boolean
}

export class SolidIndex {
  private readonly cells = new Map<number, Set<Solid>>()
  private readonly home = new Map<Solid, number[]>()
  private readonly cell = 12

  private key(i: number, j: number): number {
    return (i + 4096) * 8192 + (j + 4096)
  }

  add(solid: Solid): () => void {
    const reach = solid.radius ?? Math.hypot(solid.half?.[0] ?? 0, solid.half?.[1] ?? 0)
    const keys: number[] = []
    for (let i = Math.floor((solid.x - reach) / this.cell); i <= Math.floor((solid.x + reach) / this.cell); i++) {
      for (let j = Math.floor((solid.z - reach) / this.cell); j <= Math.floor((solid.z + reach) / this.cell); j++) {
        const k = this.key(i, j)
        let set = this.cells.get(k)
        if (!set) this.cells.set(k, (set = new Set()))
        set.add(solid)
        keys.push(k)
      }
    }
    this.home.set(solid, keys)
    return () => this.remove(solid)
  }

  remove(solid: Solid): void {
    for (const k of this.home.get(solid) ?? []) this.cells.get(k)?.delete(solid)
    this.home.delete(solid)
  }

  near(x: number, z: number, visit: (solid: Solid) => void): void {
    const set = this.cells.get(this.key(Math.floor(x / this.cell), Math.floor(z / this.cell)))
    if (set) for (const s of set) visit(s)
  }
}

export class Mover {
  readonly position = new THREE.Vector3()
  readonly velocity = new THREE.Vector3()
  /** Facing, radians, 0 looks along -z. */
  yaw = 0
  mode: MoveMode = 'foot'
  grounded = true
  /** Set for one step when the feet touch down; value is the fall speed. */
  landed = 0
  /** Lean of the skiff into turns, for the animation only. */
  lean = 0
  /** Ground slope under the skiff, for the animation only. */
  readonly normal = new THREE.Vector3(0, 1, 0)
  /** Arms are full: no running, jumping or riding, and the same pace for everybody. */
  laden = false
  /** Where warm air rises. It belongs to the land and is the same for everybody. */
  updraft: ((x: number, y: number, z: number) => Updraft | null) | null = null
  private airTime = 0
  private wish = 0
  /** Whether the last floor asked for was built rather than sand. */
  private onBuilt = false

  constructor(
    private readonly ground: Ground,
    readonly solids: SolidIndex,
  ) {}

  get speed(): number {
    return Math.hypot(this.velocity.x, this.velocity.z)
  }

  place(x: number, z: number, yaw = this.yaw): void {
    this.position.set(x, this.floorAt(x, z, Number.POSITIVE_INFINITY), z)
    this.velocity.set(0, 0, 0)
    this.yaw = yaw
    this.mode = 'foot'
    this.grounded = true
  }

  /** Is taken along by something: goes where it goes, and feet and cloth know how fast. */
  carry(to: THREE.Vector3, yaw: number, dt: number): void {
    if (this.mode === 'skiff') this.toggleSkiff()
    this.velocity.copy(to).sub(this.position).divideScalar(dt)
    this.position.copy(to)
    this.yaw = yaw
    this.mode = 'foot'
    this.grounded = true
    this.landed = 0
  }

  /** Is let go where it is: stands on what is under the feet, or falls with the speed it had. `up` throws it into the air, metres per second. */
  release(up = 0): void {
    const { position, velocity } = this
    const floor = this.floorAt(position.x, position.z, position.y)
    velocity.y = Math.max(velocity.y, up)
    this.grounded = up <= 0 && position.y - floor < 0.65
    this.mode = this.grounded ? 'foot' : 'air'
    this.airTime = MOVEMENT.coyote
    if (!this.grounded) return
    position.y = floor
    velocity.set(0, 0, 0)
  }

  /** Mounts or leaves the sand-skiff. */
  toggleSkiff(): void {
    if (this.mode === 'skiff') {
      this.mode = 'foot'
      return
    }
    // Nobody rides on what has been built.
    if (this.grounded && !this.laden && !this.onBuilt) {
      this.mode = 'skiff'
      const boost = Math.max(this.speed, 5)
      this.velocity.x = Math.sin(this.yaw) * boost
      this.velocity.z = -Math.cos(this.yaw) * boost
    }
  }

  /** Highest surface under the feet that the body can stand on. */
  floorAt(x: number, z: number, feet: number): number {
    const h = floorUnder(this.ground, this.solids, x, z, feet)
    this.onBuilt = h > this.ground.heightAt(x, z)
    return h
  }

  step(intent: MoveIntent, dt: number): void {
    this.landed = 0
    if (this.mode === 'skiff') this.stepSkiff(intent, dt)
    else this.stepFoot(intent, dt)
    this.push()
  }

  private stepFoot(intent: MoveIntent, dt: number): void {
    const M = MOVEMENT
    const len = Math.min(1, Math.hypot(intent.x, intent.z))
    const target = len * (this.laden ? M.laden : intent.run ? M.run : M.walk)
    const dx = len > 0.01 ? intent.x / (Math.hypot(intent.x, intent.z) || 1) : 0
    const dz = len > 0.01 ? intent.z / (Math.hypot(intent.x, intent.z) || 1) : 0
    if (len > 0.01) this.yaw = turnTowards(this.yaw, Math.atan2(dx, -dz), M.turn * dt)
    const air = !this.grounded
    const accel = (air ? M.airAccel : M.accel) * dt
    const lift = this.mode === 'glide' ? (this.updraft?.(this.position.x, this.position.y, this.position.z) ?? null) : null
    const drift = lift ? lift.pace * (len > 0.01 ? 1 : 1 - lift.hold) : Math.max(target, M.glideSpeed)
    const goal = this.mode === 'glide' ? drift : target
    const gx = this.mode === 'glide' ? Math.sin(this.yaw) * goal : dx * goal
    const gz = this.mode === 'glide' ? -Math.cos(this.yaw) * goal : dz * goal
    const ex = gx - this.velocity.x
    const ez = gz - this.velocity.z
    const el = Math.hypot(ex, ez)
    if (el > 0) {
      const k = Math.min(1, accel / el)
      this.velocity.x += ex * k
      this.velocity.z += ez * k
    }

    this.airTime = this.grounded ? 0 : this.airTime + dt
    if (intent.jump && !this.laden && (this.grounded || this.airTime < M.coyote)) {
      this.velocity.y = M.jump
      this.grounded = false
      this.airTime = M.coyote
      this.mode = 'air'
    }
    if (!this.grounded) {
      const gliding = intent.jumpHeld && !this.laden && (this.mode === 'glide' || (this.velocity.y < -0.6 && this.airTime > 0.28))
      this.mode = gliding ? 'glide' : 'air'
      this.velocity.y -= M.gravity * dt
      // Air that rises carries the weight as well, so that one really climbs as fast as it says.
      const pull = lift ? lift.rise + M.gravity / CLOAK : -M.glideFall
      if (gliding) this.velocity.y = Math.max(this.velocity.y, lerp(this.velocity.y, pull, 1 - Math.exp(-CLOAK * dt)))
    }

    const nx = this.position.x + this.velocity.x * dt
    const nz = this.position.z + this.velocity.z * dt
    const floor = this.floorAt(nx, nz, this.position.y)
    if (this.grounded) {
      const run = Math.hypot(nx - this.position.x, nz - this.position.z)
      const rise = floor - this.position.y
      if (run > 1e-5 && !this.onBuilt && rise / run > M.climbSlope && rise > 0.05) {
        // Too steep: slide along the contour instead of walking up the wall.
        this.velocity.x *= 0.2
        this.velocity.z *= 0.2
        return
      }
      this.position.x = nx
      this.position.z = nz
      if (floor < this.position.y - 0.65) {
        this.grounded = false
        this.mode = 'air'
        this.velocity.y = 0
      } else {
        this.position.y = floor
        this.velocity.y = 0
      }
      return
    }
    this.position.x = nx
    this.position.z = nz
    this.position.y += this.velocity.y * dt
    if (this.velocity.y > 0) this.bump(this.position.y - this.velocity.y * dt + M.height)
    if (this.position.y <= floor) {
      this.landed = -this.velocity.y
      this.position.y = floor
      this.velocity.y = 0
      this.grounded = true
      this.mode = 'foot'
    }
  }

  /** Under a balcony or a leaning wall a jump ends at the head, instead of being pushed out sideways. `head` is where it was a step ago. */
  private bump(head: number): void {
    const { position, velocity } = this
    this.solids.near(position.x, position.z, (s) => {
      if (s.bottom < head - 0.05 || position.y + MOVEMENT.height < s.bottom || !covers(s, position.x, position.z, MOVEMENT.radius)) return
      position.y = s.bottom - MOVEMENT.height - 0.001
      velocity.y = 0
    })
  }

  private stepSkiff(intent: MoveIntent, dt: number): void {
    const M = MOVEMENT
    const len = Math.min(1, Math.hypot(intent.x, intent.z))
    if (len > 0.1) {
      const want = Math.atan2(intent.x, -intent.z)
      const before = this.yaw
      this.yaw = turnTowards(this.yaw, want, M.skiffTurn * dt)
      this.lean = lerp(this.lean, clamp(wrap(want - before), -1, 1), 1 - Math.exp(-6 * dt))
    } else {
      this.lean = lerp(this.lean, 0, 1 - Math.exp(-6 * dt))
    }
    this.wish = lerp(this.wish, len, 1 - Math.exp(-3 * dt))
    const hx = Math.sin(this.yaw)
    const hz = -Math.cos(this.yaw)
    const e = 0.7
    const { x, z } = this.position
    const sx = (this.ground.heightAt(x + e, z) - this.ground.heightAt(x - e, z)) / (2 * e)
    const sz = (this.ground.heightAt(x, z + e) - this.ground.heightAt(x, z - e)) / (2 * e)
    this.normal.set(-sx, 1, -sz).normalize()

    if (this.grounded) {
      const slopeAlong = sx * hx + sz * hz
      this.velocity.x -= sx * M.gravity * 0.62 * dt
      this.velocity.z -= sz * M.gravity * 0.62 * dt
      let along = this.velocity.x * hx + this.velocity.z * hz
      const sideX = this.velocity.x - along * hx
      const sideZ = this.velocity.z - along * hz
      const grip = Math.exp(-M.skiffGrip * dt)
      const cruise = M.skiffCruise * this.wish * clamp(1 - slopeAlong * 0.9, 0.35, 1.2)
      if (along < cruise) along += (8.5 + 5 * Math.max(0, slopeAlong)) * this.wish * dt
      along -= along * Math.abs(along) * M.skiffDrag * dt
      if (this.wish < 0.15) along *= Math.exp(-0.9 * dt)
      along = clamp(along, -4, M.skiffMax)
      this.velocity.x = along * hx + sideX * grip
      this.velocity.z = along * hz + sideZ * grip
      if (intent.jump) {
        this.velocity.y = Math.max(0, this.velocity.x * sx + this.velocity.z * sz) * 0.6 + M.jump * 0.85
        this.grounded = false
      }
    } else {
      this.velocity.y -= M.gravity * 0.82 * dt
    }

    const nx = x + this.velocity.x * dt
    const nz = z + this.velocity.z * dt
    const floor = this.ground.heightAt(nx, nz)
    if (this.grounded) {
      const climb = (floor - this.position.y) / dt
      // Leaves the crest when the ground falls away faster than the skiff can.
      if (climb < this.velocity.y - 5.2 && this.speed > 8) {
        this.grounded = false
      } else {
        this.velocity.y = climb
        this.position.set(nx, floor, nz)
        return
      }
    }
    this.position.set(nx, this.position.y + this.velocity.y * dt, nz)
    if (this.position.y <= floor) {
      const vn = this.velocity.x * -this.normal.x + this.velocity.y * -this.normal.y + this.velocity.z * -this.normal.z
      this.landed = Math.max(0, vn)
      this.position.y = floor
      this.velocity.y = 0
      this.grounded = true
    }
  }

  private push(): void {
    pushOut(this.solids, this.position, this.mode === 'skiff' ? 0.9 : MOVEMENT.radius, MOVEMENT.height, MOVEMENT.stepUp, (nx, nz) => {
      const into = this.velocity.x * nx + this.velocity.z * nz
      if (into < 0) {
        this.velocity.x -= nx * into
        this.velocity.z -= nz * into
      }
      if (this.grounded && this.mode !== 'skiff') this.position.y = this.floorAt(this.position.x, this.position.z, this.position.y)
    })
  }
}

export function wrap(a: number): number {
  let r = (a + Math.PI) % (Math.PI * 2)
  if (r < 0) r += Math.PI * 2
  return r - Math.PI
}

export function turnTowards(from: number, to: number, maxStep: number): number {
  const d = wrap(to - from)
  return wrap(from + clamp(d, -maxStep, maxStep))
}
