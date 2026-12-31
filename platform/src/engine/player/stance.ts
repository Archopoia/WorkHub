import * as THREE from 'three'
import type { Figure, FigureMode } from '@/engine/figure/Figure'
import { turnTowards } from './Mover'

/** Id of the player's own body among all that work. */
export const PLAYER = 'player'

/** A spot for the feet and a heading (radians, 0 looks along -z). */
export interface Stance {
  x: number
  z: number
  yaw: number
}

/** How a body is held while something carries it. */
export interface Posture {
  /** It sits when nothing is said. */
  mode?: FigureMode
  /** Height of the seat above the feet, metres. */
  high?: number
  /** The legs walk along with it, as over a plank that swings. */
  walking?: boolean
}

/** Height of an ordinary seat, metres. */
export const SEAT = 0.45

/** Something that keeps a pair of hands busy: a rope being hauled, a jar being carried. */
export interface HandsOn {
  /** Puts the hands where they belong; asked once per drawn frame, just before the body is drawn. */
  pose(worker: Worker, dt: number): void
  /** Everything that decides something: advances with the world, whether or not a picture is drawn. */
  advance?(worker: Worker, dt: number): void
}

/** A body that can take hold of things: the player's, or that of somebody in the story. */
export interface Worker {
  readonly id: string
  readonly figure: Figure
  /** Feet and heading in the simulation. */
  readonly position: THREE.Vector3
  readonly yaw: number
  /** Feet and heading as they are drawn. */
  readonly shown: THREE.Vector3
  readonly shownYaw: number
  /** Where work holds the body; null lets it walk by itself. */
  hold: Stance | null
  /** Arms are full: slower, and no leaping about. */
  laden: boolean
  /** What the hands are doing; one thing at a time. */
  busy: HandsOn | null
}

/** Pace at which a body steps into a stance, m/s. Hauling itself is always slower. */
const STEP_IN = 3.2

/**
 * Moves feet and heading one step closer to a stance without ever jumping.
 * Writes the velocity it took, so the legs can show it, and returns the new heading.
 */
export function stepInto(position: THREE.Vector3, velocity: THREE.Vector3, yaw: number, stance: Stance, dt: number): number {
  const dx = stance.x - position.x
  const dz = stance.z - position.z
  const d = Math.hypot(dx, dz)
  const step = d > 0 ? Math.min(1, (STEP_IN * dt) / d) : 0
  velocity.set((dx * step) / dt, 0, (dz * step) / dt)
  position.x += dx * step
  position.z += dz * step
  return turnTowards(yaw, stance.yaw, 9 * dt)
}

/** Seconds it takes to get onto something that carries a body. */
const LEAP = 0.45
const AHEAD = new THREE.Vector3()
const LEVEL = new THREE.Euler()

/**
 * A body that is carried by something: a bench that sinks, a raft, a kite. What carries it has its
 * origin where the feet rest and its front along -z; it may move, turn and tilt.
 */
export class Carried {
  /** Where the feet are now, how the body is turned, and its heading. */
  readonly position = new THREE.Vector3()
  readonly turn = new THREE.Quaternion()
  yaw = 0
  private leap = 0
  private readonly from = new THREE.Vector3()
  private readonly upright = new THREE.Quaternion()
  private readonly high: number

  constructor(
    readonly on: THREE.Object3D,
    from: THREE.Vector3,
    yaw: number,
  ) {
    this.from.copy(from)
    this.upright.setFromEuler(LEVEL.set(0, -yaw, 0))
    on.getWorldPosition(this.position)
    // One steps onto what is near and leaps onto what is far.
    this.high = Math.min(0.7, from.distanceTo(this.position) * 0.35)
    this.follow(0)
  }

  /** Goes wherever the thing has gone by now, `dt` seconds later than the last time. */
  follow(dt: number): void {
    this.leap = Math.min(1, this.leap + dt / LEAP)
    const { on, position, turn, leap } = this
    on.getWorldPosition(position)
    on.getWorldQuaternion(turn)
    if (leap < 1) {
      const u = leap * leap * (3 - 2 * leap)
      position.lerpVectors(this.from, position, u)
      position.y += Math.sin(leap * Math.PI) * this.high
      turn.slerpQuaternions(this.upright, turn, u)
    }
    AHEAD.set(0, 0, -1).applyQuaternion(turn)
    this.yaw = Math.atan2(AHEAD.x, -AHEAD.z)
  }
}

/** Whether a body moves against the way it faces. */
export function goesBackwards(velocity: THREE.Vector3, yaw: number): boolean {
  return velocity.x * Math.sin(yaw) - velocity.z * Math.cos(yaw) < -0.15
}

/** Lets go of everything the hands were told, so that only what happens now shows. */
export function freeHands(figure: Figure): void {
  figure.reach.right = null
  figure.reach.left = null
  figure.reach.firm = 1
  figure.motion.strain = 0
  figure.motion.stoop = 0
}
