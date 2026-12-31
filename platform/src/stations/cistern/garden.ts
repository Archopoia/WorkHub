import * as THREE from 'three'
import { createRng, type Rng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { waterline } from '@/engine/kit/terraces/pool'
import * as flora from '@/engine/nature/flora'
import { instanced, tintedInk } from '@/engine/nature/instancing'
import { Sculpt } from '@/engine/nature/Sculpt'
import { paint } from '@/engine/render/palette'
import { smoothstep } from '@/world/noise'
import { BEDS, CROWN, HALF, type Lay } from './layout'
import type { Garden } from './story'

/** Everything green in the garden, drawn in one go per kind of plant, however many terraces there are. */

type Kind = 'palm' | 'umbrella' | 'bottle' | 'shrub' | 'marsh' | 'grass' | 'disc' | 'globe' | 'agave' | 'pad' | 'lotus'

const KINDS: Record<Kind, { make: () => THREE.BufferGeometry; sway: number; flat: number }> = {
  palm: { make: flora.palm, sway: 0.004, flat: 0.52 },
  umbrella: { make: flora.umbrellaTree, sway: 0.004, flat: 0.52 },
  bottle: { make: flora.bottleTree, sway: 0.002, flat: 0.52 },
  shrub: { make: flora.bigLeafShrub, sway: 0.02, flat: 0.52 },
  marsh: { make: flora.marsh, sway: 0.03, flat: 0.52 },
  grass: { make: flora.grass, sway: 0.08, flat: 0.52 },
  disc: { make: flora.discFlower, sway: 0.06, flat: 0.52 },
  globe: { make: flora.globeFlower, sway: 0.05, flat: 0.52 },
  agave: { make: flora.agave, sway: 0, flat: 0.52 },
  pad: { make: pad, sway: 0, flat: 0.6 },
  lotus: { make: lotus, sway: 0, flat: 0.6 },
}

/** A sort of plant in one garden: how many on each side, how tall, and its colours. */
interface Sort {
  kind: Kind
  each: number
  size: readonly [number, number]
  tints: readonly string[]
}

const GREENS = [PAINT.leaf, PAINT.jade, PAINT.moss] as const

/** What grows where, from the tallest to the smallest. */
const PLANTING: Record<Garden['id'], readonly Sort[]> = {
  figs: [
    { kind: 'umbrella', each: 2, size: [0.62, 0.8], tints: [PAINT.leaf, PAINT.jade] },
    { kind: 'shrub', each: 5, size: [0.7, 1.1], tints: GREENS },
    { kind: 'globe', each: 7, size: [0.6, 0.9], tints: [PAINT.plum, PAINT.crimson] },
  ],
  reeds: [
    { kind: 'umbrella', each: 1, size: [0.55, 0.65], tints: [PAINT.lemon] },
    { kind: 'marsh', each: 7, size: [0.8, 1.35], tints: [PAINT.jade, PAINT.leaf] },
    { kind: 'grass', each: 7, size: [0.8, 1.3], tints: [PAINT.lemon, PAINT.leaf] },
    { kind: 'disc', each: 4, size: [0.7, 1], tints: [PAINT.cream] },
  ],
  herbs: [
    { kind: 'bottle', each: 1, size: [0.6, 0.7], tints: [PAINT.jade] },
    { kind: 'shrub', each: 4, size: [0.45, 0.7], tints: [PAINT.jade, PAINT.olive] },
    { kind: 'grass', each: 5, size: [0.6, 0.9], tints: [PAINT.leaf, PAINT.jade] },
    { kind: 'disc', each: 10, size: [0.55, 0.85], tints: [PAINT.lavender, PAINT.gold, PAINT.lavender] },
  ],
  vines: [
    { kind: 'umbrella', each: 1, size: [0.55, 0.7], tints: [PAINT.moss] },
    { kind: 'shrub', each: 6, size: [0.7, 1.2], tints: [PAINT.moss, PAINT.leaf] },
    { kind: 'globe', each: 9, size: [0.6, 0.95], tints: [PAINT.crimson, PAINT.coral] },
  ],
  palms: [
    { kind: 'palm', each: 3, size: [0.62, 0.84], tints: [PAINT.leaf, PAINT.jade] },
    { kind: 'agave', each: 4, size: [0.6, 0.9], tints: [PAINT.jade] },
    { kind: 'disc', each: 8, size: [0.6, 0.9], tints: [PAINT.coral, PAINT.gold] },
  ],
  night: [
    { kind: 'bottle', each: 2, size: [0.6, 0.78], tints: [PAINT.lavender, PAINT.mauve] },
    { kind: 'shrub', each: 3, size: [0.6, 0.9], tints: [PAINT.jade] },
    { kind: 'globe', each: 10, size: [0.65, 1.05], tints: [PAINT.lavender, PAINT.plum, PAINT.mauve] },
  ],
}

/** One plant: where it stands, which terrace it belongs to, and how late it comes. */
interface Stand {
  kind: Kind
  slot: number
  k: number
  at: THREE.Vector3
  yaw: number
  size: number
  late: number
}

const POOL_OF = new THREE.Vector3()

export class Greens {
  readonly object = new THREE.Group()
  private readonly stands: Stand[] = []
  private readonly meshes = new Map<Kind, THREE.InstancedMesh>()
  private readonly grown: number[]
  private readonly matrix = new THREE.Matrix4()
  private readonly turn = new THREE.Quaternion()
  private readonly scale = new THREE.Vector3()

  /** `lays` from the road upwards with the garden that grows on each; behind them, palms on the rock around the crown. */
  constructor(seed: number, lays: ReadonlyArray<{ lay: Lay; garden: Garden['id']; wish: readonly number[] }>) {
    const rng = createRng(seed).fork('greens')
    const tints = new Map<Kind, string[]>()
    const plant = (kind: Kind, k: number, at: THREE.Vector3, size: number, tint: string, late: number, yaw = rng.range(0, 6.3)): void => {
      const list = tints.get(kind) ?? []
      tints.set(kind, list)
      this.stands.push({ kind, slot: list.length, k, at, yaw, size, late })
      list.push(tint)
    }
    lays.forEach(({ lay, garden, wish }, k) => {
      for (const side of [-1, 1]) this.bed(rng, PLANTING[garden], k, lay, side, plant)
      // Lilies on the water, away from the turtles and their steps.
      lay.pools.forEach((x, o) => {
        const y = lay.top + waterline(wish[o] as number)
        const reach = 0.7 + (wish[o] as number) * 0.4
        const start = rng.range(0, 6)
        const count = rng.int(3, 5)
        for (let i = 0; i < count; i++) {
          const a = start + (i / count) * 2.6
          const r = reach * rng.range(0.55, 0.95)
          const at = new THREE.Vector3(x + Math.sin(a) * r, y + 0.02, lay.z + Math.cos(a) * r * 0.75 + 0.35)
          plant('pad', k, at, rng.range(0.75, 1.25), i % 2 ? PAINT.leaf : PAINT.jade, 0.3 + 0.1 * i)
          if (i === 1) plant('lotus', k, at.clone().add(POOL_OF.set(0.26, 0.02, -0.1)), 1, garden === 'night' ? PAINT.lavender : PAINT.rose, 0.8)
        }
      })
    })
    const top = lays.length
    for (const [x, z, y, size] of [[-15, -8.5, CROWN.top, 0.9], [15.5, -5.2, CROWN.top, 0.8], [-17.6, 3.5, CROWN.top, 0.62], [17.6, 2, CROWN.top, 0.7]] as const) {
      plant('palm', top, new THREE.Vector3(x, y - 0.1, CROWN.z + Math.max(z, -4.6)), size, rng.pick([PAINT.leaf, PAINT.jade]), rng.range(0, 0.4))
    }

    for (const [kind, list] of tints) {
      const { make, sway, flat } = KINDS[kind]
      const mesh = instanced(make(), tintedInk({ vertexColors: true, sway, glow: flat, hatch: 1 - flat }), list.length, `garden ${kind}`)
      mesh.count = list.length
      mesh.castShadow = kind !== 'pad' && kind !== 'lotus'
      list.forEach((tint, i) => mesh.setColorAt(i, paint(tint).clone().multiplyScalar(0.94 + 0.12 * ((i * 0.37) % 1))))
      this.meshes.set(kind, mesh)
      this.object.add(mesh)
    }
    this.grown = Array.from({ length: top + 1 }, () => -1)
    for (let k = 0; k <= top; k++) this.grow(k, 0)
  }

  /** How green one terrace is, 0 to 1; the number after the last one is the crown. */
  grow(k: number, value: number): void {
    if (this.grown[k] === value) return
    this.grown[k] = value
    for (const s of this.stands) {
      if (s.k !== k) continue
      const u = smoothstep(s.late * 0.55, 0.45 + s.late * 0.55, value)
      // They shoot up a little too far and settle.
      const size = u === 0 ? 0 : s.size * (u + 0.1 * Math.sin(u * Math.PI))
      const mesh = this.meshes.get(s.kind) as THREE.InstancedMesh
      this.turn.setFromAxisAngle(UP, s.yaw)
      this.scale.set(size * (0.6 + 0.4 * u), size, size * (0.6 + 0.4 * u))
      mesh.setMatrixAt(s.slot, this.matrix.compose(s.at, this.turn, this.scale))
      mesh.instanceMatrix.needsUpdate = true
    }
    for (const [kind, mesh] of this.meshes) mesh.visible = this.stands.some((s) => s.kind === kind && (this.grown[s.k] ?? 0) > 0)
  }

  /** One long bed at the side of a terrace: tall things with room between them, the small ones in little companies at their feet. */
  private bed(rng: Rng, sorts: readonly Sort[], k: number, lay: Lay, side: number, plant: (kind: Kind, k: number, at: THREE.Vector3, size: number, tint: string, late: number) => void): void {
    const [from, to] = BEDS
    const long = to - from
    const shift = rng.range(-0.8, 0.8)
    sorts.forEach(({ kind, each, size, tints }, row) => {
      for (let i = 0; i < each; i++) {
        const u = (i + 0.5) / each + (row === 0 ? 0 : 0.21 * row)
        const z = from + 0.6 + (((u % 1) * (long - 1.2) + shift + long) % (long - 1.2))
        const at = new THREE.Vector3((HALF - 1.02 + (row === 0 ? 0.12 : rng.range(-0.42, 0.5))) * side, lay.top + 0.24, lay.z + z)
        plant(kind, k, at, rng.range(size[0], size[1]), rng.pick([...tints]), row === 0 ? 0.35 + 0.2 * rng.range(0, 1) : rng.range(0, 0.9))
      }
    })
  }
}

const UP = new THREE.Vector3(0, 1, 0)

/** A round leaf that lies on the water, with a notch to its stalk. */
function pad(): THREE.BufferGeometry {
  const s = new Sculpt('#ffffff')
  s.plate([0, 0, 0], 0.42, { rise: 0.012, crown: 1, drop: 0.03, sides: 18, scallop: (a) => (Math.abs(a - Math.PI) < 0.24 ? 0.2 : 1), top: ['#ffffff', '#e9f3e4'], under: ['#c9d8c0'], part: 1 })
  return s.build()
}

/** A water lily just open. */
function lotus(): THREE.BufferGeometry {
  const s = new Sculpt('#ffffff')
  for (const [ring, count] of [[0, 7], [1, 5]] as const) {
    for (let i = 0; i < count; i++) {
      const yaw = (i / count) * Math.PI * 2 + ring * 0.4
      s.leaf({ at: [0, 0.02, 0], yaw, length: 0.24 - ring * 0.04, width: 0.075, rise: 0.55 + ring * 0.55, bend: -0.5, color: ring ? '#ffffff' : '#f3dfe4', under: '#ffffff', part: 2 + ring * 8 + i, flat: true })
    }
  }
  s.ball([0, 0.07, 0], 0.045, s.own(PAINT.gold), 30, { sides: 7, rows: 5 })
  return s.build()
}
