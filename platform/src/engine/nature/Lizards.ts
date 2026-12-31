import * as THREE from 'three'
import { createRng, type Rng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { ink } from '@/engine/render/InkMaterial'
import { paint } from '@/engine/render/palette'
import { GRASS } from '@/world/LifeField'
import { clamp, smoothstep } from '@/world/noise'
import type { Dust } from './Dust'
import { Sculpt } from './Sculpt'
import { Troupe, type Habitat } from './Troupe'

/** Ink identities that move on their own: the ruff, and four legs from LEG on. */
const RUFF = 4
const LEG = 8

/** A sand runner: flat head, folding ruff, and a tail it carries like a flag. */
function sandRunner(): THREE.BufferGeometry {
  const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)
  const s = new Sculpt()
  const { gold, night, plum } = PAINT
  s.tube([V(0, 0.105, -0.2), V(0, 0.12, -0.05), V(0, 0.125, 0.1), V(0, 0.13, 0.24)], (t) => 0.036 + 0.052 * Math.sin(Math.PI * (0.18 + t * 0.7)), { color: '#ffffff', bands: ['#ffffff', plum], part: 0, sides: 8, steps: 7, oval: 0.8, cap: true })
  s.tube([V(0, 0.105, -0.18), V(0, 0.1, -0.36), V(0, 0.095, -0.58), V(0, 0.09, -0.84)], (t) => 0.044 * (1 - t) + 0.007, { color: '#ffffff', bands: ['#ffffff', '#ffffff', plum], part: 1, sides: 6, steps: 9, point: true })
  s.ball([0, 0.145, 0.32], 0.088, '#ffffff', 2, { squash: [1.05, 0.62, 1.3], sides: 10, rows: 6 })
  for (const side of [-1, 1]) {
    s.ball([side * 0.062, 0.187, 0.335], 0.03, gold, 3, { sides: 8, rows: 5 })
    s.ball([side * 0.08, 0.19, 0.345], 0.014, night, 3, { sides: 5, rows: 3 })
    for (const end of [-1, 1]) {
      const z = end > 0 ? 0.17 : -0.13
      s.tube([V(side * 0.05, 0.115, z), V(side * 0.15, 0.125, z + end * 0.02), V(side * 0.185, 0.03, z + end * 0.045), V(side * 0.2, 0.012, z + end * 0.1)], (t) => 0.026 - 0.012 * t, { color: '#ffffff', part: LEG + (side > 0 ? 0 : 1) + (end > 0 ? 0 : 2), sides: 5, steps: 5, cap: true })
    }
  }
  // Seven spokes with skin between them, folded back at rest.
  s.star([0, 0.15, 0.235], 0.19, { petals: 7, waist: 0.8, rise: 0.012, hollow: -0.012, top: PAINT.coral, under: gold, part: RUFF, turn: [Math.PI / 2, 0, 0] })
  return s.build()
}

type Mood = 'away' | 'rising' | 'resting' | 'startled' | 'running' | 'digging'

interface Runner {
  mood: Mood
  /** Seconds left in this mood. */
  left: number
  x: number
  z: number
  heading: number
  /** Metres it lies below the sand. */
  deep: number
  ruff: number
  gait: number
  tail: number
  size: number
}

export interface LizardsOptions {
  seed: number
  count?: number
  /** Puffs of sand when one digs itself in. */
  dust?: Dust
}

const RUN = 5.6

/**
 * Small ground life: sand runners that doze near the viewer, raise their ruff when somebody
 * comes close, bolt with their tail in the air and vanish into the sand.
 */
export class Lizards {
  readonly object: THREE.Object3D
  private readonly troupe: Troupe
  private readonly runners: Runner[]
  private readonly rng: Rng
  private readonly dust: Dust | undefined
  private time = 0
  private now: Runner
  private readonly matrix = new THREE.Matrix4()
  private readonly basis = new THREE.Matrix4()
  private readonly up = new THREE.Vector3()
  private readonly side = new THREE.Vector3()
  private readonly front = new THREE.Vector3()
  private readonly at = new THREE.Vector3()

