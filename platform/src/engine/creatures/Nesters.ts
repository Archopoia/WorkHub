import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { Sculpt } from '@/engine/nature/Sculpt'
import { swing, Troupe } from '@/engine/nature/Troupe'
import { ink } from '@/engine/render/InkMaterial'
import { clamp, lerp } from '@/world/noise'

const TAIL = 2
const WING = 4
const HEAD = 8

/** A wagtail in black, white and yellow, a hand long, with a tail as long as itself. */
function wagtail(): THREE.BufferGeometry {
  const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)
  const s = new Sculpt()
  s.tube([V(0, 0.13, -0.13), V(0, 0.14, -0.02), V(0, 0.17, 0.1), V(0, 0.2, 0.16)], (t) => 0.03 + 0.055 * Math.sin(Math.PI * (0.12 + 0.72 * t)), { color: PAINT.lemon, stripes: [PAINT.slate, PAINT.slate, PAINT.lemon, PAINT.gold, PAINT.lemon, PAINT.slate], part: 0, sides: 6, steps: 7, cap: true })
  s.leaf({ at: [0, 0.14, -0.12], yaw: Math.PI, length: 0.27, width: 0.035, rise: 0.12, bend: 0, steps: 2, outline: (t) => 0.7 + 0.4 * t, color: PAINT.night, under: PAINT.bone, part: TAIL, keel: 0.4 })
  s.ball([0, 0.235, 0.17], 0.062, PAINT.bone, HEAD, { squash: [0.95, 0.95, 1.1], sides: 9, rows: 6 })
  s.ball([0, 0.262, 0.155], 0.055, PAINT.night, HEAD + 1, { squash: [0.96, 0.75, 1.05], sides: 9, rows: 5 })
  s.tube([V(0, 0.232, 0.22), V(0, 0.226, 0.29)], (t) => 0.017 * (1 - t), { color: PAINT.night, part: HEAD + 2, sides: 5, steps: 2, point: true })
  for (const side of [-1, 1]) {
    s.leaf({ at: [side * 0.06, 0.19, 0.06], yaw: side * 2.75, length: 0.24, width: 0.06, rise: -0.1, bend: 0.1, steps: 3, outline: (t) => 0.5 + 0.6 * Math.sin(Math.PI * t * 0.85), color: PAINT.slate, half: PAINT.bone, under: PAINT.iron, part: WING + (side > 0 ? 0 : 1), keel: 0.25 })
    s.tube([V(side * 0.03, 0.09, 0.02), V(side * 0.035, 0, 0.03)], () => 0.009, { color: PAINT.night, part: 12, sides: 4, steps: 1 })
  }
  return s.build()
}

/** A bowl of reed with three eggs in it. */
function bowl(): THREE.BufferGeometry {
  const s = new Sculpt()
  s.lathe([[0.08, 0], [0.2, 0.03], [0.25, 0.12], [0.22, 0.17], [0.15, 0.13], [0.001, 0.09]], { colors: [PAINT.bark, PAINT.wood, PAINT.ochre, PAINT.wood, PAINT.bark], part: 0, sides: 13, flute: (a) => 1 + 0.05 * Math.sin(a * 5) })
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2
    s.leaf({ at: [Math.sin(a) * 0.2, 0.1, Math.cos(a) * 0.2], yaw: a + 1.2, length: 0.2, width: 0.016, rise: 0.3, bend: 0.5, steps: 2, color: i % 2 ? PAINT.ochre : PAINT.sand, part: 2 + (i % 3), keel: 0.5 })
  }
  for (let i = 0; i < 3; i++) s.ball([Math.sin(i * 2.1) * 0.06, 0.135, Math.cos(i * 2.1) * 0.06], 0.045, PAINT.sky, 6 + i, { squash: [0.85, 1.15, 0.85], sides: 8, rows: 6 })
  return s.build()
}

interface Pair {
  readonly home: THREE.Vector3
  heading: number
  readonly phase: number
  /** Height of the bowl, which floats once the water reaches it. */
  y: number
  /** 0 sits, 1 flutters above its nest. */
  flown: number
}

/** Wagtails on their nests. Water under a nest lifts it like a boat, and its owner flutters and scolds until it is dry again. */
export class Nesters {
  readonly object = new THREE.Group()
  /** Height of the water around each nest, in the axes of the object; far below when there is none. */
  readonly water: number[]
  private readonly birds: Troupe
  private readonly nests: THREE.InstancedMesh
  private readonly list: Pair[]
  private readonly matrix = new THREE.Matrix4()
  private readonly turn = new THREE.Quaternion()
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ')
  private readonly at = new THREE.Vector3()
  private readonly size = new THREE.Vector3()
  private built = 1
  private now: Pair
  private wag = 0
  private beat = 0
  private nod = 0

