import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import { ink } from '@/engine/render/InkMaterial'
import { Sculpt } from '@/engine/nature/Sculpt'
import { Troupe } from '@/engine/nature/Troupe'
import { clamp, lerp } from '@/world/noise'

const TAIL = 2
const FIN = 3
/** Seconds in the air between jar and pool. */
const LEAP = 0.85

/** A plump carp, white with coral patches, its nose along +z. */
function carp(): THREE.BufferGeometry {
  const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)
  const s = new Sculpt()
  const body = (t: number): number => 0.012 + 0.105 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62) * 0.97 + 0.03), 0.85)
  s.tube([V(0, 0, -0.34), V(0, 0.01, -0.15), V(0, 0.015, 0.08), V(0, 0, 0.32)], body, { color: PAINT.bone, bands: [PAINT.bone, PAINT.coral, PAINT.coral, PAINT.bone, PAINT.bone, PAINT.coral, PAINT.coral, PAINT.bone, PAINT.coral], part: 0, sides: 10, steps: 9, oval: 0.82, cap: true })
  s.leaf({ at: [0, 0.02, -0.31], yaw: Math.PI, length: 0.3, width: 0.12, rise: 0.25, bend: 0.35, steps: 3, outline: (t) => 0.3 + 0.85 * t, roll: 0.5, color: PAINT.coral, under: PAINT.crimson, part: TAIL, keel: 0.15 })
  s.leaf({ at: [0, 0.02, -0.31], yaw: Math.PI, length: 0.26, width: 0.1, rise: -0.3, bend: -0.2, steps: 3, outline: (t) => 0.3 + 0.8 * t, roll: -0.5, color: PAINT.coral, under: PAINT.crimson, part: TAIL, keel: 0.15 })
  s.leaf({ at: [0, 0.09, 0.08], yaw: Math.PI, length: 0.24, width: 0.05, rise: 0.75, bend: 0.9, steps: 3, roll: Math.PI / 2, color: PAINT.crimson, part: 1, keel: 0.3 })
  for (const side of [-1, 1]) {
    s.leaf({ at: [side * 0.07, -0.03, 0.14], yaw: side * 2.0, length: 0.2, width: 0.06, rise: -0.1, bend: 0.4, steps: 3, outline: (t) => 0.4 + 0.7 * Math.sin(Math.PI * t * 0.85), color: PAINT.coral, under: PAINT.bone, part: FIN + (side > 0 ? 0 : 1), keel: 0.2 })
    s.ball([side * 0.062, 0.035, 0.25], 0.026, PAINT.lemon, 5, { sides: 8, rows: 6 })
    s.ball([side * 0.078, 0.037, 0.257], 0.014, PAINT.night, 5, { sides: 7, rows: 5 })
    s.tube([V(side * 0.03, -0.03, 0.31), V(side * 0.06, -0.055, 0.36)], () => 0.008, { color: PAINT.bone, part: 6, sides: 4, steps: 1, point: true })
  }
  return s.build()
}

/** Water a fish can live in: its middle, its height, and how much room there is. */
export interface Pond {
  x: number
  z: number
  y: number
  half: number
}

/** A fish that travels in a jar. Where there is a pool for it, it leaps over the rim and swims its rounds; called back, it leaps into the jar again. */
export class Koi {
  readonly object: THREE.Object3D
  /** Surface of the water in its jar, in the axes of the object. Its bearer keeps this up to date. */
  readonly jar = new THREE.Vector3()
  /** Where it may swim; nothing keeps it in the jar. */
  pond: Pond | null = null
  /** It breaks the surface, going out or in. */
  splash: ((at: THREE.Vector3) => void) | null = null
  private readonly troupe: Troupe
  private away = 0
  private round = 0
  private last: Pond | null = null
  private stroke = 0
  private curl = 0
  private readonly at = new THREE.Vector3()
  private readonly there = new THREE.Vector3()
  private readonly matrix = new THREE.Matrix4()
  private readonly turn = new THREE.Quaternion()
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ')
  private readonly size = new THREE.Vector3().setScalar(1.25)

  constructor() {
    this.troupe = new Troupe(carp(), 1, ink({ vertexColors: true, hatch: 0.3, line: 0.8, glow: 0.2 }))
    this.object = this.troupe.mesh
    this.object.name = 'koi'
  }

  /** Puts it into its pool, or its jar, without a leap. */
  settle(): void {
    this.last = this.pond
    this.away = this.pond ? 1 : 0
  }

  update(dt: number, time: number): void {
    const { pond } = this
    if (pond) this.last = pond
    const before = this.away
    this.away = clamp(before + (pond ? dt : -dt) / LEAP, 0, 1)
    const home = this.last
    if (home) {
      this.round += dt * 0.75
      const r = home.half * 0.62
      this.there.set(home.x + Math.sin(this.round) * r, home.y - 0.05, home.z + Math.cos(this.round) * r)
    }
    if (before !== this.away && home) {
      if (before === 0 || this.away === 0) this.splash?.(this.jar)
      if (before === 1 || this.away === 1) this.splash?.(this.there)
    }
    this.stroke = time * 7
    this.curl = 0
    if (this.away === 0) {
      // Standing on its tail, it looks over the rim.
      this.at.copy(this.jar).setY(this.jar.y - 0.12 + 0.07 * Math.sin(time * 1.3))
      this.euler.set(-1.15, 0.6 * Math.sin(time * 0.5), 0)
    } else if (this.away === 1) {
      this.at.copy(this.there).setY(this.there.y + 0.02 * Math.sin(time * 2))
      this.curl = 0.28
      this.euler.set(0, this.round + Math.PI / 2, 0)
    } else {
      const u = this.away
      this.at.lerpVectors(this.jar, this.there, u)
      this.at.y += 1.15 * 4 * u * (1 - u)
      const way = Math.atan2(this.there.x - this.jar.x, this.there.z - this.jar.z)
      const forward = pond ? 1 : -1
      const climb = this.there.y - this.jar.y + 1.15 * 4 * (1 - 2 * u)
      const flat = Math.hypot(this.there.x - this.jar.x, this.there.z - this.jar.z)
      this.euler.set(-Math.atan2(climb * forward, flat), forward > 0 ? way : way + Math.PI, 0)
      this.stroke = time * 22
    }
    this.troupe.pose(0, this.matrix.compose(this.at, this.turn.setFromEuler(this.euler), this.size), this.bend)
    this.troupe.commit()
  }

  dispose(): void {
    this.troupe.dispose()
  }

  private readonly bend = (p: THREE.Vector3, _n: THREE.Vector3, part: number): void => {
    // The wave grows from the head to the tail.
    const back = clamp((0.3 - p.z) / 0.9, 0, 1)
    p.x += lerp(0.004, 0.09, back) * Math.sin(this.stroke + p.z * 7) + this.curl * back * back * 0.8
    if (part === FIN || part === FIN + 1) p.y += 0.5 * Math.abs(p.x) * Math.sin(this.stroke * 0.7 + part)
  }
}
