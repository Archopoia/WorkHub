import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import { paint } from '@/engine/render/palette'
import type { World } from '@/engine/World'
import { noise2 } from '@/world/noise'
import { stone } from './formations'
import { instanced, tintedInk } from './instancing'
import { REGION_NATURE, regionAt } from './regions'
import { Scatter, type Stock } from './Scatter'
import { Sculpt, blend } from './Sculpt'

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)
const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Matrix4 =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1))

/** One stone the size of a loaf, half sunk in the sand. */
export function cobble(): THREE.BufferGeometry {
  return new Sculpt().add(stone(31, 0.44, 0.25, 0.34, 10, 6), '#fbf7f4', 0, at(0, 0.09, 0)).build()
}

/** Three stones the wind has laid side by side. */
export function cobbles(): THREE.BufferGeometry {
  return new Sculpt()
    .add(stone(32, 0.36, 0.27, 0.3, 10, 6), '#fbf7f4', 0, at(0, 0.11, 0))
    .add(stone(33, 0.22, 0.16, 0.25, 9, 5), '#e2d5dc', 2, at(0.5, 0.05, 0.16, 0, 0.8))
    .add(stone(34, 0.15, 0.11, 0.13, 8, 5), '#fbf7f4', 4, at(0.28, 0.03, 0.46))
    .build()
}

/** Skull and ribs of a small horned grazer. */
export function bones(): THREE.BufferGeometry {
  const s = new Sculpt()
  const { bone, cream, plum } = PAINT
  s.tube([V(-0.05, 0.2, -0.12), V(0, 0.22, 0.05), V(0.03, 0.16, 0.26), V(0.05, 0.07, 0.47)], (t) => 0.15 * Math.pow(1 - t, 0.7) + 0.045, { color: bone, part: 0, sides: 9, steps: 6, cap: true, oval: 0.8 })
  for (const side of [-1, 1]) {
    s.tube([V(side * 0.08, 0.3, -0.06), V(side * 0.28, 0.42, -0.14), V(side * 0.4, 0.64, -0.1), V(side * 0.3, 0.84, 0.02)], (t) => 0.085 * (1 - t * 0.85), { color: cream, part: 2 + side, sides: 6, steps: 7, point: true })
    s.ball([side * 0.115, 0.235, 0.09], 0.05, plum, 6, { sides: 7, rows: 4, squash: [0.5, 1, 1.1] })
  }
  // Three stout ribs instead of many thin ones, which the pen would close into a black comb.
  for (let i = 0; i < 3; i++) {
    const z = -0.5 - i * 0.37
    const h = 0.54 - 0.09 * Math.abs(i - 0.6)
    s.tube([V(-0.36, -0.1, z), V(-0.33, h * 0.66, z - 0.03), V(-0.04, h, z - 0.06), V(0.25, h * 0.72, z - 0.03), V(0.35, h * 0.3, z)], (t) => 0.095 - 0.04 * t, { color: i % 2 ? cream : bone, part: 8 + i, sides: 6, steps: 8, cap: true })
  }
  return s.build()
}

/** Neck of an old storage jar that sticks out of the sand, with two pieces that broke off. */
export function shards(): THREE.BufferGeometry {
  const s = new Sculpt()
  const { terracotta, turquoise, bone, night } = PAINT
  const clay = blend(terracotta, PAINT.coral, 0.25)
  const lean = at(0, -0.18, 0, 0.5, 0, -0.42)
  s.lathe([[0.52, 0], [0.5, 0.16], [0.44, 0.27], [0.3, 0.38], [0.21, 0.45], [0.2, 0.58], [0.27, 0.64], [0.27, 0.69], [0.19, 0.69], [0.15, 0.6]], { colors: [clay, turquoise, clay, clay, clay, clay, bone, bone, night], part: 0, sides: 16, matrix: lean })
  s.lathe([[0.155, 0.6], [0.0001, 0.59]], { colors: [night], part: 4, sides: 16, matrix: lean })
  // One of its two handles is left.
  s.tube([V(0.2, 0.52, 0), V(0.42, 0.55, 0), V(0.5, 0.4, 0), V(0.43, 0.24, 0)].map((p) => p.applyMatrix4(lean)), () => 0.036, { color: clay, part: 6, sides: 6, steps: 8 })
  const piece = (x: number, z: number, yaw: number, size: number, tint: string, part: number): void => {
    s.leaf({ at: [x, 0.03, z], yaw, length: size, width: size * 0.46, rise: 0.5, bend: 0.85, steps: 3, outline: (t) => 0.75 + 0.35 * Math.sin(t * 5 + part), fold: -0.18, color: tint, under: clay, part, flat: true })
  }
  piece(-0.52, 0.34, 0.6, 0.38, turquoise, 8)
  piece(0.36, 0.62, 2.3, 0.3, clay, 10)
  return s.build()
}