  constructor(places: ReadonlyArray<{ at: THREE.Vector3; heading: number }>, seed: number) {
    const rng = createRng(`nesters ${seed}`)
    this.birds = new Troupe(wagtail(), places.length, ink({ vertexColors: true, hatch: 0.3, line: 0.75, glow: 0.25 }))
    this.nests = new THREE.InstancedMesh(bowl(), ink({ vertexColors: true, hatch: 0.4, line: 0.7 }), places.length)
    this.nests.frustumCulled = false
    this.nests.castShadow = false
    this.nests.receiveShadow = true
    this.object.name = 'nesters'
    this.object.add(this.nests, this.birds.mesh)
    this.list = places.map(({ at, heading }) => ({ home: at.clone(), heading, phase: rng.range(0, 9), y: at.y, flown: 0 }))
    this.water = places.map(() => -Infinity)
    this.now = this.list[0] as Pair
  }

  /** Builds its nest somewhere else. */
  move(i: number, at: THREE.Vector3, heading: number): void {
    const b = this.list[i] as Pair
    b.home.copy(at)
    b.heading = heading
    b.y = at.y
    b.flown = 0
  }

  /** The nests are not there yet, 0, or built, 1; the birds come down from above while they are. */
  settle(value: number): void {
    this.built = value
    this.object.visible = value > 0
  }

  /** Whether the water has reached a nest. */
  floats(i: number): boolean {
    return (this.water[i] as number) > (this.list[i] as Pair).home.y + 0.02
  }

  update(dt: number, time: number): void {
    if (!this.object.visible) return
    this.list.forEach((b, i) => {
      const floats = this.floats(i)
      // One pair after the other.
      const here = clamp(this.built * (1 + this.list.length * 0.25) - i * 0.25, 0, 1)
      const rock = floats ? 0.03 * Math.sin(time * 2.1 + b.phase) : 0
      b.y += ((floats ? (this.water[i] as number) - 0.05 : b.home.y) + rock - b.y) * (1 - Math.exp(-8 * dt))
      b.flown = here < 1 ? 1 : b.flown + ((floats ? 1 : 0) - b.flown) * (1 - Math.exp(-(floats ? 7 : 2.4) * dt))
      this.euler.set(rock * 3, b.phase, rock * 2.4)
      this.nests.setMatrixAt(i, this.matrix.compose(this.at.set(b.home.x, b.y, b.home.z), this.turn.setFromEuler(this.euler), this.size.setScalar(1.35 * Math.max(0.001, here))))
      this.now = b
      const awake = clamp(Math.sin(time * 0.6 + b.phase) * 4, 0, 1)
      this.wag = (0.35 + 0.65 * awake) * Math.sin(time * 9 + b.phase)
      this.beat = b.flown * Math.sin(time * 34 + b.phase)
      this.nod = 0.5 * awake * Math.sin(time * 2.3 + b.phase)
      const a = time * 2.6 + b.phase
      this.at.set(b.home.x + Math.sin(a) * 0.5 * b.flown, b.y + 0.12 + b.flown * (0.75 + 5 * (1 - here) + 0.14 * Math.sin(time * 5 + b.phase)), b.home.z + Math.cos(a) * 0.4 * b.flown)
      this.euler.set(-0.25 * b.flown, lerp(b.heading, a + Math.PI / 2, b.flown), 0)
      this.birds.pose(i, this.matrix.compose(this.at, this.turn.setFromEuler(this.euler), this.size.setScalar(1.5)), this.bend)
    })
    this.nests.instanceMatrix.needsUpdate = true
    this.birds.commit()
  }

  dispose(): void {
    this.birds.dispose()
    this.nests.geometry.dispose()
  }

  private readonly bend = (p: THREE.Vector3, n: THREE.Vector3, part: number): void => {
    if (part === TAIL) {
      p.y += (-0.12 - p.z) * 0.42 * (this.wag + 0.35)
      return
    }
    if (part >= HEAD && part < HEAD + 3) {
      const s = Math.sin(this.nod)
      const c = Math.cos(this.nod)
      const dz = p.z - 0.16
      const x = p.x * c + dz * s
      p.z = 0.16 - p.x * s + dz * c
      p.x = x
      return
    }
    if (part === WING || part === WING + 1) {
      const side = part === WING ? 1 : -1
      const open = this.now.flown
      // Folded along the back at rest; in flight each swings out to its side and beats.
      if (open > 0.02) {
        const a = -side * open * 1.35
        const c = Math.cos(a)
        const s = Math.sin(a)
        const dx = p.x - side * 0.06
        const dz = p.z - 0.06
        p.x = side * 0.06 + dx * c + dz * s
        p.z = 0.06 - dx * s + dz * c
        swing(p, n, side * 0.05, 0.19, side * this.beat * 0.95)
      }
      return
    }
    if (part === 12) p.y = lerp(p.y, 0.09, this.now.flown)
  }
}
