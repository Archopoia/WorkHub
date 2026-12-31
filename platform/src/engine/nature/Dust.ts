import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { inkGlobals } from '@/engine/render/InkMaterial'
import { paint } from '@/engine/render/palette'
import { clamp, lerp, smoothstep } from '@/world/noise'
import { instanced, tintedInk } from './instancing'
import { Sculpt, blend } from './Sculpt'

/** Three lumps that read as one little cloud. */
function cloudlet(): THREE.BufferGeometry {
  return new Sculpt()
    .ball([0, 0.1, 0], 0.78, '#ffffff', 0, { sides: 10, rows: 6, squash: [1, 0.86, 1] })
    .ball([0.56, -0.12, 0.2], 0.5, '#ffffff', 0, { sides: 8, rows: 5 })
    .ball([-0.42, -0.16, 0.42], 0.46, '#ffffff', 0, { sides: 8, rows: 5 })
    .build()
}

/** A drop that points where it flies (+y). */
function drop(): THREE.BufferGeometry {
  return new Sculpt().lathe([[0.0001, -1.1], [0.42, -0.62], [0.55, -0.15], [0.36, 0.45], [0.0001, 1.5]], { colors: ['#ffffff'], part: 0, sides: 7 }).build()
}

/** A ring that spreads on water, broad enough to stay pale between its two outlines. */
function ripple(): THREE.BufferGeometry {
  return new Sculpt().add(new THREE.RingGeometry(0.72, 1, 28).rotateX(-Math.PI / 2), '#ffffff', 0).build()
}

/** What is thrown up: position, velocity, age, life and size of every piece, reused in turn. */
class Pool {
  readonly mesh: THREE.InstancedMesh
  /** x, y, z, vx, vy, vz, age, life, size, floor, turn */
  readonly state: Float32Array
  private next = 0
  private alive = 0

  constructor(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    readonly capacity: number,
    name: string,
  ) {
    this.mesh = instanced(geometry, material, capacity, name)
    this.mesh.receiveShadow = false
    this.mesh.visible = false
    this.state = new Float32Array(capacity * FIELDS)
  }

  /** Sends off a free piece, or the oldest one: from where, how fast, for how many seconds, how large. */
  launch(color: THREE.Color, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, floor: number, turn: number): void {
    const i = this.next
    this.next = (this.next + 1) % this.capacity
    const tints = this.mesh.instanceColor as THREE.InstancedBufferAttribute
    tints.setXYZ(i, color.r, color.g, color.b)
    tints.needsUpdate = true
    this.alive = Math.max(this.alive, 1)
    const { state } = this
    const o = i * FIELDS
    state[o] = x
    state[o + 1] = y
    state[o + 2] = z
    state[o + 3] = vx
    state[o + 4] = vy
    state[o + 5] = vz
    state[o + 6] = 0
    state[o + 7] = life
    state[o + 8] = size
    state[o + 9] = floor
    state[o + 10] = turn
  }

  /** Moves every living piece; `draw` writes its matrix from its state. */
  step(dt: number, draw: (o: number, t: number, matrix: THREE.Matrix4) => boolean, matrix: THREE.Matrix4): void {
    if (this.alive === 0) return
    const { state, mesh } = this
    let last = 0
    for (let i = 0; i < this.capacity; i++) {
      const o = i * FIELDS
      const life = state[o + 7] as number
      let shown = false
      if (life > 0) {
        const age = (state[o + 6] as number) + dt
        state[o + 6] = age
        shown = age < life && draw(o, age / life, matrix)
        if (!shown) state[o + 7] = 0
      }
      if (!shown) matrix.makeScale(0, 0, 0)
      else last = i + 1
      mesh.setMatrixAt(i, matrix)
    }
    this.alive = last
    mesh.count = last
    mesh.visible = last > 0
    mesh.instanceMatrix.needsUpdate = true
  }
}

const FIELDS = 11
const SAND = blend(PAINT.sand, PAINT.cream, 0.5)
const FOAM = paint(PAINT.bone)

/**
 * Everything small that is thrown up: puffs of sand under feet, runners and falling stones,
 * drops and rings of water. Give it a colour or let it use that of plain sand.
 */
export class Dust {
  readonly object = new THREE.Group()
  private readonly puffs: Pool
  private readonly drops: Pool
  private readonly rings: Pool
  private readonly rng = createRng('dust')
  private readonly paints = new Map<string, THREE.Color>()
  private readonly tint = new THREE.Color()
  private readonly matrix = new THREE.Matrix4()
  private readonly at = new THREE.Vector3()
  private readonly turn = new THREE.Quaternion()
  private readonly size = new THREE.Vector3()
  private readonly up = new THREE.Vector3(0, 1, 0)
  private readonly way = new THREE.Vector3()
  private step = 0

  constructor(capacity = 120) {
    this.object.name = 'dust'
    const flat = { vertexColors: true, glow: 1, hatch: 0 } as const
    this.puffs = new Pool(cloudlet(), tintedInk({ ...flat, line: 0.8 }), capacity, 'puffs')
    this.drops = new Pool(drop(), tintedInk({ ...flat, line: 0.7 }), Math.ceil(capacity * 0.8), 'drops')
    this.rings = new Pool(ripple(), tintedInk({ ...flat, line: 0.5 }), Math.ceil(capacity * 0.2), 'rings')
    for (const p of [this.puffs, this.drops, this.rings]) this.object.add(p.mesh)
  }

