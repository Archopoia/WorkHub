import * as THREE from 'three'
import { paint } from '@/engine/render/palette'
import type { World } from '@/engine/World'
import { noise2, smoothstep } from '@/world/noise'
import * as flora from './flora'
import { instanced, tintedInk } from './instancing'
import { REGION_NATURE, regionAt } from './regions'
import { Scatter, type Stand, type Stock } from './Scatter'
import { LAWN } from './turf'

export interface VegetationOptions {
  seed: number
  /** Places that must stay free: buildings, plazas, pools. */
  avoid(x: number, z: number): boolean
}

/** Regional tints as ready colours: [main, second]. */
type Pair = readonly [THREE.Color, THREE.Color]
interface RegionTints {
  palm: Pair
  umbrella: Pair
  bottle: Pair
  leaf: Pair
  grass: Pair
  disc: Pair
  globe: Pair
}

/** Metres within which trees and grass are drawn in full; beyond, fewer lines read better. */
const NEAR_TREES = 48
const NEAR_GRASS = 17

/**
 * Everything that grows. Plants are strewn once and for all by seed; which of them stand,
 * and how tall, follows the life of the land, so opening a spring makes the desert bloom.
 */
export class Vegetation {
  readonly object = new THREE.Group()
  private readonly layers: readonly Scatter[]

