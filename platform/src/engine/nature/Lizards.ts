import * as THREE from 'three'
import { createRng, type Rng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { covers, type Solid } from '@/engine/player/Mover'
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

/** Height of its back while it stands. */
const BACK = 0.3

/** A sand runner: it stands on tiptoe because the ground is hot, with a folding ruff and a tail like a flag. */
function sandRunner(): THREE.BufferGeometry {
  const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)
  const s = new Sculpt()
  const { gold, night, plum, coral } = PAINT
  s.tube([V(0, BACK - 0.02, -0.26), V(0, BACK, -0.06), V(0, BACK + 0.01, 0.14), V(0, BACK + 0.04, 0.32)], (t) => 0.05 + 0.062 * Math.sin(Math.PI * (0.14 + t * 0.72)), { color: '#ffffff', bands: ['#ffffff', plum, '#ffffff'], part: 0, sides: 9, steps: 6, oval: 0.78, cap: true })
  s.tube([V(0, BACK - 0.02, -0.24), V(0, BACK - 0.03, -0.5), V(0, BACK - 0.04, -0.8), V(0, BACK - 0.05, -1.14)], (t) => 0.056 * (1 - t) + 0.009, { color: '#ffffff', bands: ['#ffffff', '#ffffff', plum], part: 1, sides: 7, steps: 9, point: true })
  // A head like a shovel, with eyes that stand out at the sides.
  s.ball([0, BACK + 0.06, 0.44], 0.115, '#ffffff', 2, { squash: [1.1, 0.56, 1.45], sides: 12, rows: 7 })
  for (const side of [-1, 1]) {
    s.ball([side * 0.088, BACK + 0.115, 0.44], 0.044, gold, 3, { sides: 9, rows: 6 })
    s.ball([side * 0.115, BACK + 0.12, 0.457], 0.021, night, 3, { sides: 6, rows: 4 })
    for (const end of [-1, 1]) {
      const z = end > 0 ? 0.21 : -0.17
      const id = LEG + (side > 0 ? 0 : 1) + (end > 0 ? 0 : 2)
      s.tube([V(side * 0.06, BACK - 0.02, z), V(side * 0.2, BACK + 0.03, z + end * 0.03), V(side * 0.25, 0.13, z + end * 0.07), V(side * 0.255, 0.025, z + end * 0.08)], (t) => 0.034 - 0.015 * t, { color: '#ffffff', part: id, sides: 6, steps: 6, cap: true })
      s.ball([side * 0.265, 0.02, z + end * 0.08 + 0.035], 0.052, plum, id, { squash: [0.9, 0.4, 1.35], sides: 7, rows: 4 })
    }
  }
  // Seven spokes with skin between them, folded back at rest.
  s.star([0, BACK + 0.06, 0.32], 0.27, { petals: 7, waist: 0.8, rise: 0.016, hollow: -0.016, top: coral, under: gold, part: RUFF, turn: [Math.PI / 2, 0, 0] })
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
  /** How much of its height is below the sand. */
  deep: number
  ruff: number
  gait: number
  tail: number
  size: number
  /** When it was last drawn. */
  drawn: number
  /** Metres it is drawn plumper, so that far away some colour is left between its outlines. */
  stout: number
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
  private free = true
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
    this.troupe = new Troupe(sandRunner(), count, ink({ vertexColors: true, glow: 0.4, hatch: 0.3, line: 0.7 }), tints)
    this.troupe.mesh.castShadow = true
    this.object = this.troupe.mesh
    this.object.name = 'lizards'
    this.runners = Array.from({ length: count }, () => ({ mood: 'away' as Mood, left: this.rng.range(0, 1.5), x: 0, z: 0, heading: 0, deep: 1, ruff: 0, gait: 0, tail: 0, size: this.rng.range(0.9, 1.35), drawn: 0, stout: 0 }))
    this.now = this.runners[0] as Runner
  }

  /** `x, z` is where the person stands from whom they run. */
  update(dt: number, x: number, z: number): void {
    this.time += dt
    for (let i = 0; i < this.runners.length; i++) {
      const r = this.runners[i] as Runner
      this.live(r, dt, x, z)
      if (r.mood === 'away') {
        this.troupe.hide(i)
        continue
      }
      // One that dozes only breathes: fifteen drawings a second are plenty.
      if (r.mood === 'resting' && this.time - r.drawn < 1 / 15) continue
      r.drawn = this.time
      r.stout = clamp((Math.hypot(r.x - x, r.z - z) - 3) * 0.0019, 0, 0.034)
      this.now = r
      this.troupe.pose(i, this.stand(r), this.bend)
    }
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
        r.deep = smoothstep(0, 0.9, r.left)
        if (r.left < 0) this.enter(r, 'resting', rng.range(6, 20))
        break
      case 'resting':
        r.deep = 0
        if (near < 5.5) this.enter(r, 'startled', rng.range(0.22, 0.45))
        else if (near > 27) this.enter(r, 'digging', 0.55)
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
        r.deep = 1 - smoothstep(0, 0.55, r.left)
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
    const d = this.rng.range(7, 21)
    r.x = x + Math.sin(a) * d
    r.z = z + Math.cos(a) * d
    r.heading = this.rng.range(0, Math.PI * 2)
    r.deep = 1
    return this.open(r.x, r.z) && this.land.life.at(r.x, r.z, GRASS) < 0.45
  }

  /** Whether there is room for it at a point, on ground that is not too steep. */
  private open(x: number, z: number): boolean {
    this.free = true
    this.at.set(x, this.land.heightAt(x, z), z)
    this.land.solids.near(x, z, this.meet)
    return this.free && Math.abs(this.land.heightAt(x + 0.5, z) - this.land.heightAt(x - 0.5, z)) < 0.4
  }

  private readonly meet = (s: Solid): void => {
    if (s.bottom < this.at.y + 1 && s.top > this.at.y && covers(s, this.at.x, this.at.z, 0.4)) this.free = false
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
    return this.matrix.makeScale(r.size, r.size, r.size).premultiply(this.basis).setPosition(r.x, h - r.deep * 0.62 * r.size, r.z)
  }

  private readonly bend = (p: THREE.Vector3, n: THREE.Vector3, part: number): void => {
    const r = this.now
    const run = r.mood === 'running' || r.mood === 'digging' ? 1 : 0
    p.addScaledVector(n, r.stout)
    if (part >= RUFF && part < LEG) {
      // The ruff swings up from the neck and spreads.
      const open = 0.22 + 0.78 * r.ruff
      const angle = (1 - r.ruff) * 1.25
      const y = (p.y - BACK - 0.06) * open
      const z = p.z - 0.32
      p.set(p.x * open, BACK + 0.06 + y * Math.cos(angle) + z * Math.sin(angle), 0.32 + z * Math.cos(angle) - Math.abs(y) * Math.sin(angle))
      return
    }
    if (part >= LEG) {
      const leg = part - LEG
      const out = clamp((Math.abs(p.x) - 0.06) / 0.19, 0, 1)
      const beat = r.gait + (leg === 0 || leg === 3 ? 0 : Math.PI)
      p.z += Math.sin(beat) * 0.15 * out * run
      // At ease it lifts one hot foot after the other.
      const cool = Math.max(0, Math.sin(this.time * 1.3 + r.size * 17 + leg * 1.57) - 0.86) * 0.7
      p.y += (Math.max(0, Math.cos(beat)) * 0.09 * run + cool * (1 - run)) * out
      return
    }
    // The body snakes; the tail rises into a hook when it runs and curls lazily at ease.
    const back = Math.max(0, -p.z - 0.22)
    p.x += Math.sin(r.gait - p.z * 6) * 0.035 * run * (0.4 + back * 2)
    if (part === 1) {
      const lift = 0.35 + 0.65 * r.tail
      const curl = back * (1.3 + 1.9 * lift)
      const length = 0.72 / (1.3 + 1.9 * lift)
      const aside = Math.sin(this.time * 1.1 + r.size * 9) * 0.22 * back * (1 - run)
      const across = p.y - BACK + 0.03
      p.y = BACK - 0.03 + (1 - Math.cos(curl)) * length * 1.2 + across * Math.cos(curl)
      p.z = -0.22 - Math.sin(curl) * length * 1.2 + across * Math.sin(curl)
      p.x += aside
      const ny = n.y
      n.y = ny * Math.cos(curl) - n.z * Math.sin(curl)
      n.z = ny * Math.sin(curl) + n.z * Math.cos(curl)
    }
    // Quick breath in the throat.
    if (part === 2 || part === 3) p.y += 0.012 * Math.sin(this.time * 6 + r.size * 5) * (1 - run)
  }
}