  /** Throws up sand: `amount` 0.2 is a footstep, 1 a landing or a second of skiff wake, 4 a falling block. */
  puff(position: THREE.Vector3, amount: number, color: string = SAND): void {
    const { rng } = this
    const { x, y, z } = position
    const hue = this.mix(color)
    const n = clamp(Math.round(1 + amount * 2.6), 1, 14)
    const force = Math.sqrt(amount)
    const from = rng.range(0, Math.PI * 2)
    for (let i = 0; i < n; i++) {
      const a = from + (i / n) * Math.PI * 2 + rng.range(-0.4, 0.4)
      const out = force * rng.range(0.5, 1.5)
      const dx = Math.sin(a) * out
      const dz = Math.cos(a) * out
      const size = (0.09 + 0.26 * force) * rng.range(0.7, 1.25)
      this.tint.copy(hue).multiplyScalar(rng.range(0.95, 1.05))
      this.puffs.launch(this.tint, x + dx * 0.22, y + size * 0.4, z + dz * 0.22, dx * 1.7, (0.5 + force * 0.75) * rng.range(0.6, 1.3), dz * 1.7, rng.range(0.5, 0.85) + 0.28 * force, size, y, rng.range(0, 6))
    }
  }

  /** Throws up water from a surface at `position`, and sends a ring over it. */
  splash(position: THREE.Vector3, amount: number, color: string = PAINT.sky): void {
    const { rng } = this
    const { x, y, z } = position
    const hue = this.mix(color)
    const n = clamp(Math.round(3 + amount * 4.5), 3, 18)
    const force = Math.sqrt(amount)
    for (let i = 0; i < n; i++) {
      const a = rng.range(0, Math.PI * 2)
      const out = force * rng.range(0.3, 1.5)
      this.drops.launch(i % 3 ? hue : FOAM, x, y + 0.05, z, Math.sin(a) * out, (1.7 + 1.9 * force) * rng.range(0.7, 1.25), Math.cos(a) * out, 2.5, (0.048 + 0.048 * force) * rng.range(0.7, 1.3), y, 0)
    }
    this.rings.launch(FOAM, x, y + 0.025, z, 0, 0, 0, 1.1 + 0.4 * force, 0.5 + 0.9 * force, y, 0)
  }

  update(dt: number): void {
    this.step = dt
    this.puffs.step(dt, this.drawPuff, this.matrix)
    this.drops.step(dt, this.drawDrop, this.matrix)
    this.rings.step(dt, this.drawRing, this.matrix)
  }

  dispose(): void {
    this.object.removeFromParent()
    for (const { mesh } of [this.puffs, this.drops, this.rings]) {
      mesh.geometry.dispose()
      mesh.dispose()
    }
  }

  /** Reads a colour once and remembers it: feet throw up the same few all day. */
  private mix(color: string): THREE.Color {
    let known = this.paints.get(color)
    if (!known) this.paints.set(color, (known = paint(color)))
    return known
  }

  private readonly drawPuff = (o: number, t: number, matrix: THREE.Matrix4): boolean => {
    const s = this.puffs.state
    const slow = Math.exp(-3.4 * this.step)
    const wind = inkGlobals.uWind.value
    s[o + 3] = lerp(wind.x * 0.5, s[o + 3] as number, slow)
    s[o + 4] = lerp(0.12, s[o + 4] as number, slow)
    s[o + 5] = lerp(wind.y * 0.5, s[o + 5] as number, slow)
    for (let k = 0; k < 3; k++) s[o + k] = (s[o + k] as number) + (s[o + 3 + k] as number) * this.step
    // It opens at once and shrinks away; a drawn cloud never turns transparent.
    const size = (s[o + 8] as number) * (1 - Math.exp(-14 * t)) * (0.8 + 0.6 * t) * (1 - smoothstep(0.5, 1, t))
    this.turn.setFromAxisAngle(this.up, (s[o + 10] as number) + t * 1.4)
    matrix.compose(this.at.set(s[o] as number, s[o + 1] as number, s[o + 2] as number), this.turn, this.size.set(size, size * 0.86, size))
    return size > 0.004
  }

  private readonly drawDrop = (o: number, _t: number, matrix: THREE.Matrix4): boolean => {
    const s = this.drops.state
    s[o + 4] = (s[o + 4] as number) - 11 * this.step
    for (let k = 0; k < 3; k++) s[o + k] = (s[o + k] as number) + (s[o + 3 + k] as number) * this.step
    if ((s[o + 1] as number) < (s[o + 9] as number)) return false
    this.way.set(s[o + 3] as number, s[o + 4] as number, s[o + 5] as number)
    const speed = this.way.length()
    this.turn.setFromUnitVectors(this.up, this.way.multiplyScalar(1 / (speed || 1)))
    const size = s[o + 8] as number
    matrix.compose(this.at.set(s[o] as number, s[o + 1] as number, s[o + 2] as number), this.turn, this.size.set(size, size * (0.8 + speed * 0.14), size))
    return true
  }

  private readonly drawRing = (o: number, t: number, matrix: THREE.Matrix4): boolean => {
    const s = this.rings.state
    const size = (s[o + 8] as number) * (0.12 + 0.88 * Math.sqrt(t))
    this.turn.identity()
    matrix.compose(this.at.set(s[o] as number, s[o + 1] as number, s[o + 2] as number), this.turn, this.size.set(size, 1, size))
    return t < 0.98
  }
}
