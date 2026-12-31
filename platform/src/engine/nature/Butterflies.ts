import * as THREE from 'three'
import { createRng, type Rng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { ink } from '@/engine/render/InkMaterial'
import { paint } from '@/engine/render/palette'
import { BLOOM } from '@/world/LifeField'
import { smoothstep } from '@/world/noise'
import { Sculpt } from './Sculpt'
import { swing, Troupe, type Habitat } from './Troupe'

/** Wings are the pieces from here on. */
const WING = 2

/** Two broad wings a side with an eye each, on a body like a quill. */
function butterfly(): THREE.BufferGeometry {
  const s = new Sculpt()
  s.tube([new THREE.Vector3(0, 0, -0.13), new THREE.Vector3(0, 0.01, 0.12)], (t) => 0.017 + 0.008 * Math.sin(t * 9), { color: PAINT.plum, part: 0, sides: 5, steps: 3, cap: true })
  for (const side of [-1, 1]) {
    const id = WING + (side > 0 ? 0 : 6)
    s.leaf({ at: [side * 0.012, 0.012, 0.045], yaw: side * 1.22, length: 0.3, width: 0.115, rise: 0, bend: 0, steps: 3, outline: (t) => [0.2, 0.75, 1.1, 0.72][Math.round(t * 3)] as number, color: '#ffffff', under: PAINT.cream, part: id, flat: true })
    s.leaf({ at: [side * 0.012, 0.004, -0.03], yaw: side * 2.05, length: 0.23, width: 0.09, rise: 0, bend: 0, steps: 3, outline: (t) => [0.2, 0.8, 1.1, 0.55][Math.round(t * 3)] as number, color: PAINT.gold, under: PAINT.cream, part: id + 2, flat: true })
    s.star([side * 0.2, 0.02, 0.115], 0.042, { petals: 3, waist: 0.9, rise: 0.002, hollow: -0.02, round: true, top: PAINT.plum, under: PAINT.plum, part: id + 4, turn: [0, 0, 0] })
  }
  return s.build()
}

interface Flier {
  at: THREE.Vector3
  goal: THREE.Vector3
  heading: number
  phase: number
  /** Seconds it stays on its flower. */
  rest: number
  /** How much of it is there: it grows when it comes and shrinks when it leaves. */
  size: number
  leaving: boolean
}

export interface ButterfliesOptions {
  seed: number
  count?: number
}

/** Butterflies that go from flower to flower wherever the land around the viewer is in bloom. */
export class Butterflies {
  readonly object: THREE.Object3D
  private readonly troupe: Troupe
  private readonly fliers: Flier[]
  private readonly rng: Rng
  private readonly matrix = new THREE.Matrix4()
  private readonly turn = new THREE.Quaternion()
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ')
  private readonly scale = new THREE.Vector3()
  private beat = 0

  constructor(
    private readonly land: Habitat,
    { seed, count = 14 }: ButterfliesOptions,
  ) {
    this.rng = createRng(`butterflies ${seed}`)
    const tints = [PAINT.coral, PAINT.sky, PAINT.bone, PAINT.lavender, PAINT.lemon].map(paint)
    this.troupe = new Troupe(butterfly(), count, ink({ vertexColors: true, glow: 0.6, hatch: 0, line: 0.8 }), tints)
    this.object = this.troupe.mesh
    this.object.name = 'butterflies'
    this.fliers = Array.from({ length: count }, () => ({ at: new THREE.Vector3(), goal: new THREE.Vector3(), heading: 0, phase: this.rng.range(0, 6), rest: 0, size: 0, leaving: true }))
  }

  /** Stays with the viewer at x, z. */
  update(dt: number, x: number, z: number): void {
    this.fliers.forEach((f, i) => {
      if (f.size <= 0 && f.leaving) {
        // One try per frame is enough to fill a meadow within a second.
        if (!this.choose(f, x, z)) return
        f.at.copy(f.goal)
        f.leaving = false
        f.rest = this.rng.range(0.2, 3)
      }
      if (Math.hypot(f.at.x - x, f.at.z - z) > 30) f.leaving = true
      f.size += f.leaving ? -dt * 2 : dt * 1.5
      if (f.size <= 0) {
        this.troupe.hide(i)
        return
      }
      f.size = Math.min(1, f.size)
      this.fly(f, i, dt, x, z)
    })
    this.troupe.commit()
  }

  dispose(): void {
    this.object.removeFromParent()
    this.troupe.dispose()
  }

  private choose(f: Flier, x: number, z: number): boolean {
    const a = this.rng.range(0, Math.PI * 2)
    const d = 2.5 + 17 * Math.sqrt(this.rng.next())
    const gx = x + Math.cos(a) * d
    const gz = z + Math.sin(a) * d
    if (this.land.life.at(gx, gz, BLOOM) < 0.22 + 0.3 * this.rng.next()) return false
    f.goal.set(gx, this.land.heightAt(gx, gz) + this.rng.range(0.7, 1.35), gz)
    return true
  }

  private fly(f: Flier, i: number, dt: number, x: number, z: number): void {
    const dx = f.goal.x - f.at.x
    const dy = f.goal.y - f.at.y
    const dz = f.goal.z - f.at.z
    const far = Math.hypot(dx, dz)
    let pitch = 0
    if (far < 0.12 && Math.abs(dy) < 0.12) {
      // Resting: wings open and close as if it were breathing.
      f.rest -= dt
      f.phase += dt * 1.7
      this.beat = 0.75 + 0.55 * Math.sin(f.phase)
      if (f.rest < 0) {
        if (this.choose(f, x, z)) f.rest = this.rng.range(1.2, 5)
        else f.rest = 0.3
      }
    } else {
      const wanted = Math.atan2(dx, dz) + 0.9 * Math.sin(f.phase * 0.21) * smoothstep(0.3, 2, far)
      f.heading += Math.atan2(Math.sin(wanted - f.heading), Math.cos(wanted - f.heading)) * Math.min(1, dt * 5)
      const speed = Math.min(1.9, 0.35 + far * 1.4)
      f.at.x += (far < 0.5 ? dx * dt * 3 : Math.sin(f.heading) * speed * dt)
      f.at.z += (far < 0.5 ? dz * dt * 3 : Math.cos(f.heading) * speed * dt)
      const arc = smoothstep(0.4, 3, far) * 0.8
      f.at.y += (dy + arc) * Math.min(1, dt * 1.8) + Math.sin(f.phase) * 0.9 * dt * smoothstep(0.1, 1, far)
      f.phase += dt * 21
      this.beat = 0.35 + 0.95 * Math.sin(f.phase)
      pitch = -0.35
    }
    this.euler.set(pitch, f.heading, 0)
    this.matrix.compose(f.at, this.turn.setFromEuler(this.euler), this.scale.setScalar(Math.max(0.01, f.size)))
    this.troupe.pose(i, this.matrix, this.bend)
  }

  private readonly bend = (p: THREE.Vector3, n: THREE.Vector3, part: number): void => {
    if (part < WING) return
    swing(p, n, 0, 0, part < WING + 6 ? this.beat : -this.beat)
  }
}
