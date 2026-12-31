import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import type { Ground } from '@/engine/player/Mover'
import { ink } from '@/engine/render/InkMaterial'
import { paint } from '@/engine/render/palette'
import { clamp, lerp, noise2, smoothstep } from '@/world/noise'
import { Sculpt } from './Sculpt'
import { swing, Troupe } from './Troupe'

/** Body pieces; everything from RIBBON on trails behind. */
const BODY = 0
const WING = 4
const RIBBON = 16
/** Span at which the wing leaves the body, and at which it folds. */
const SHOULDER = 0.1
const WRIST = 0.8

/** A kite bird: sickle wings and two long ribbons for a tail. Wings and ribbons are solid, so that none of them breaks up when seen from its edge. */
function kiteBird(): THREE.BufferGeometry {
  const s = new Sculpt()
  const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)
  const { bone, coral, plum, gold, cream } = PAINT
  s.tube([V(0, 0, -0.56), V(0, 0.03, 0), V(0, 0.06, 0.42), V(0, 0.05, 0.68)], (t) => 0.19 * Math.pow(Math.sin(Math.PI * (0.12 + t * 0.74)), 0.8), { color: bone, part: BODY, sides: 8, steps: 7, cap: true })
  s.tube([V(0, 0.05, 0.62), V(0, 0, 0.84), V(0, -0.08, 1.02)], (t) => 0.075 * (1 - t), { color: gold, part: BODY + 1, sides: 5, steps: 3, point: true })
  s.leaf({ at: [0, 0.15, 0.5], yaw: Math.PI, length: 0.46, width: 0.05, rise: 0.45, bend: 0.3, steps: 3, roll: Math.PI / 2, color: plum, part: BODY + 2, flat: true })
  // Outline of a wing: span, leading edge, trailing edge, thickness.
  const wing = [[0.04, 0.3, -0.34, 0.1], [0.42, 0.4, -0.28, 0.085], [WRIST, 0.44, -0.16, 0.07], [1.2, 0.27, -0.19, 0.05], [1.6, -0.08, -0.31, 0.03], [1.92, -0.56, -0.58, 0.01]] as const
  for (const side of [-1, 1]) {
    // Flat above; below two faces meet in a ridge.
    const face = (from: number, to: number, a: 'front' | 'ridge' | 'back', b: 'front' | 'ridge' | 'back', color: string, part: number): void => {
      const position: number[] = []
      const normal: number[] = []
      const index: number[] = []
      const flip = side * (a === 'front' && b === 'back' ? 1 : -1) < 0
      for (let k = from; k <= to; k++) {
        const [x, front, back, thick] = wing[k] as (typeof wing)[number]
        for (const at of [a, b]) {
          if (at === 'ridge') position.push(side * x, 0.05 - thick, lerp(front, back, 0.35))
          else position.push(side * x, at === 'front' ? 0.05 : 0.03, at === 'front' ? front : back)
          normal.push(0, b === 'back' && a === 'front' ? 1 : -1, a === 'ridge' ? -0.2 : b === 'ridge' ? 0.4 : 0)
        }
        if (k === from) continue
        const o = (k - from) * 2
        if (flip) index.push(o - 2, o - 1, o, o - 1, o + 1, o)
        else index.push(o - 2, o, o - 1, o - 1, o, o + 1)
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
      g.setIndex(index)
      s.add(g, color, part)
    }
    const id = WING + (side > 0 ? 0 : 4)
    for (const [from, to, above, below, part] of [[0, 3, coral, cream, id], [3, 5, plum, plum, id + 2]] as const) {
      face(from, to, 'front', 'back', above, part)
      face(from, to, 'front', 'ridge', below, part + 1)
      face(from, to, 'ridge', 'back', below, part + 1)
    }
    s.leaf({ at: [side * 0.07, 0.02, -0.46], yaw: Math.PI - side * 0.08, length: 2.1, width: 0.12, rise: 0, bend: 0, steps: 9, keel: 0.5, outline: (t) => (t < 0.76 ? 0.5 : 1.4 * Math.sin(Math.PI * Math.min(1, (t - 0.66) / 0.34))), color: side > 0 ? coral : plum, part: RIBBON + (side > 0 ? 0 : 2) })
  }
  return s.build()
}

