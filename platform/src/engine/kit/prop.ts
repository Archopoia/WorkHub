import * as THREE from 'three'
import type { World } from '@/engine/World'
import type { Solid } from '@/engine/player/Mover'

/** Something that blocks the way, in the coordinates of its prop (y = 0 is the ground). */
export interface LocalSolid {
  x: number
  z: number
  radius?: number
  half?: readonly [number, number]
  yaw?: number
  bottom?: number
  top: number
  /** The player can stand on top of it. */
  walkable?: boolean
  /** Height of the surface at a point of the solid, in its own axes, for steps and basins; never above `top`. */
  relief?(x: number, z: number): number
}

/** Anything built: how it looks, what it blocks, how it moves. Its front faces +z. */
export interface Prop {
  object: THREE.Object3D
  solids: LocalSolid[]
  /** Called every drawn frame when the prop moves on its own. */
  update?(dt: number, time: number): void
}

export interface Placed<P extends Prop = Prop> {
  prop: P
  object: THREE.Object3D
  remove(): void
}

/** Turns local x, z into world x, z for something standing at (ox, oz) with rotation.y = yaw. */
export function toWorld(ox: number, oz: number, yaw: number, x: number, z: number): [number, number] {
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  return [ox + x * c + z * s, oz - x * s + z * c]
}

/**
 * Stands a prop on the ground and registers what it blocks.
 * `yaw` is the usual three.js rotation.y; `lift` raises it above the ground.
 */
export function place<P extends Prop>(world: World, prop: P, x: number, z: number, yaw = 0, lift = 0): Placed<P> {
  const y = world.heightAt(x, z) + lift
  prop.object.position.set(x, y, z)
  prop.object.rotation.y = yaw
  world.scene.add(prop.object)
  const undo = prop.solids.map((s) => {
    const [wx, wz] = toWorld(x, z, yaw, s.x, s.z)
    const solid: Solid = { x: wx, z: wz, bottom: y + (s.bottom ?? -4), top: y + s.top }
    if (s.radius !== undefined) solid.radius = s.radius
    if (s.half) {
      solid.half = s.half
      solid.yaw = yaw + (s.yaw ?? 0)
    }
    if (s.walkable) solid.walkable = true
    const { relief } = s
    if (relief) solid.relief = (lx, lz) => y + relief(lx, lz)
    return world.block(solid)
  })
  return {
    prop,
    object: prop.object,
    remove: () => {
      world.scene.remove(prop.object)
      for (const u of undo) u()
    },
  }
}
