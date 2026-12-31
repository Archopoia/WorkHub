import * as THREE from 'three'
import { Figure } from '@/engine/figure/Figure'
import type { FigureLook } from '@/engine/figure/look'
import { PAINT } from '@/engine/kit/paint'
import type { World } from '@/engine/World'
import { lerp } from '@/world/noise'
import { Glider, Mount, type MountLook } from './Mount'
import { Mover, wrap, type MoveIntent } from './Mover'

export interface PlayerLook {
  figure: FigureLook
  mount: MountLook
}

/**
 * The player's presence: one body that obeys Mover, and the costume that follows it.
 * The arrow only points one way, from body to costume.
 */
export class Player {
  readonly mover: Mover
  readonly figure: Figure
  mount: Mount
  /** Interpolated position used for drawing and by the camera. */
  readonly shown = new THREE.Vector3()
  shownYaw = 0
  private glider: Glider
  private readonly before = new THREE.Vector3()
  private yawBefore = 0
  private yawRate = 0
  private landed = 0
  private rideHeight = 0
  /** Height still to be climbed by the drawn body after a step. */
  private stair = 0
  private posing: { x: number; z: number; yaw: number; left: number } | null = null
  private time = 0
  private readonly normal = new THREE.Vector3(0, 1, 0)

  constructor(
    private readonly world: World,
    look: PlayerLook,
  ) {
    this.mover = new Mover(world, world.solids)
    this.figure = new Figure({ ...look.figure, size: 1, build: look.figure.build }, 1)
    this.figure.ground = this.footing
    this.mount = new Mount(look.mount)
    this.glider = new Glider(look.figure.cape ?? look.mount.sail, look.mount.trim ?? PAINT.gold)
    world.scene.add(this.figure.object, this.mount.object, this.glider.object)
  }

  wear(look: PlayerLook): void {
    this.figure.wear({ ...look.figure, size: 1 })
    this.world.scene.remove(this.mount.object, this.glider.object)
    this.mount = new Mount(look.mount)
    this.glider = new Glider(look.figure.cape ?? look.mount.sail, look.mount.trim)
    this.world.scene.add(this.mount.object, this.glider.object)
  }

  place(x: number, z: number, yaw = 0): void {
    this.mover.place(x, z, yaw)
    this.before.copy(this.mover.position)
    this.shown.copy(this.mover.position)
    this.stair = 0
    this.posing = null
    this.yawBefore = yaw
    this.shownYaw = yaw
    this.figure.place(this.shown, yaw)
    this.figure.settle()
  }

  /** Slides the body to an exact spot and heading, for hands-on work; walking cancels it. */
  pose(x: number, z: number, yaw: number): void {
    if (this.mover.mode === 'skiff') this.mover.toggleSkiff()
    this.posing = { x, z, yaw, left: 0.45 }
  }

  tick(intent: MoveIntent, dt: number): void {
    const m = this.mover
    this.before.copy(m.position)
    this.yawBefore = m.yaw
    const wasOnFoot = m.mode === 'foot' && m.grounded
    if (this.posing) this.settleInto(this.posing, dt)
    else m.step(intent, dt)
    // A step up or down is climbed over a moment instead of in one frame.
    const rise = m.position.y - this.before.y
    if (wasOnFoot && m.mode === 'foot' && m.grounded && Math.abs(rise) > 0.09 && Math.abs(rise) < 0.7) {
      this.stair -= rise
      this.before.y = m.position.y
    }
    this.landed = Math.max(this.landed, m.landed)
    this.yawRate = lerp(this.yawRate, wrap(m.yaw - this.yawBefore) / dt, 0.2)
  }

  private settleInto(pose: { x: number; z: number; yaw: number; left: number }, dt: number): void {
    const m = this.mover
    const k = Math.min(1, dt / Math.max(pose.left, dt))
    const x = lerp(m.position.x, pose.x, k)
    const z = lerp(m.position.z, pose.z, k)
    m.velocity.set((x - m.position.x) / dt, 0, (z - m.position.z) / dt)
    m.position.set(x, m.floorAt(x, z, m.position.y + 0.3), z)
    m.yaw = wrap(m.yaw + wrap(pose.yaw - m.yaw) * k)
    pose.left -= dt
    if (pose.left <= 0) {
      m.velocity.set(0, 0, 0)
      this.posing = null
    }
  }

  frame(dt: number, alpha: number): void {
    this.time += dt
    const m = this.mover
    const skiffing = m.mode === 'skiff'
    this.shown.lerpVectors(this.before, m.position, alpha)
    this.stair *= Math.exp(-13 * dt)
    this.shown.y += this.stair
    this.shownYaw = wrap(this.yawBefore + wrap(m.yaw - this.yawBefore) * alpha)
    if (skiffing) this.normal.lerp(m.normal, 1 - Math.exp(-12 * dt)).normalize()
    else this.normal.set(0, 1, 0)
    this.rideHeight = lerp(this.rideHeight, skiffing ? this.mount.deck : 0, 1 - Math.exp(-14 * dt))
    const f = this.figure
    f.motion.mode = skiffing ? 'skiff' : m.mode === 'foot' ? 'ground' : m.mode
    f.motion.speed = m.speed
    f.motion.velocity.copy(m.velocity)
    f.motion.turning = this.yawRate
    f.motion.landed = Math.max(f.motion.landed, this.landed)
    this.landed = 0
    f.object.position.copy(this.shown).addScaledVector(this.normal, this.rideHeight)
    f.object.rotation.set(0, -this.shownYaw, 0)
    f.ground = skiffing ? null : this.footing
    f.update(dt)
    this.mount.update(dt, skiffing, this.shown, this.shownYaw, this.normal, m.lean, m.speed)
    this.glider.update(dt, m.mode === 'glide', this.shown, this.shownYaw, this.yawRate, this.time)
  }

  /** What the feet find under them, built floors included. */
  private readonly footing = (x: number, z: number): number => this.mover.floorAt(x, z, this.mover.position.y) + this.stair

  dispose(): void {
    this.world.scene.remove(this.figure.object, this.mount.object, this.glider.object)
    this.figure.dispose()
  }
}