export interface FlockOptions {
  seed: number
  count?: number
  /** Metres above the ground. */
  height?: number
}

/** Seconds between two marks on the trail the flock follows, and how many are kept. */
const MARK = 0.12
const MARKS = 80

/** Birds that wander across the sky around the viewer in a loose line, beating their wings in turns. */
export class Flock {
  readonly object: THREE.Object3D
  private readonly troupe: Troupe
  private readonly count: number
  private readonly height: number
  private readonly seed: number
  /** Way of the leading bird: x, y, z, heading, bank. */
  private readonly trail = new Float32Array(MARKS * 5)
  private sinceMark = 0
  private time = 0
  private heading: number
  private bank = 0
  private readonly head = new THREE.Vector3(Number.NaN, 0, 0)
  private readonly birds: Array<{ delay: number; aside: number; lift: number; size: number; phase: number; beat: number }>
  private readonly matrix = new THREE.Matrix4()
  private readonly turn = new THREE.Quaternion()
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ')
  private readonly at = new THREE.Vector3()
  private readonly scale = new THREE.Vector3()
  private inner = 0
  private outer = 0
  private tail = 0

  constructor(
    private readonly ground: Ground,
    options: FlockOptions,
  ) {
    const { seed, count = 11, height = 52 } = options
    const rng = createRng(`flock ${seed}`)
    this.count = count
    this.height = height
    this.seed = seed
    this.heading = rng.range(0, Math.PI * 2)
    this.birds = Array.from({ length: count }, (_, i) => {
      const row = Math.ceil(i / 2)
      return { delay: row * 0.45 + rng.range(-0.08, 0.12), aside: (i % 2 ? 1 : -1) * row * rng.range(3.3, 4.8), lift: rng.range(-2, 2), size: rng.range(1.35, 1.75), phase: rng.range(0, 6), beat: 0 }
    })
    const tints = [paint('#ffffff'), paint(PAINT.cream), paint('#ffffff')]
    this.troupe = new Troupe(kiteBird(), count, ink({ vertexColors: true, glow: 0.7, hatch: 0.1, line: 0.7 }), tints)
    this.object = this.troupe.mesh
    this.object.name = 'flock'
  }

  /** Flies on; the flock keeps within sight of x, z. */
  update(dt: number, x: number, z: number): void {
    if (Number.isNaN(this.head.x)) this.arrive(x, z)
    this.time += dt
    this.lead(dt, x, z)
    for (let i = 0; i < this.count; i++) this.fly(i, dt)
    this.troupe.commit()
  }

  dispose(): void {
    this.object.removeFromParent()
    this.troupe.dispose()
  }

  private wander(offset: number): number {
    return noise2(this.time * 0.07 + offset, offset * 1.7, this.seed)
  }

  private arrive(x: number, z: number): void {
    this.head.set(x - Math.sin(this.heading) * 150, 0, z + Math.cos(this.heading) * 150)
    this.head.y = this.ground.heightAt(this.head.x, this.head.z) + this.height
    // Lay out a trail behind the leader, so that everybody has a place from the start.
    for (let k = 0; k < MARKS; k++) {
      const back = (MARKS - 1 - k) * MARK * 11
      this.mark(k, this.head.x - Math.sin(this.heading) * back, this.head.z + Math.cos(this.heading) * back)
    }
  }