/** Cog of the dead waterworks, sunk to its axle. */
export function cog(): THREE.BufferGeometry {
  const teeth = 9
  const shape = new THREE.Shape()
  const point = (a: number, r: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r]
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2
    const step = (Math.PI * 2) / teeth
    // Two neighbours have lost their tips.
    const tip = i === 3 || i === 4 ? 0.57 : 0.72
    if (i === 0) shape.moveTo(...point(a, 0.54))
    shape.lineTo(...point(a + step * 0.4, 0.54))
    shape.lineTo(...point(a + step * 0.5, tip))
    shape.lineTo(...point(a + step * 0.88, tip))
    shape.lineTo(...point(a + step, 0.54))
  }
  const hole = new THREE.Path()
  hole.absarc(0, 0, 0.3, 0, Math.PI * 2, true)
  shape.holes.push(hole)
  const s = new Sculpt()
  const lean = at(0, 0.16, 0, -0.42, 0.3, 0.2)
  const verdigris = blend(PAINT.turquoise, PAINT.cream, 0.42)
  s.add(new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: false, curveSegments: 18 }).translate(0, 0, -0.12), verdigris, 0, lean)
  s.add(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 12).rotateX(Math.PI / 2), PAINT.gold, 2, lean.clone())
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.BoxGeometry(0.22, 0.12, 0.14).translate(0.21, 0, 0).rotateZ((i * Math.PI * 2) / 3 + 0.3)
    s.add(spoke, verdigris, 4 + i, lean.clone())
  }
  return s.build()
}

export interface LitterOptions {
  seed: number
  /** Places kept tidy: buildings, squares, pools. */
  avoid(x: number, z: number): boolean
}

/** What lies about in the sand near the viewer: stones, now and then bones, a broken jar, a cog. */
export class Litter {
  readonly object = new THREE.Group()
  private readonly scatter: Scatter

  constructor(
    private readonly world: World,
    options: LitterOptions,
  ) {
    this.object.name = 'litter'
    const { seed, avoid } = options
    const rocks = REGION_NATURE.map(({ rock }) => [paint(blend(rock[0], PAINT.sand, 0.25)), paint(blend(rock[1], PAINT.sand, 0.25))] as const)
    const stock = (geometry: THREE.BufferGeometry, capacity: number, name: string): Stock => {
      const mesh = instanced(geometry, tintedInk({ vertexColors: true, glow: 0.2, hatch: 0.7 }), capacity, name)
      this.object.add(mesh)
      return { mesh, shade: 34 }
    }
    this.scatter = new Scatter(world, {
      seed: seed + 5,
      cell: 13,
      sites: 6,
      reach: 62,
      steep: 0.5,
      track: 0.4,
      gather: 0.45,
      hug: true,
      avoid,
      stocks: [stock(cobble(), 260, 'stones'), stock(cobbles(), 160, 'heaps'), stock(bones(), 24, 'bones'), stock(shards(), 24, 'jars'), stock(cog(), 24, 'cogs')],
      rule: (stand, roll) => {
        const { x, z } = stand
        stand.low = -1
        stand.high = 9
        stand.pace = 0.6
        stand.room = 0.5
        stand.tint.setScalar(0.95 + 0.09 * roll(14))
        if (stand.index === 0) {
          // The rare finds: one cell in seven holds something that was once alive or in use.
          const find = roll(12)
          if (find > 0.15) return
          stand.near = find < 0.055 ? 2 : find < 0.11 ? 3 : 4
          stand.wide = stand.tall = 0.9 + 0.55 * roll(8)
          stand.lean = 0.12 * roll(10)
          stand.reach = (stand.near === 3 ? 38 : 28) * stand.wide
          stand.trunk = 0.5 * stand.wide
          stand.top = 0.65 * stand.tall
          return
        }
        // Stones lie in loose fields, with empty sand between them.
        if (noise2(x / 34, z / 34, seed + 51) < -0.08 + 0.75 * roll(12)) return
        stand.near = roll(13) < 0.68 ? 0 : 1
        const pair = rocks[regionAt(x, z, roll(6))] as (typeof rocks)[number]
        stand.tint.multiply(pair[roll(15) < 0.7 ? 0 : 1])
        // Mostly small; one in eight reaches a person's knee.
        const size = roll(8) > 0.87 ? 1.5 + 0.9 * roll(9) : 0.42 + 0.7 * roll(9)
        stand.wide = size
        stand.tall = size * (0.7 + 0.6 * roll(10))
        // A pebble far away is only a dot of ink.
        stand.reach = (20 + 16 * roll(7)) * (0.6 + 0.5 * size)
        if (size > 1.4) {
          stand.trunk = 0.4 * size
          stand.top = 0.34 * stand.tall
        }
      },
    })
    world.scene.add(this.object)
  }

  /** Follows the viewer; call once per drawn frame. */
  update(viewerX: number, viewerZ: number, dt: number): void {
    this.scatter.update(viewerX, viewerZ, dt)
  }

  /** Thins it out for slow machines, 0.3..1. */
  setDensity(share: number): void {
    this.scatter.setDensity(share)
  }

  /** Looks again at the ground after something was built or removed. */
  refresh(x: number, z: number, radius: number): void {
    this.scatter.refresh(x, z, radius)
  }

  dispose(): void {
    this.world.scene.remove(this.object)
    this.scatter.dispose()
  }
}
