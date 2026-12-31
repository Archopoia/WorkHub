import * as THREE from 'three'
import { createRng, type Rng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { ink } from '@/engine/render/InkMaterial'
import { paint } from '@/engine/render/palette'
import { BLOOM } from '@/world/LifeField'
import { clamp, smoothstep } from '@/world/noise'
import { Sculpt } from './Sculpt'
import { swing, Troupe, type Habitat } from './Troupe'

/** Wings are the pieces from here on; the last of each side is the eye drawn on it. */
const WING = 2
const EYE = 4
/** Metres from the lens at which one has shrunk to nothing, and at which it is all there. */
const NEAR = [1.4, 3.4] as const

/** Two broad wings a side with an eye each, on a body like a quill. */
function butterfly(): THREE.BufferGeometry {
  const s = new Sculpt()
  s.tube([new THREE.Vector3(0, 0, -0.13), new THREE.Vector3(0, 0.01, 0.12)], (t) => 0.012 + 0.006 * Math.sin(t * 9), { color: PAINT.plum, part: 0, sides: 5, steps: 3, cap: true })
  for (const side of [-1, 1]) {
    const id = WING + (side > 0 ? 0 : 6)
    s.leaf({ at: [side * 0.012, 0.012, 0.045], yaw: side * 1.22, length: 0.32, width: 0.125, rise: 0, bend: 0, steps: 6, outline: (t) => 0.1 + Math.pow(Math.sin(Math.PI * Math.pow(t, 1.5) * 0.93), 0.75), color: '#ffffff', under: PAINT.cream, part: id, flat: true })
    s.leaf({ at: [side * 0.012, 0.004, -0.03], yaw: side * 2.05, length: 0.26, width: 0.095, rise: 0, bend: 0, steps: 6, outline: (t) => 0.1 + (t < 0.7 ? Math.sin((Math.PI * t) / 1.1) : 0.92 - (t - 0.7) * 2.6), color: PAINT.gold, under: PAINT.cream, part: id + 2, flat: true })
    s.star([side * 0.2, 0.02, 0.115], 0.042, { petals: 3, waist: 0.9, rise: 0.002, hollow: -0.02, round: true, top: PAINT.plum, under: PAINT.plum, part: id + EYE, turn: [0, 0, 0] })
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
  private plain = false
  /** The farther away, the larger it is drawn, so that some colour is left between its outlines. */
  private stout = 1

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

  /** Stays with the traveller at x, z, and keeps out of the lens: right before the eye a wing would fill the picture. */
  update(dt: number, x: number, z: number, eye?: THREE.Vector3): void {
    for (let i = 0; i < this.fliers.length; i++) {
      const f = this.fliers[i] as Flier
      if (f.size <= 0 && f.leaving) {
        // One try per frame is enough to fill a meadow within a second.
        if (!this.choose(f, x, z)) continue
        f.at.copy(f.goal)
        f.leaving = false
        f.rest = this.rng.range(0.2, 3)
      }
      const away = Math.hypot(f.at.x - x, f.at.z - z)
      if (away > 19) f.leaving = true
      this.plain = away > 7.5
      this.stout = 1 + clamp((away - 3) * 0.045, 0, 0.6)
      f.size += f.leaving ? -dt * 2 : dt * 1.5
      if (f.size <= 0) {
        this.troupe.hide(i)
        continue
      }
      f.size = Math.min(1, f.size)
      this.fly(f, i, dt, x, z, eye ? smoothstep(NEAR[0], NEAR[1], f.at.distanceTo(eye)) : 1)
    }
    this.troupe.commit()
  }

  dispose(): void {
    this.object.removeFromParent()
    this.troupe.dispose()
  }

  private choose(f: Flier, x: number, z: number): boolean {
    const a = this.rng.range(0, Math.PI * 2)
    const d = 2.5 + 11.5 * Math.sqrt(this.rng.next())
    const gx = x + Math.cos(a) * d
    const gz = z + Math.sin(a) * d
    if (this.land.life.at(gx, gz, BLOOM) < 0.22 + 0.3 * this.rng.next()) return false
    f.goal.set(gx, this.land.heightAt(gx, gz) + this.rng.range(0.7, 1.35), gz)
    return true
  }

  private fly(f: Flier, i: number, dt: number, x: number, z: number, shown: number): void {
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
    this.matrix.compose(f.at, this.turn.setFromEuler(this.euler), this.scale.setScalar(Math.max(0.01, f.size * shown) * this.stout))
    this.troupe.pose(i, this.matrix, this.bend)
  }

  private readonly bend = (p: THREE.Vector3, n: THREE.Vector3, part: number): void => {
    if (part < WING) return
    // Too small to be seen from there: the eyes fold up into the body.
    if (this.plain && (part - WING) % 6 === EYE) p.set(0, 0, 0)
    else swing(p, n, 0, 0, part < WING + 6 ? this.beat : -this.beat)
  }
}