  private lead(dt: number, x: number, z: number): void {
    const { head } = this
    const dx = x + this.wander(3) * 90 - head.x
    const dz = z + this.wander(9) * 90 - head.z
    const home = Math.atan2(dx, -dz)
    const off = Math.atan2(Math.sin(home - this.heading), Math.cos(home - this.heading))
    const pull = smoothstep(70, 190, Math.hypot(dx, dz))
    const turn = clamp(off * pull * 0.5 + this.wander(21) * 0.32 * (1 - pull), -0.36, 0.36)
    this.heading += turn * dt
    this.bank += (turn * 1.9 - this.bank) * Math.min(1, dt * 1.6)
    const speed = 11 + 1.6 * this.wander(33)
    head.x += Math.sin(this.heading) * speed * dt
    head.z -= Math.cos(this.heading) * speed * dt
    const wanted = this.ground.heightAt(head.x, head.z) + this.height + this.wander(40) * 14
    head.y += (wanted - head.y) * Math.min(1, dt * 0.35)
    this.sinceMark += dt
    if (this.sinceMark >= MARK) {
      this.sinceMark %= MARK
      this.trail.copyWithin(0, 5)
      this.mark(MARKS - 1, head.x, head.z)
    }
  }

  /** Writes down where the leader was. */
  private mark(k: number, x: number, z: number): void {
    const { trail } = this
    const o = k * 5
    trail[o] = x
    trail[o + 1] = this.head.y
    trail[o + 2] = z
    trail[o + 3] = this.heading
    trail[o + 4] = this.bank
  }

  /** One value of the trail between mark k and the next. */
  private recall(k: number, share: number, value: number): number {
    return lerp(this.trail[k * 5 + value] as number, this.trail[(k + 1) * 5 + value] as number, share)
  }

  private fly(i: number, dt: number): void {
    const bird = this.birds[i] as (typeof this.birds)[number]
    const age = clamp((bird.delay + this.sinceMark) / MARK, 0, MARKS - 2)
    const k = MARKS - 2 - Math.floor(age)
    const share = 1 - (age - Math.floor(age))
    const heading = i === 0 ? this.heading : this.recall(k, share, 3)
    const bank = i === 0 ? this.bank : this.recall(k, share, 4)
    const sway = noise2(this.time * 0.22 + i * 3.1, i, this.seed + 5)
    const aside = bird.aside * (1 + 0.25 * sway)
    if (i === 0) this.at.copy(this.head)
    else this.at.set(this.recall(k, share, 0) + Math.cos(heading) * aside, this.recall(k, share, 1) + bird.lift + 1.4 * sway, this.recall(k, share, 2) + Math.sin(heading) * aside)
    // They beat their wings a while, one after the other, then all glide.
    const effort = smoothstep(-0.12, 0.22, noise2(this.time * 0.16 - bird.delay * 0.5, 7.7, this.seed + 6) + 0.2 * Math.max(0, -Math.cos(heading)))
    bird.beat += (effort - bird.beat) * Math.min(1, dt * 2.5)
    bird.phase += dt * (3 + 4.2 * bird.beat)
    this.inner = 0.12 + bird.beat * 0.62 * Math.sin(bird.phase) + 0.04 * sway
    this.outer = -0.16 + bird.beat * 0.75 * Math.sin(bird.phase - 1.1)
    this.tail = this.time * 4.2 + i
    this.euler.set(0.05 + 0.06 * Math.sin(bird.phase) * bird.beat, -heading + Math.PI, bank)
    this.turn.setFromEuler(this.euler)
    this.matrix.compose(this.at, this.turn, this.scale.setScalar(bird.size))
    this.troupe.pose(i, this.matrix, this.bend)
  }

  private readonly bend = (p: THREE.Vector3, n: THREE.Vector3, part: number): void => {
    if (part >= RIBBON) {
      const back = -0.42 - p.z
      const side = part < RIBBON + 2 ? 0 : 1.3
      p.y += Math.sin(this.tail - back * 2.6 + side) * 0.13 * back
      p.x += Math.sin(this.tail * 0.7 - back * 2.1 + side) * 0.1 * back
      return
    }
    if (part < WING) return
    const side = p.x < 0 ? -1 : 1
    // The hand folds first, then the whole wing turns in the shoulder.
    if (Math.abs(p.x) > WRIST) swing(p, n, side * WRIST, 0.05, side * this.outer)
    swing(p, n, side * SHOULDER, 0.05, side * this.inner)
  }
}
