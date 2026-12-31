import * as THREE from 'three'
import type { World } from '@/engine/World'
import { Figure, type Gesture } from '@/engine/figure/Figure'
import type { FigureLook } from '@/engine/figure/look'
import { Guide, type Waypoint } from '@/engine/player/Guide'
import { turnTowards } from '@/engine/player/Mover'
import type { Text } from '@/i18n/text'

export interface ActorSpec {
  id: string
  name: Text
  look: FigureLook
  /** World position and facing. */
  x: number
  z: number
  yaw: number
  /** Height above the ground, for people on platforms. */
  lift?: number
  sitting?: number
}

/** Somebody who lives in the story: stands, walks, looks at people, speaks. */
export class Actor {
  readonly id: string
  readonly name: Text
  readonly figure: Figure
  readonly position = new THREE.Vector3()
  yaw: number
  lift: number
  /** Looks at the player when they come near. */
  curious = true
  private guide: Guide | null = null
  private pace = 1.5
  private speed = 0
  private arrived: (() => void) | null = null
  private faceTo: (() => THREE.Vector3) | null = null
  private wantYaw: number | null = null
  private unblock: (() => void) | null = null
  private readonly velocity = new THREE.Vector3()

  constructor(
    private readonly world: World,
    spec: ActorSpec,
    seed: number,
  ) {
    this.id = spec.id
    this.name = spec.name
    this.yaw = spec.yaw
    this.lift = spec.lift ?? 0
    this.figure = new Figure(spec.look, seed)
    this.position.set(spec.x, world.heightAt(spec.x, spec.z) + this.lift, spec.z)
    if (spec.sitting !== undefined) {
      this.figure.motion.mode = 'sit'
      this.figure.motion.seat = spec.sitting
    }
    this.figure.place(this.position, this.yaw)
    world.scene.add(this.figure.object)
    this.block()
  }

  /** Point above the head where balloons attach. */
  readonly crown = (): THREE.Vector3 => this.figure.crown(this.crownPoint)
  private readonly crownPoint = new THREE.Vector3()

  /** Walks somewhere; resolves on arrival. */
  walkTo(points: Waypoint | readonly Waypoint[], pace = 1.6): Promise<void> {
    this.stand()
    this.pace = pace
    this.guide = new Guide('x' in (points as Waypoint) ? [points as Waypoint] : (points as readonly Waypoint[]), 0.35)
    this.arrived?.()
    return new Promise((resolve) => {
      this.arrived = resolve
    })
  }

  stop(): void {
    this.guide = null
    this.speed = 0
    const done = this.arrived
    this.arrived = null
    done?.()
  }

  sit(seat = 0.45): void {
    this.figure.motion.mode = 'sit'
    this.figure.motion.seat = seat
  }

  stand(): void {
    if (this.figure.motion.mode === 'sit') this.figure.motion.mode = 'ground'
  }

  /** Turns the whole body to keep facing something; null lets go. */
  face(target: (() => THREE.Vector3) | THREE.Vector3 | null): void {
    this.faceTo = target === null ? null : typeof target === 'function' ? target : () => target
  }

  turnTo(yaw: number): void {
    this.wantYaw = yaw
  }

  gesture(name: Gesture, hold = false): void {
    this.figure.gesture(name, hold)
  }

  /** Puts the actor somewhere at once. */
  teleport(x: number, z: number, yaw = this.yaw, lift = this.lift): void {
    this.stop()
    this.lift = lift
    this.yaw = yaw
    this.position.set(x, this.world.heightAt(x, z) + lift, z)
    this.figure.place(this.position, yaw)
    this.figure.settle()
    this.block()
  }

  tick(dt: number): void {
    if (this.guide) {
      const step = this.guide.step(this.position.x, this.position.z, this.speed, dt)
      if (step.done) {
        this.stop()
        this.block()
      } else {
        this.speed += (this.pace * Math.hypot(step.x, step.z) - this.speed) * Math.min(1, dt * 6)
        const want = Math.atan2(step.x, -step.z)
        this.yaw = turnTowards(this.yaw, want, 7 * dt)
        this.velocity.set(Math.sin(this.yaw) * this.speed, 0, -Math.cos(this.yaw) * this.speed)
        this.position.x += this.velocity.x * dt
        this.position.z += this.velocity.z * dt
        this.position.y = this.world.heightAt(this.position.x, this.position.z) + this.lift
        if (this.unblock) {
          this.unblock()
          this.unblock = null
        }
        return
      }
    }
    this.speed = 0
    this.velocity.set(0, 0, 0)
    let want = this.wantYaw
    if (this.faceTo) {
      const p = this.faceTo()
      want = Math.atan2(p.x - this.position.x, -(p.z - this.position.z))
    }
    if (want !== null) this.yaw = turnTowards(this.yaw, want, 4.5 * dt)
  }

  frame(dt: number, player: THREE.Vector3, viewer: THREE.Vector3): void {
    const far = this.position.distanceToSquared(viewer)
    this.figure.object.visible = far < 260 * 260
    if (!this.figure.object.visible) return
    const f = this.figure
    f.motion.speed = this.speed
    f.motion.velocity.copy(this.velocity)
    f.object.position.copy(this.position)
    f.object.rotation.y = -this.yaw
    if (this.curious) {
      const d = Math.hypot(player.x - this.position.x, player.z - this.position.z)
      f.gaze = d < 7 ? this.gazePoint.set(player.x, player.y + 1.6, player.z) : null
    }
    f.update(dt)
  }
  private readonly gazePoint = new THREE.Vector3()

  dispose(): void {
    this.stop()
    this.unblock?.()
    this.unblock = null
    this.world.scene.remove(this.figure.object)
    this.figure.dispose()
  }

  private block(): void {
    this.unblock?.()
    const { x, y, z } = this.position
    this.unblock = this.world.block({ x, z, radius: 0.34, bottom: y - 0.4, top: y + 1.8 })
  }
}