  constructor(
    private readonly world: World,
    options: VegetationOptions,
  ) {
    this.object.name = 'vegetation'
    const { seed, avoid } = options
    const tints = REGION_NATURE.map((r) => {
      const pair = (p: readonly [string, string]): Pair => [paint(p[0]), paint(p[1])]
      return { palm: pair(r.palm), umbrella: pair(r.umbrella), bottle: pair(r.bottle), leaf: pair(r.leaf), grass: pair(r.grass), disc: pair(r.disc), globe: pair(r.globe) } satisfies RegionTints
    })
    const tint = (stand: Stand, pair: Pair, second: number, light: number): void => {
      stand.tint.copy(pair[second < 0.24 ? 1 : 0]).multiplyScalar(0.93 + 0.12 * light)
    }
    const plain = (stand: Stand, light: number): void => {
      stand.tint.setScalar(0.93 + 0.12 * light)
    }
    // The smaller the plant, the flatter its colour: hatching on a thumb-sized leaf is only dirt.
    const stock = (geometry: THREE.BufferGeometry, capacity: number, sway: number, shade: number, name: string, flat = 0.52): Stock => {
      const mesh = instanced(geometry, tintedInk({ vertexColors: true, sway, glow: flat, hatch: 1 - flat }), capacity, name)
      this.object.add(mesh)
      return { mesh, shade }
    }

    const floor = new Scatter(world, {
      seed: seed + 1,
      cell: 10,
      sites: 12,
      reach: 70,
      steep: 0.44,
      track: 0.54,
      duck: 4.2,
      avoid,
      stocks: [
        stock(flora.grass(), 160, 0.08, 0, 'grass'),
        stock(flora.discFlower(), 420, 0.06, 0, 'disc flowers'),
        stock(flora.globeFlower(), 420, 0.05, 0, 'globe flowers'),
        stock(flora.dryTuft(), 420, 0.05, 0, 'dry tufts'),
        stock(flora.grassFar(), 900, 0.08, 0, 'far grass'),
      ],
      rule: (stand, roll) => {
        const { x, z } = stand
        const colors = tints[regionAt(x, z, roll(6))] as RegionTints
        stand.reach = 30 + 40 * roll(7)
        stand.room = 0.3
        const size = 0.78 + 0.5 * roll(8)
        stand.wide = size
        stand.tall = size * (0.88 + 0.3 * roll(9))
        stand.lean = 0.12 * roll(10)
        stand.pace = 0.8 + 0.5 * roll(11)
        // Two sites in twelve belong to the dry season.
        if (stand.index > 9) {
          if (noise2(x / 31, z / 31, seed + 21) < 0.08 + 0.3 * roll(12)) return
          stand.near = 3
          stand.wide = size * 1.15
          stand.low = -1
          stand.high = 0.12 + 0.3 * roll(13)
          plain(stand, roll(14))
          return
        }
        // Flowers stand in drifts of one colour, grass fills what is left.
        const drift = noise2(x / 17, z / 17, seed + 22)
        if (drift > 0.12 && stand.index < 6) {
          const globes = noise2(x / 48, z / 48, seed + 23) > 0
          stand.reach = 26 + 26 * roll(7)
          stand.near = globes ? 2 : 1
          const second = noise2(x / 26, z / 26, seed + 24) > 0.22 ? 0 : 1
          tint(stand, globes ? colors.globe : colors.disc, second, roll(14))
          stand.low = LAWN + 0.06 + 0.14 * roll(12)
          stand.high = 9
          stand.bloom = 0.12 + 0.42 * roll(13)
          return
        }
        stand.near = 0
        stand.far = 4
        stand.split = NEAR_GRASS
        tint(stand, colors.grass, roll(12), roll(14))
        stand.low = LAWN + 0.02 + 0.42 * roll(13) * roll(13)
        stand.high = 9
      },
    })

    const bush = new Scatter(world, {
      seed: seed + 2,
      cell: 24,
      sites: 6,
      reach: 160,
      steep: 0.4,
      track: 0.25,
      duck: 5,
      avoid,
      stocks: [
        stock(flora.bigLeafShrub(), 260, 0.03, 52, 'shrubs'),
        stock(flora.reeds(), 200, 0.05, 40, 'reeds'),
        stock(flora.waterPlant(), 160, 0.03, 40, 'water plants'),
        stock(flora.vineMound(), 48, 0, 90, 'mounds', 0.3),
        stock(flora.agave(), 150, 0, 52, 'agaves'),
        stock(flora.columnSucculent(), 110, 0, 80, 'columns', 0.24),
        stock(flora.thornBush(), 140, 0.01, 52, 'thorn bushes'),
      ],
      rule: (stand, roll) => {
        const { x, z } = stand
        const k = regionAt(x, z, roll(6))
        const colors = tints[k] as RegionTints
        const grove = noise2(x / 58, z / 58, seed + 31)
        const size = 0.82 + 0.5 * roll(8)
        stand.reach = 90 + 70 * roll(7)
        stand.room = 1.1
        stand.wide = size
        stand.tall = size * (0.9 + 0.25 * roll(9))
        stand.pace = 1.1 + 0.6 * roll(11)
        stand.high = 9
        if (stand.index === 0) {
          // A mound every few cells; it hides a ring of the old waterworks.
          if (roll(12) > 0.16) return
          stand.near = 3
          stand.wide = stand.tall = 0.85 + 0.55 * roll(8)
          stand.room = 2.6
          stand.trunk = 1.5 * stand.wide
          stand.reach = 160
          stand.low = LAWN + 0.12 + 0.3 * roll(13)
          stand.pace = 2.2
          stand.sink = 0.12
          plain(stand, roll(14))
          return
        }
        if (stand.index < 3) {
          // Marsh: only where the ground is truly wet, in belts.
          const marsh = smoothstep(-0.1, 0.5, noise2(x / 21, z / 21, seed + 32))
          stand.near = noise2(x / 12, z / 12, seed + 33) + 0.5 * (roll(12) - 0.5) > 0 ? 1 : 2
          stand.low = LAWN
          stand.damp = 0.98 - 0.32 * marsh
          stand.lean = 0.1 * roll(10)
          tint(stand, colors.leaf, roll(12), roll(14))
          return
        }
        if (stand.index === 3) {
          // The frontier between sand and green; never seen from the middle of a meadow.
          stand.reach = 80 + 40 * roll(7)
          const w = (REGION_NATURE[k] as (typeof REGION_NATURE)[number]).hardy
          const r = roll(12)
          stand.near = r < w.agave ? 4 : r < w.agave + w.column ? 5 : 6
          if (stand.near === 5) {
            stand.wide = 0.75 + 0.45 * roll(8)
            stand.tall = stand.wide * (0.75 + 0.6 * roll(9))
            stand.trunk = 0.45 * stand.wide
          }
          // A few brave ones stand in the bare desert, the rest waits for the first water.
          const brave = grove > 0.1 && roll(15) < 0.32
          stand.low = brave ? -1 : 0.08 + 0.26 * roll(13)
          stand.high = 0.5 + 0.7 * roll(16)
          plain(stand, roll(14))
          return
        }
        // Shrubs keep to the edges of the groves.
        if (Math.abs(grove - 0.08) > 0.1 + 0.3 * roll(12)) return
        stand.near = 0
        stand.low = LAWN + 0.06 + 0.4 * roll(13)
        tint(stand, colors.leaf, roll(16), roll(14))
      },
    })

    const tree = new Scatter(world, {
      seed: seed + 3,
      cell: 60,
      sites: 9,
      reach: 420,
      steep: 0.36,
      track: 0.06,
      duck: 0,
      avoid,
      stocks: [
        stock(flora.palm(), 40, 0.011, 999, 'palms', 0.4),
        stock(flora.umbrellaTree(), 40, 0.007, 999, 'umbrella trees', 0.4),
        stock(flora.bottleTree(), 40, 0.006, 999, 'bottle trees', 0.34),
        stock(flora.palmFar(), 620, 0.011, 210, 'far palms', 0.4),
        stock(flora.umbrellaTreeFar(), 620, 0.007, 210, 'far umbrella trees', 0.4),
        stock(flora.bottleTreeFar(), 620, 0.006, 210, 'far bottle trees', 0.34),
        stock(flora.deadTree(), 60, 0, 160, 'dead trees', 0.2),
      ],
      rule: (stand, roll) => {
        const { x, z } = stand
        const grove = noise2(x / 96, z / 96, seed + 41)
        const k = regionAt(x, z, roll(6))
        const colors = tints[k] as RegionTints
        const giant = roll(9) < 0.07 ? 1.5 : 1
        const size = (0.78 + 0.42 * roll(8)) * giant
        stand.reach = 330 + 90 * roll(7)
        stand.wide = size
        stand.tall = size * (0.92 + 0.22 * roll(10))
        stand.pace = 1.8 + 0.9 * roll(11)
        stand.room = 2.6
        if (stand.index === 4) {
          // Bones of an older forest, bleached and alone.
          if (roll(12) > 0.2) return
          stand.near = 6
          stand.low = -1
          stand.high = 0.2 + 0.5 * roll(13)
          stand.trunk = 0.45 * size
          stand.reach = 300
          plain(stand, roll(14))
          return
        }
        // Groves with open lawns between them.
        if (grove < -0.12 + 0.34 * roll(12)) return
        const w = (REGION_NATURE[k] as (typeof REGION_NATURE)[number]).trees
        const pick = Math.min(1, Math.max(0, 0.5 + noise2(x / 70, z / 70, seed + 42) * 0.7 + (roll(16) - 0.5) * 0.5))
        const kind = pick < w.palm ? 0 : pick < w.palm + w.umbrella ? 1 : 2
        stand.near = kind
        stand.far = kind + 3
        stand.split = NEAR_TREES
        stand.trunk = (kind === 2 ? 1.35 : 0.42) * size
        stand.low = LAWN + 0.1 + 0.42 * roll(13)
        stand.high = 9
        tint(stand, kind === 0 ? colors.palm : kind === 1 ? colors.umbrella : colors.bottle, roll(15), roll(14))
      },
    })

    this.layers = [floor, bush, tree]
    world.scene.add(this.object)
  }

  /** Follows the viewer (the camera, so that nothing grows right in front of it) and the life of the land; call once per drawn frame. */
  update(viewerX: number, viewerZ: number, dt: number): void {
    for (const l of this.layers) l.update(viewerX, viewerZ, dt)
  }

  /** Thins everything out for slow machines, 0.3..1; trees are spared longest. */
  setDensity(share: number): void {
    const [floor, bush, tree] = this.layers as readonly [Scatter, Scatter, Scatter]
    floor.setDensity(share)
    bush.setDensity(0.25 + 0.75 * share)
    tree.setDensity(0.5 + 0.5 * share)
  }

  /** Clears plants out of the way after something was built, or brings them back after it is gone. */
  refresh(x: number, z: number, radius: number): void {
    for (const l of this.layers) l.refresh(x, z, radius)
  }

  dispose(): void {
    this.world.scene.remove(this.object)
    for (const l of this.layers) l.dispose()
  }
}
