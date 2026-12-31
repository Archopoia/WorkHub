import type * as THREE from 'three'
import { Butterflies, Dust, Flock, Litter, Lizards, regionLandmark, Rocks, SkyGiant, Vegetation } from '@/engine/nature'
import type { World } from '@/engine/World'
import type { Resident } from '@/game/Game'
import { bedDistance } from '@/world/heightfield'
import { LAND, SPOTS } from '@/world/land'

/** Metres kept free of rock around level ground, and beside the bed of the river. */
const ROOM = 14
const BANK = 11

/** What grows, lies about and lives in the open land. */
export class Nature implements Resident {
  private readonly rocks: Rocks
  private readonly plants: Vegetation
  private readonly litter: Litter
  private readonly dust = new Dust()
  private readonly flock: Flock
  private readonly giant = new SkyGiant({ seed: 2 })
  private readonly lizards: Lizards
  private readonly butterflies: Butterflies

  /** `taken`: ground on which something stands, so that nothing may grow or lie there. */
  constructor(
    private readonly world: World,
    private readonly camera: THREE.Camera,
    taken: (x: number, z: number) => boolean,
  ) {
    // Rocks first: plants and litter keep out of whatever blocks the way.
    this.rocks = new Rocks(world, {
      seed: LAND.seed,
      keepClear: (x, z) => SPOTS.some((s) => Math.hypot(x - s.x, z - s.z) < s.room + ROOM) || bedDistance(LAND, x, z) < BANK,
    })
    this.plants = new Vegetation(world, { seed: 5, avoid: taken })
    this.litter = new Litter(world, { seed: 5, avoid: taken })
    this.flock = new Flock(world, { seed: 2 })
    this.lizards = new Lizards(world, { seed: 2, dust: this.dust })
    this.butterflies = new Butterflies(world, { seed: 2 })
    for (const { object } of [this.dust, this.flock, this.giant, this.lizards, this.butterflies]) world.scene.add(object)
  }

  frame(dt: number, _time: number, player: THREE.Vector3, viewer: THREE.Vector3): void {
    const { x, z } = player
    this.rocks.update(this.camera)
    this.plants.update(viewer.x, viewer.z, dt, Math.hypot(viewer.x - x, viewer.z - z))
    this.litter.update(viewer.x, viewer.z, dt)
    this.flock.update(dt, x, z)
    this.giant.update(dt, x, this.world.heightAt(x, z), z)
    this.lizards.update(dt, x, z)
    this.butterflies.update(dt, x, z, viewer)
    this.dust.update(dt)
  }

  /** Looks at the ground again after something was built or taken away. */
  refresh(x: number, z: number, radius: number): void {
    this.plants.refresh(x, z, radius)
    this.litter.refresh(x, z, radius)
  }

  dispose(): void {
    for (const { object } of [this.rocks, this.plants, this.litter, this.dust, this.flock, this.giant, this.lizards, this.butterflies]) object.removeFromParent()
  }
}

/** Where the landmark of the k-th direction stands, for whatever has to keep away from it. */
export const landmarks = Array.from({ length: 8 }, (_, k) => regionLandmark(k))
