import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import { paint } from '@/engine/render/palette'
import type { World } from '@/engine/World'
import { noise2, smoothstep } from '@/world/noise'
import * as flora from './flora'
import { instanced, tintedInk } from './instancing'
import { REGION_NATURE, regionAt } from './regions'
import { Scatter, type Stand, type Stock } from './Scatter'
import { blend } from './Sculpt'
import { carpet, LAWN, rosy, THICKET, thicket } from './turf'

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

/** Metres within which plants are drawn in full; beyond, fewer lines read better. */
const NEAR_TREES = 48
const NEAR_SHRUBS = 42
const NEAR_MOUNDS = 58
/** Bloom above which a carpet is too thin a fringe to carry flowers. */
const FRINGE = 0.66
/** Height up to which a plant that ducks blocks the way: enough for a walker, too low to push the camera about. */
const WAIST = 1.3

/**
 * Everything that grows. Plants are strewn once and for all by seed; which of them stand,
 * and how tall, follows the life of the land, so opening a spring makes the desert bloom.
 *
 * The picture is composed in masses: grass closes into thickets, flowers fill the carpets the
 * ground wears, trees gather in groves with shrubs at their feet. What lies between stays an
 * open lawn, because a large quiet area is what lets the drawn things speak.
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

    const straw = [paint(blend(PAINT.sand, PAINT.ochre, 0.3)), paint(blend(PAINT.cream, PAINT.sand, 0.4))] as const
    /** Where trees gather, about -0.7..0.7; shrubs read it to find the edge of the groves. */
    const grove = (x: number, z: number): number => noise2(x / 96, z / 96, seed + 41)

    const floor = new Scatter(world, {
      seed: seed + 1,
      cell: 10,
      sites: 20,
      reach: 48,
      steep: 0.6,
      track: 0.5,
      gather: 0.5,
      hug: true,
      avoid,
      stocks: [
        stock(flora.grass(), 700, 0.08, 0, 'grass'),
        stock(flora.discFlower(), 420, 0.06, 0, 'disc flowers'),
        stock(flora.globeFlower(), 420, 0.05, 0, 'globe flowers'),
      ],
      rule: (stand, roll) => {
        const { x, z } = stand
        const size = (stand.kin === 0 ? 0.95 : 0.62) + 0.34 * roll(8)
        stand.room = 0.45
        stand.wide = size
        stand.tall = size * (0.9 + 0.3 * roll(9))
        stand.duck = 3.4
        stand.lean = 0.1 * roll(10)
        stand.pace = 0.8 + 0.5 * roll(11)
        // One company in four belongs to the dry season: straw, gone when the green comes.
        if (stand.group === 3) {
          if (noise2(x / 31, z / 31, seed + 21) < 0.14 + 0.2 * roll(12)) return
          stand.near = 0
          stand.reach = (26 + 18 * roll(7)) * (0.4 + 0.6 * size)
          stand.low = -1
          stand.high = 0.12 + 0.3 * roll(13)
          tint(stand, straw, roll(16), roll(14))
          return
        }
        const colors = tints[regionAt(x, z, roll(6))] as RegionTints
        stand.high = 9
        const need = carpet(x, z)
        if (need < FRINGE) {
          const globes = noise2(x / 85, z / 85, seed + 23) > 0
          stand.near = globes ? 2 : 1
          stand.bow = 0.4
          stand.reach = (20 + 14 * roll(7)) * (0.7 + 0.35 * size)
          stand.low = LAWN + 0.06
          stand.bloom = need + 0.02 + 0.08 * roll(12)
          tint(stand, globes ? colors.globe : colors.disc, rosy(x, z) ? 1 : 0, roll(14))
          return
        }
        const depth = thicket(x, z)
        if (depth < THICKET + 0.04 * roll(12)) return
        // Tall in the heart of a thicket and low at its hem, so that the many tufts read as one mass.
        const heart = 0.72 + 0.62 * smoothstep(THICKET, THICKET + 0.2, depth)
        stand.near = 0
        stand.wide *= heart
        stand.tall *= heart
        // The tall would hide whoever walks six metres ahead of the camera, so they duck from further off.
        stand.duck += 2.6 * smoothstep(0.75, 1.3, stand.tall)
        stand.reach = (24 + 14 * roll(7)) * (0.4 + 0.55 * stand.tall)
        stand.low = LAWN + 0.02 + 0.42 * roll(13) * roll(13)
        tint(stand, colors.grass, roll(16), roll(14))
      },
    })

    const bush = new Scatter(world, {
      seed: seed + 2,
      cell: 24,
      sites: 9,
      reach: 160,
      steep: 0.48,
      track: 0.25,
      gather: 0.56,
      hug: true,
      avoid,
      stocks: [
        stock(flora.bigLeafShrub(), 200, 0.02, 52, 'shrubs'),
        stock(flora.marsh(), 120, 0.03, 46, 'marsh'),
        stock(flora.vineMound(), 48, 0, 90, 'mounds', 0.3),
        stock(flora.agave(), 120, 0, 40, 'agaves'),
        stock(flora.columnSucculent(), 90, 0, 90, 'columns'),
        stock(flora.thornBush(), 90, 0.006, 60, 'thorn bushes'),
        stock(flora.bushFar(), 520, 0.02, 0, 'far shrubs'),
        stock(flora.vineMoundFar(), 48, 0, 110, 'far mounds', 0.3),
      ],
      rule: (stand, roll) => {
        const { x, z } = stand
        const k = regionAt(x, z, roll(6))
        const colors = tints[k] as RegionTints
        // One old plant to a company, the others are its children.
        const size = (stand.kin === 0 ? 1.1 : 0.62) + 0.4 * roll(8)
        stand.room = 1.1
        stand.duck = 6.2
        stand.wide = size
        stand.tall = size * (0.9 + 0.25 * roll(9))
        stand.pace = 1.1 + 0.6 * roll(11)
        stand.high = 9
        if (stand.index === 0 && roll(12) < 0.16) {
          // A mound every few cells; it hides a ring of the old waterworks.
          stand.near = 2
          stand.far = 7
          stand.split = NEAR_MOUNDS
          stand.wide = stand.tall = 0.85 + 0.55 * roll(8)
          stand.room = 2.6
          // As firm as a boulder: carved stone must not shrink before the eyes of whoever walks around it.
          stand.duck = 0
          stand.trunk = 1.9 * stand.wide
          stand.top = 1.75 * stand.tall
          stand.reach = 140
          stand.low = LAWN + 0.12 + 0.3 * roll(13)
          stand.pace = 2.2
          stand.sink = 0.12
          plain(stand, roll(14))
          return
        }
        // Marsh in belts, only where the ground is truly wet.
        const wet = noise2(x / 21, z / 21, seed + 32)
        if (wet > 0.14) {
          stand.near = 1
          // Thin stems: further off the pen would close them into a blot.
          stand.reach = (26 + 12 * roll(7)) * (0.6 + 0.4 * size)
          stand.bow = 0.35
          stand.low = LAWN
          stand.damp = 0.98 - 0.32 * smoothstep(-0.1, 0.5, wet) - 0.3 * stand.soil
          stand.lean = 0.08 * roll(10)
          tint(stand, colors.leaf, roll(16), roll(14))
          return
        }
        // Gardens of the dry land, one kind to a patch. They give way where the green closes.
        const dry = noise2(x / 44, z / 44, seed + 35)
        if (dry > 0.16) {
          const w = (REGION_NATURE[k] as (typeof REGION_NATURE)[number]).hardy
          const r = Math.min(1, Math.max(0, 0.5 + noise2(x / 52, z / 52, seed + 34) * 0.95 + (roll(12) - 0.5) * 0.12))
          stand.near = r < w.agave ? 3 : r < w.agave + w.column ? 4 : 5
          stand.reach = (36 + 14 * roll(7)) * (0.6 + 0.4 * size)
          if (stand.near === 4) {
            stand.wide = 0.88 * size
            stand.tall = stand.wide * (0.85 + 0.4 * roll(9))
            stand.trunk = 1.25 * stand.wide
            stand.top = WAIST
            stand.room = 1.8
            stand.reach = 96 + 40 * roll(7)
          }
          // The brave stand in the bare desert, the rest waits for the first water.
          const brave = dry > 0.26 && roll(15) < 0.5
          stand.low = brave ? -1 : 0.08 + 0.26 * roll(13)
          stand.high = 0.45 + 0.35 * roll(16)
          plain(stand, roll(14))
          return
        }
        // Shrubs line the groves, with a few in the shade between the trees.
        const inside = grove(x, z) - 0.1
        if (Math.abs(inside) > 0.05 + 0.12 * roll(12) && !(inside > 0 && roll(15) < 0.2)) return
        stand.near = 0
        stand.far = 6
        stand.split = NEAR_SHRUBS
        stand.trunk = 0.75 * size
        stand.top = WAIST
        stand.reach = 100 + 60 * roll(7)
        stand.low = LAWN + 0.06 + 0.4 * roll(13)
        tint(stand, colors.leaf, roll(16), roll(14))
      },
    })

    const tree = new Scatter(world, {
      seed: seed + 3,
      cell: 60,
      sites: 16,
      reach: 420,
      steep: 0.36,
      track: 0.06,
      gather: 0.4,
      hug: false,
      avoid,
      stocks: [
        stock(flora.palm(), 60, 0.011, 999, 'palms', 0.4),
        stock(flora.umbrellaTree(), 60, 0.007, 999, 'umbrella trees', 0.4),
        stock(flora.bottleTree(), 60, 0.006, 999, 'bottle trees', 0.34),
        stock(flora.palmFar(), 620, 0.011, 210, 'far palms', 0.4),
        stock(flora.umbrellaTreeFar(), 620, 0.007, 210, 'far umbrella trees', 0.4),
        stock(flora.bottleTreeFar(), 620, 0.006, 210, 'far bottle trees', 0.34),
        stock(flora.deadTree(), 60, 0, 160, 'dead trees', 0.4),
      ],
      rule: (stand, roll) => {
        const { x, z } = stand
        const k = regionAt(x, z, roll(6))
        const colors = tints[k] as RegionTints
        // The eldest of a clump towers over the others; now and then it is a giant.
        const size = stand.kin === 0 ? (roll(9) < 0.2 ? 1.6 : 1.1) + 0.2 * roll(8) : 0.68 + 0.36 * roll(8)
        stand.reach = 330 + 90 * roll(7)
        stand.wide = size
        stand.tall = size * (0.92 + 0.22 * roll(10))
        stand.pace = 1.8 + 0.9 * roll(11)
        stand.room = 2.6
        if (stand.index === 5) {
          // Bones of an older forest, bleached and alone.
          if (roll(12) > 0.2) return
          stand.near = 6
          stand.low = -1
          stand.high = 0.2 + 0.5 * roll(13)
          stand.trunk = 0.6 * size
          stand.reach = 170
          plain(stand, roll(14))
          return
        }
        // Dense groves with wide lawns between them.
        if (grove(x, z) < 0.06 + 0.3 * roll(12)) return
        const w = (REGION_NATURE[k] as (typeof REGION_NATURE)[number]).trees
        // Mostly one kind to a grove, with a stranger here and there.
        const pick = Math.min(1, Math.max(0, 0.5 + noise2(x / 80, z / 80, seed + 42) * 0.85 + (roll(16) - 0.5) * 0.2))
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

    // The big ones first: the smaller keep out of whatever blocks the way.
    this.layers = [tree, bush, floor]
    world.scene.add(this.object)
  }

  /**
   * Follows the camera and the life of the land; call once per drawn frame. `boom` is the distance over ground
   * from the camera to whoever it follows: low plants in between duck. 0 is first person, where all stand up.
   */
  update(viewerX: number, viewerZ: number, dt: number, boom?: number): void {
    for (const l of this.layers) l.update(viewerX, viewerZ, dt, boom)
  }

  /** Thins everything out for slow machines, 0.3..1; trees are spared longest. */
  setDensity(share: number): void {
    const [tree, bush, floor] = this.layers as readonly [Scatter, Scatter, Scatter]
    tree.setDensity(0.5 + 0.5 * share)
    bush.setDensity(0.25 + 0.75 * share)
    floor.setDensity(share)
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
