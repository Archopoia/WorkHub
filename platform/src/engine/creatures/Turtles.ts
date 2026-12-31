import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { ink } from '@/engine/render/InkMaterial'
import { paint } from '@/engine/render/palette'
import { Sculpt } from '@/engine/nature/Sculpt'
import { Troupe } from '@/engine/nature/Troupe'
import { clamp, lerp } from '@/world/noise'

const NECK = 6
const FLIPPER = 10
/** How far above its belly the water has to stand for a turtle to swim. */
const AFLOAT = 0.1

/** A pond turtle as long as a forearm, its shell a patchwork, its nose pointing along +z. */
function turtle(): THREE.BufferGeometry {
  const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)
  const s = new Sculpt()
  const skin = PAINT.leaf
  s.lathe([[0.3, 0.07], [0.33, 0.1], [0.3, 0.17], [0.19, 0.25], [0.001, 0.28]], { colors: [PAINT.ochre, '#ffffff', '#ffffff', '#ffffff'], part: 0, sides: 16, flute: (a) => 1 + 0.14 * Math.cos(a * 2) })
  // Raised plates, so that the shell reads from the far side of a pool.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6
    s.plate([Math.sin(a) * 0.185, 0.228, Math.cos(a) * 0.215], 0.088, { rise: 0.03, drop: 0.01, sides: 6, top: [PAINT.gold], under: [PAINT.ochre], part: 1, turn: [Math.cos(a) * 0.62, 0, -Math.sin(a) * 0.62] })
  }
  s.plate([0, 0.272, 0], 0.09, { rise: 0.025, drop: 0.01, sides: 6, top: [PAINT.gold], under: [PAINT.ochre], part: 1 })
  s.lathe([[0.001, 0.035], [0.26, 0.05], [0.3, 0.08]], { colors: [PAINT.sand, PAINT.sand], part: 4, sides: 14, flute: (a) => 1 + 0.14 * Math.cos(a * 2) })
  s.tube([V(0, 0.1, 0.26), V(0, 0.13, 0.36), V(0, 0.16, 0.44)], () => 0.05, { color: skin, part: NECK, sides: 7, steps: 4 })
  s.ball([0, 0.175, 0.5], 0.082, skin, NECK + 1, { squash: [0.92, 0.82, 1.25], sides: 10, rows: 7 })
  for (const side of [-1, 1]) {
    s.ball([side * 0.062, 0.2, 0.535], 0.026, PAINT.lemon, NECK + 2, { sides: 7, rows: 5 })
    s.ball([side * 0.078, 0.203, 0.543], 0.014, PAINT.night, NECK + 2, { sides: 6, rows: 4 })
    s.leaf({ at: [side * 0.2, 0.08, 0.2], yaw: side * 1.15, length: 0.3, width: 0.09, rise: 0.05, bend: 0.3, steps: 5, outline: (t) => 0.35 + 0.75 * Math.sin(Math.PI * Math.pow(t, 1.3) * 0.94), color: skin, under: PAINT.moss, part: FLIPPER + (side > 0 ? 0 : 1), keel: 0.3 })
    s.leaf({ at: [side * 0.17, 0.07, -0.22], yaw: side * 2.25, length: 0.2, width: 0.07, rise: 0, bend: 0.2, steps: 4, outline: (t) => 0.4 + 0.65 * Math.sin(Math.PI * t * 0.92), color: skin, under: PAINT.moss, part: FLIPPER + (side > 0 ? 2 : 3), keel: 0.3 })
  }
  s.leaf({ at: [0, 0.08, -0.3], yaw: Math.PI, length: 0.14, width: 0.03, rise: 0, bend: 0.3, steps: 2, color: skin, part: 5, keel: 0.3 })
  return s.build()
}

interface Swimmer {
  /** Where it lies when there is no water. */
  readonly home: THREE.Vector3
  heading: number
  readonly phase: number
  /** 0 lies on the stone, 1 swims. */
  afloat: number
  /** 0 has its head in its shell, 1 stretches its neck. */
  awake: number
  /** Metres it has drifted to the side while swimming. */
  drift: number
  y: number
}

/** Turtles that lie on a step and wait: dry they stretch their necks towards the water, wet they swim on the spot. */
export class Turtles {
  readonly object: THREE.Object3D
  /** Awake turtles lift their heads; the others sleep in their shells. */
  readonly awake: boolean[]
  /** Height of the water around each of them, in the axes of the object; far below when there is none. */
  readonly water: number[]
  private readonly troupe: Troupe
  private readonly list: Swimmer[]
  private readonly matrix = new THREE.Matrix4()
  private readonly turn = new THREE.Quaternion()
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ')
  private readonly at = new THREE.Vector3()
  private readonly size = new THREE.Vector3()
  private now: Swimmer
  private stroke = 0
  private neck = 0
  private look = 0