  constructor(
    private readonly land: Habitat,
    { seed, count = 7, dust }: LizardsOptions,
  ) {
    this.rng = createRng(`lizards ${seed}`)
    this.dust = dust
    const tints = [PAINT.turquoise, PAINT.gold, PAINT.jade, PAINT.lavender].map(paint)
    this.troupe = new Troupe(sandRunner(), count, ink({ vertexColors: true, glow: 0.4, hatch: 0.3, line: 0.9 }), tints)
    this.troupe.mesh.castShadow = true
    this.object = this.troupe.mesh
    this.object.name = 'lizards'
    this.runners = Array.from({ length: count }, () => ({ mood: 'away' as Mood, left: this.rng.range(0, 1.5), x: 0, z: 0, heading: 0, deep: 0.3, ruff: 0, gait: 0, tail: 0, size: this.rng.range(0.95, 1.5) }))
    this.now = this.runners[0] as Runner
  }

  /** `x, z` is where the person stands from whom they run. */
  update(dt: number, x: number, z: number): void {
    this.time += dt
    this.runners.forEach((r, i) => {
      this.live(r, dt, x, z)
      if (r.mood === 'away') {
        this.troupe.hide(i)
        return
      }
      this.now = r
      this.troupe.pose(i, this.stand(r), this.bend)
    })
    this.troupe.commit()
  }

  dispose(): void {
    this.object.removeFromParent()
    this.troupe.dispose()
  }

  private live(r: Runner, dt: number, x: number, z: number): void {
    const { rng } = this
    r.left -= dt
    const dx = r.x - x
    const dz = r.z - z
    const near = Math.hypot(dx, dz)
    switch (r.mood) {
      case 'away':
        if (r.left < 0 && this.settle(r, x, z)) this.enter(r, 'rising', 0.9)
        break
      case 'rising':
        r.deep = 0.3 * smoothstep(0, 0.9, r.left)
        if (r.left < 0) this.enter(r, 'resting', rng.range(6, 20))
        break
      case 'resting':
        r.deep = 0
        if (near < 5.5) this.enter(r, 'startled', rng.range(0.22, 0.45))
        else if (near > 46) this.enter(r, 'away', rng.range(0, 2))
        else if (r.left < 0) {
          // Now and then it trots to another warm spot.
          r.heading += rng.range(-1.4, 1.4)
          this.enter(r, 'running', rng.range(0.25, 0.6))
        }
        break
      case 'startled':
        if (r.left < 0) {
          r.heading = Math.atan2(dx, dz) + rng.range(-0.6, 0.6)
          this.enter(r, 'running', rng.range(1, 1.8))
          this.kick(r, 0.25)
        }
        break
      case 'running': {
        const zigzag = Math.sin(this.time * 9 + r.size * 40) * 0.9
        r.heading += zigzag * dt * 3
        const nx = r.x + Math.sin(r.heading) * RUN * dt
        const nz = r.z + Math.cos(r.heading) * RUN * dt
        if (this.open(nx, nz)) {
          r.x = nx
          r.z = nz
        } else r.heading += Math.PI * 0.6
        r.gait += dt * 26
        if (r.left < 0) {
          if (near < 15) {
            this.enter(r, 'digging', 0.55)
            this.kick(r, 0.7)
          } else this.enter(r, 'resting', rng.range(6, 20))
        }
        break
      }
      case 'digging':
        r.deep = 0.34 * (1 - smoothstep(0, 0.55, r.left))
        r.gait += dt * 40
        if (r.left < 0) this.enter(r, 'away', rng.range(5, 14))
        break
    }
    const ease = Math.min(1, dt * 14)
    r.ruff += ((r.mood === 'startled' ? 1 : 0) - r.ruff) * ease
    r.tail += ((r.mood === 'running' ? 1 : r.mood === 'startled' ? 0.5 : 0) - r.tail) * ease
  }

  private enter(r: Runner, mood: Mood, seconds: number): void {
    r.mood = mood
    r.left = seconds
  }

