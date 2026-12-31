import type * as THREE from 'three'
import type { Figure } from '@/engine/figure/Figure'
import { turnTowards } from './Mover'

/** Id of the player's own body among all that work. */
export const PLAYER = 'player'

/** A spot for the feet and a heading (radians, 0 looks along -z). */
export interface Stance {
  x: number
  z: number
  yaw: number
}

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