  constructor(places: ReadonlyArray<{ at: THREE.Vector3; heading: number }>, seed: number) {
    const rng = createRng(`turtles ${seed}`)
    this.troupe = new Troupe(turtle(), places.length, ink({ vertexColors: true, hatch: 0.5, line: 0.8 }), [PAINT.jade, PAINT.moss, PAINT.olive].map(paint))
    this.troupe.mesh.castShadow = false
    this.object = this.troupe.mesh
    this.object.name = 'turtles'
    this.list = places.map(({ at, heading }) => ({ home: at.clone(), heading, phase: rng.range(0, 9), afloat: 0, awake: 0, drift: 0, y: at.y }))
    this.awake = places.map(() => false)
    this.water = places.map(() => -Infinity)
    this.now = this.list[0] as Swimmer
  }

  /** Lies down somewhere else. */
  move(i: number, at: THREE.Vector3, heading: number): void {
    const t = this.list[i] as Swimmer
    t.home.copy(at)
    t.heading = heading
    t.y = at.y
    t.afloat = 0
  }

  update(dt: number, time: number): void {
    this.list.forEach((t, i) => {
      const water = this.water[i] as number
      const swims = water > t.home.y + AFLOAT
      t.afloat += ((swims ? 1 : 0) - t.afloat) * (1 - Math.exp(-3.5 * dt))
      t.awake += ((this.awake[i] || swims ? 1 : 0) - t.awake) * (1 - Math.exp(-2.5 * dt))
      const goal = swims ? water - 0.13 + 0.02 * Math.sin(time * 1.9 + t.phase) : t.home.y
      t.y += (goal - t.y) * (1 - Math.exp(-7 * dt))
      t.drift = t.afloat * 0.16 * Math.sin(time * 0.55 + t.phase)
      this.now = t
      this.stroke = Math.sin(time * 4.4 + t.phase)
      this.neck = t.awake * (0.55 + 0.45 * clamp(Math.sin(time * 0.7 + t.phase) * 1.6, -1, 1))
      this.look = 0.45 * Math.sin(time * 0.43 + t.phase * 2) * t.awake
      this.euler.set(-0.12 * t.afloat + 0.03 * t.afloat * this.stroke, t.heading + 0.25 * t.afloat * Math.sin(time * 0.4 + t.phase), 0.05 * t.afloat * Math.sin(time * 1.7 + t.phase))
      this.turn.setFromEuler(this.euler)
      this.at.set(t.home.x + Math.sin(t.heading) * t.drift, t.y, t.home.z + Math.cos(t.heading) * t.drift)
      this.troupe.pose(i, this.matrix.compose(this.at, this.turn, this.size.setScalar(1.25)), this.bend)
    })
    this.troupe.commit()
  }

  dispose(): void {
    this.troupe.dispose()
  }

  private readonly bend = (p: THREE.Vector3, n: THREE.Vector3, part: number): void => {
    const t = this.now
    if (part >= NECK && part < NECK + 3) {
      const out = lerp(-0.24, 0.02, t.awake)
      const along = clamp((p.z - 0.26) / 0.2, 0, 1)
      p.z += out * along
      p.y += along * (0.1 * this.neck - 0.05 * (1 - t.awake))
      const c = Math.cos(this.look * along)
      const s = Math.sin(this.look * along)
      const dz = p.z - 0.3
      const x = p.x * c + dz * s
      p.z = 0.3 - p.x * s + dz * c
      p.x = x
      return
    }
    if (part < FLIPPER) return
    const front = part < FLIPPER + 2
    const side = part % 2 === 0 ? 1 : -1
    const [hx, hz] = front ? [side * 0.2, 0.2] : [side * 0.17, -0.22]
    const beat = t.afloat * (front ? 0.55 * this.stroke : -0.4 * this.stroke) + (1 - t.awake) * (front ? -0.5 : 0.4)
    const c = Math.cos(beat * side)
    const s = Math.sin(beat * side)
    const dx = p.x - hx
    const dz = p.z - hz
    p.x = hx + dx * c + dz * s
    p.z = hz - dx * s + dz * c
    p.y += t.afloat * 0.05 * Math.abs(dx) * Math.cos(this.stroke * 1.5)
    const nx = n.x
    n.x = nx * c + n.z * s
    n.z = -nx * s + n.z * c
  }
}