  private kick(r: Runner, amount: number): void {
    this.dust?.puff(this.at.set(r.x, this.land.heightAt(r.x, r.z), r.z), amount)
  }

  /** Looks for a bare, open spot some way off; one try per call. */
  private settle(r: Runner, x: number, z: number): boolean {
    const a = this.rng.range(0, Math.PI * 2)
    const d = this.rng.range(9, 34)
    r.x = x + Math.sin(a) * d
    r.z = z + Math.cos(a) * d
    r.heading = this.rng.range(0, Math.PI * 2)
    r.deep = 0.3
    return this.open(r.x, r.z) && this.land.life.at(r.x, r.z, GRASS) < 0.45
  }

  private open(x: number, z: number): boolean {
    let free = true
    this.land.solids.near(x, z, (s) => {
      if (Math.hypot(s.x - x, s.z - z) < (s.radius ?? Math.max(s.half?.[0] ?? 0, s.half?.[1] ?? 0)) + 0.4) free = false
    })
    return free && Math.abs(this.land.heightAt(x + 0.5, z) - this.land.heightAt(x - 0.5, z)) < 0.4
  }

  /** Lies flat on the slope, facing where it goes. */
  private stand(r: Runner): THREE.Matrix4 {
    const { land, up, side, front } = this
    const h = land.heightAt(r.x, r.z)
    up.set(land.heightAt(r.x - 0.4, r.z) - land.heightAt(r.x + 0.4, r.z), 0.8, land.heightAt(r.x, r.z - 0.4) - land.heightAt(r.x, r.z + 0.4)).normalize()
    front.set(Math.sin(r.heading), 0, Math.cos(r.heading))
    side.crossVectors(up, front).normalize()
    front.crossVectors(side, up)
    this.basis.makeBasis(side, up, front)
    return this.matrix.makeScale(r.size, r.size, r.size).premultiply(this.basis).setPosition(r.x, h - r.deep, r.z)
  }

  private readonly bend = (p: THREE.Vector3, n: THREE.Vector3, part: number): void => {
    const r = this.now
    const run = r.mood === 'running' || r.mood === 'digging' ? 1 : 0
    if (part >= RUFF && part < LEG) {
      // The ruff swings up from the neck and spreads.
      const open = 0.25 + 0.75 * r.ruff
      const angle = (1 - r.ruff) * 1.15
      const y = (p.y - 0.15) * open
      const z = p.z - 0.235
      p.x *= open
      p.y = 0.15 + y * Math.cos(angle) + z * Math.sin(angle)
      p.z = 0.235 + z * Math.cos(angle) - Math.abs(y) * Math.sin(angle)
      return
    }
    if (part >= LEG) {
      const leg = part - LEG
      const swing = Math.sin(r.gait + (leg === 0 || leg === 3 ? 0 : Math.PI)) * run
      const out = clamp((Math.abs(p.x) - 0.05) / 0.15, 0, 1)
      p.z += swing * 0.09 * out
      p.y += Math.max(0, Math.cos(r.gait + (leg === 0 || leg === 3 ? 0 : Math.PI))) * 0.05 * out * run
      return
    }
    // The body snakes; the tail rises into a hook and sways when it is at ease.
    const back = clamp(-p.z - 0.16, 0, 1)
    p.x += Math.sin(r.gait - p.z * 7) * 0.03 * run * (0.4 + back * 2) + Math.sin(this.time * 1.1 + r.size * 9 - back * 3) * 0.16 * back * (1 - run)
    const curl = back * (1.1 + 2.6 * r.tail)
    if (back > 0) {
      const lift = 0.62 * r.tail + 0.06
      p.y += Math.sin(Math.min(2.6, curl)) * lift * (0.4 + back) * 0.9
      p.z += back * back * 0.62 * r.tail
    }
    if (part === 2 || part === 3) p.y += 0.012 * Math.sin(this.time * 6 + r.size * 5) * (1 - run)
    n.normalize()
  }
}
