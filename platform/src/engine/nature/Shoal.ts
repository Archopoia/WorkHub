import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { ink } from '@/engine/render/InkMaterial'
import { clamp, noise2, smoothstep } from '@/world/noise'
import { Sculpt, blend } from './Sculpt'
import { Troupe } from './Troupe'

const LENGTH = 0.95

/** A fish as it looks from above through water: one flat shape with a veil of a tail. */
function fish(): THREE.BufferGeometry {
  const s = new Sculpt()
  const flat = (outline: ReadonlyArray<readonly [z: number, half: number]>, y: number, color: string, part: number): void => {
    const position: number[] = []
    const index: number[] = []
    outline.forEach(([z, half], k) => {
      position.push(-half, y, z, half, y, z)
      if (k === 0) return
      const o = (k - 1) * 2
      index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2)
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
    // Drawn from above only: towards the tail the strip runs backwards.
    g.setIndex(index)
    s.add(g, color, part)
  }
  flat([[0.48, 0.025], [0.42, 0.075], [0.3, 0.115], [0.12, 0.125], [-0.06, 0.1], [-0.2, 0.06], [-0.3, 0.028], [-0.38, 0.075], [-0.5, 0.15], [-0.64, 0.02]], 0, '#ffffff', 0)
  flat([[0.25, 0.012], [0.16, 0.075], [0.04, 0.06], [-0.02, 0.01]], 0.004, blend(PAINT.coral, PAINT.crimson, 0.3), 1)
  flat([[-0.08, 0.01], [-0.14, 0.042], [-0.22, 0.01]], 0.004, blend(PAINT.coral, PAINT.crimson, 0.3), 2)
  for (const side of [-1, 1]) {
    s.leaf({ at: [side * 0.1, -0.002, 0.2], yaw: side * 2.2, length: 0.2, width: 0.05, rise: 0, bend: 0, steps: 2, color: '#ffffff', part: 3 + (side > 0 ? 0 : 1), flat: true })
  }
  return s.build()
}

export interface ShoalOptions {
  seed: number
  /** Middle of the pool, on its surface. */
  x: number
  y: number
  z: number
  /** Radius of open water. */
  radius: number
  count?: number
}

/** Fish that circle in a pool. They keep away from the bank on which somebody stands. */
export class Shoal {
  readonly object: THREE.Object3D
  private readonly troupe: Troupe
  private readonly fishes: Array<{ angle: number; lane: number; phase: number; size: number; way: number }>
  private time = 0
  private shift = 0
  private away = 0
  private stroke = 0
  private readonly matrix = new THREE.Matrix4()
  private readonly turn = new THREE.Quaternion()
  private readonly up = new THREE.Vector3(0, 1, 0)
  private readonly at = new THREE.Vector3()
  private readonly scale = new THREE.Vector3()

  constructor(private readonly options: ShoalOptions) {
    const { seed, radius } = options
    const count = options.count ?? clamp(Math.round(radius * 0.9), 3, 12)
    const rng = createRng(`shoal ${seed}`)
    this.fishes = Array.from({ length: count }, (_, i) => ({ angle: (i / count) * Math.PI * 2 + rng.range(-0.3, 0.3), lane: rng.range(0.34, 0.82), phase: rng.range(0, 6), size: rng.range(0.85, 1.5), way: i % 5 === 4 ? -1 : 1 }))
    const tints = [PAINT.bone, PAINT.coral, PAINT.cream, PAINT.gold].map((c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace))
    this.troupe = new Troupe(fish(), count, ink({ vertexColors: true, glow: 1, line: 0.6 }), tints)
    this.object = this.troupe.mesh
    this.object.name = 'shoal'
  }

  /** `x, z` is where somebody stands who might frighten them. */
  update(dt: number, x: number, z: number): void {
    const { options } = this
    this.time += dt
    const dx = options.x - x
    const dz = options.z - z
    const scare = 1 - smoothstep(options.radius * 1.1, options.radius * 1.1 + 5, Math.hypot(dx, dz))
    this.shift += (scare - this.shift) * Math.min(1, dt * 1.5)
    this.away = Math.atan2(dx, dz)
    this.fishes.forEach((f, i) => {
      const lane = f.lane * (1 - 0.42 * this.shift) + 0.08 * noise2(this.time * 0.12 + i * 9, i, options.seed)
      const speed = (0.55 + 0.35 * noise2(this.time * 0.2 + i * 5, 3, options.seed) + 0.9 * this.shift) / f.size
      const step = (speed * dt) / Math.max(0.6, lane * options.radius)
      f.angle += step * f.way
      f.phase += dt * (3 + speed * 5)
      const r = lane * options.radius
      const push = this.shift * options.radius * 0.34
      this.at.set(options.x + Math.sin(f.angle) * r + Math.sin(this.away) * push, options.y + 0.03 + i * 0.002, options.z + Math.cos(f.angle) * r + Math.cos(this.away) * push)
      this.turn.setFromAxisAngle(this.up, f.angle + (f.way * Math.PI) / 2)
      this.matrix.compose(this.at, this.turn, this.scale.setScalar(f.size))
      this.stroke = f.phase
      this.troupe.pose(i, this.matrix, this.bend)
    })
    this.troupe.commit()
  }

  dispose(): void {
    this.object.removeFromParent()
    this.troupe.dispose()
  }

  private readonly bend = (p: THREE.Vector3): void => {
    const back = (LENGTH / 2 - p.z) / LENGTH
    p.x += Math.sin(this.stroke - back * 4.2) * 0.075 * back * back
  }
}
