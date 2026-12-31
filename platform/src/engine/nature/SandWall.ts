import * as THREE from 'three'
import { createRng, type Rng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { ink } from '@/engine/render/InkMaterial'
import { paint } from '@/engine/render/palette'
import { clamp, lerp, smoothstep } from '@/world/noise'
import { instanced, tintedInk } from './instancing'
import { Sculpt, blend } from './Sculpt'

/** Metres from end to end, and from the ground to the crest at full strength. */
const WIDTH = 2500
const HEIGHT = 285
const COLUMNS = 28
/** Four times the metres by which its ends hang back. */
const BOW = 650

/** The road one kind of scroll takes again and again. */
interface Way {
  rows: number
  /** Share of the way covered in a second. */
  rate: number
  /** Metres towards the viewer at both ends. They change steadily, so that nobody ever overtakes a neighbour. */
  out: readonly [number, number]
  /** Share of the height and radius, at equal steps. */
  stops: ReadonlyArray<readonly [up: number, radius: number]>
}

/** Scrolls of the face climb out of the ground, each behind the one below it, and vanish behind the crest. */
const FACE: Way = {
  rows: 7,
  rate: 0.0165,
  out: [64, -20],
  stops: [[-0.14, 30], [-0.01, 48], [0.12, 57], [0.25, 62], [0.38, 66], [0.51, 70], [0.64, 74], [0.76, 70], [0.84, 0]],
}
/** Scrolls of the crest swell up behind each other, roll over the edge and dwindle as they fall. */
const CREST: Way = {
  rows: 3,
  rate: 0.021,
  out: [82, 132],
  stops: [[0.8, 0], [0.89, 50], [0.95, 74], [0.96, 76], [0.92, 62], [0.84, 34], [0.74, 0]],
}

/** One scroll of cloud on its way. */
interface Billow {
  way: Way
  /** Place along the front, -0.5..0.5, how tall the front is there and how far it hangs back. */
  across: number
  tall: number
  back: number
  start: number
  size: number
  spin: number
}

/** A flat scroll of cloud, one metre in radius, that faces +z: two arms wind from an eye beside its middle out to a lobed rim. */
function scroll(): THREE.BufferGeometry {
  const s = new Sculpt()
  const turn = 26
  const turns = 1.75
  const eye = [0.2, 0.26] as const
  const rim = (a: number): number => {
    // From the eye to the edge of a circle that is not quite round.
    const c = Math.cos(a)
    const n = Math.sin(a)
    const b = c * eye[0] + n * eye[1]
    return (Math.sqrt(b * b + 1 - eye[0] * eye[0] - eye[1] * eye[1]) - b) * (1 + 0.035 * Math.sin(a * 3 + 1) + 0.025 * Math.sin(a * 5))
  }
  const reach = (k: number): number => clamp(Math.pow(Math.max(0, k) / (turn * turns), 1.25), 0, 1)
  for (const arm of [0, 1]) {
    const position: number[] = []
    const index: number[] = []
    const count = Math.ceil(turn * (turns + 1))
    for (let k = 0; k <= count; k++) {
      const a = (k / turn + arm / 2) * Math.PI * 2
      for (const share of [reach(k - turn / 2), reach(k)]) position.push(eye[0] + Math.cos(a) * rim(a) * share, eye[1] + Math.sin(a) * rim(a) * share, 0)
      if (k > 0) index.push(k * 2 - 2, k * 2 - 1, k * 2, k * 2, k * 2 - 1, k * 2 + 1)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3))
    g.setIndex(index)
    s.add(g, arm ? '#f6e9dc' : '#ffffff', arm)
  }
  return s.build()
}

export interface SandWallOptions {
  seed: number
  /** Where it comes from, radians, 0 = north, clockwise. */
  bearing: number
}

/** Height of the front along its width: ragged, and running out at both ends. */
function profile(across: number): number {
  const inner = smoothstep(0.51, 0.3, Math.abs(across))
  return 0.18 + 0.82 * inner + 0.12 * Math.sin(across * 21 + 1) * inner
}

/** The ends hang back, so that the front bulges towards the viewer. */
function bow(across: number): number {
  return across * across * BOW
}

/** Hands out places on a way. Scrolls that can overlap get depths well apart, now and whenever one of them starts again. */
function fill(way: Way, rng: Rng): Billow[] {
  const [from, to] = way.out
  const billows: Billow[] = []
  for (let i = 0; i < COLUMNS * way.rows; i++) {
    const row = Math.floor(i / COLUMNS)
    const across = ((i % COLUMNS) + (row % 2) * 0.5 + 0.25 + rng.range(-0.16, 0.16)) / COLUMNS - 0.5
    const start = (row + rng.range(0, 0.34)) / way.rows
    const met = (back: number): boolean =>
      billows.some((b) => {
        if (Math.abs(b.across - across) * COLUMNS > 2.7) return false
        const apart = (to - from) * (start - b.start) - (back - b.back)
        return [apart, apart + to - from, apart - to + from].some((d) => Math.abs(d) < 0.9)
      })
    let back = bow(across)
    for (let tries = 0; tries < 40 && met(back); tries++) back = bow(across) + rng.range(-5, 5)
    billows.push({ way, across, tall: profile(across), back, start, size: rng.range(0.82, 1.24), spin: rng.range(0, 6) })
  }
  return billows
}

/** What shows between the scrolls. */
function backdrop(): THREE.BufferGeometry {
  const position: number[] = []
  const index: number[] = []
  for (let c = 0; c <= 48; c++) {
    const across = c / 48 - 0.5
    for (const up of [-0.2, 0.86]) position.push(across * WIDTH, up * HEIGHT * profile(across), -64 - bow(across))
    if (c === 0) continue
    const o = (c - 1) * 2
    index.push(o, o + 2, o + 1, o + 1, o + 2, o + 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** A storm front: a towering wall of ochre cloud, drawn as scrolls that climb it and roll over the crest. */
export class SandWall {
  readonly object = new THREE.Group()
  private readonly mesh: THREE.InstancedMesh
  private readonly dark: THREE.Mesh
  private readonly bearing: number
  private readonly billows: readonly Billow[]
  private distance = 1400
  private strength = 1
  private time = 0
  private readonly tint = new THREE.Color()
  private readonly low = paint(blend(PAINT.terracotta, PAINT.mauve, 0.25))
  private readonly mid = paint(PAINT.ochre)
  private readonly high = paint(blend(PAINT.cream, PAINT.gold, 0.14))

  constructor({ seed, bearing }: SandWallOptions) {
    this.bearing = bearing
    const rng = createRng(`sand wall ${seed}`)
    this.object.name = 'sand wall'
    this.billows = [...fill(FACE, rng), ...fill(CREST, rng)]
    this.mesh = instanced(scroll(), tintedInk({ vertexColors: true, glow: 1, hatch: 0, line: 0.9 }), this.billows.length, 'scrolls')
    this.mesh.count = this.billows.length
    this.mesh.visible = true
    this.mesh.castShadow = this.mesh.receiveShadow = false
    this.dark = new THREE.Mesh(backdrop(), ink({ color: blend(PAINT.terracotta, PAINT.ochre, 0.4), glow: 1, line: 0.5 }))
    this.dark.name = 'backdrop'
    this.dark.frustumCulled = false
    this.object.add(this.dark, this.mesh)
  }

  /** Metres between its foot and the viewer. */
  setDistance(metres: number): void {
    this.distance = metres
  }

  /** 0 = nothing to see, 1 = a front as tall as a mountain. */
  setStrength(strength: number): void {
    this.strength = clamp(strength, 0, 1)
  }

  /** Keeps its distance from x, z and stands on ground at height y. */
  update(dt: number, x: number, y: number, z: number): void {
    const { object, strength } = this
    this.time += dt
    object.visible = strength > 0.02
    if (!object.visible) return
    object.position.set(x + Math.sin(this.bearing) * this.distance, y, z - Math.cos(this.bearing) * this.distance)
    object.rotation.y = -this.bearing
    const grown = strength * (0.35 + 0.65 * strength)
    // A young front is narrow as well as low, so that its scrolls overlap as much as they do later on.
    const swell = 0.24 + 0.76 * grown
    this.dark.scale.set(swell, Math.max(0.02, grown), 1)
    const matrix = this.mesh.instanceMatrix.array as Float32Array
    const colors = (this.mesh.instanceColor as THREE.InstancedBufferAttribute).array as Float32Array
    for (let i = 0; i < this.billows.length; i++) {
      const b = this.billows[i] as Billow
      const { stops, out, rate } = b.way
      const u = (b.start + this.time * rate) % 1
      const s = u * (stops.length - 1)
      const k = Math.min(stops.length - 2, Math.floor(s))
      const from = stops[k] as (typeof stops)[number]
      const to = stops[k + 1] as (typeof stops)[number]
      const up = lerp(from[0], to[0], s - k)
      const side = b.across * WIDTH * swell
      const full = lerp(from[1], to[1], s - k) * b.size * lerp(0.5, 1, b.tall) * swell
      // Below a certain size there is nothing left but its outline.
      const radius = full > 6 ? full : 0
      // Those far to the side are seen at a slant; a little breadth keeps them round.
      const broad = Math.min(1.4, Math.pow(1 + (side / Math.max(1, this.distance)) ** 2, 0.25))
      const roll = b.spin - this.time * 0.05
      const c = Math.cos(roll) * radius
      const n = Math.sin(roll) * radius
      const o = i * 16
      matrix[o] = c * 1.12 * broad
      matrix[o + 1] = n * 1.12
      matrix[o + 4] = -n * broad
      matrix[o + 5] = c
      matrix[o + 10] = 1
      matrix[o + 12] = side
      matrix[o + 13] = up * HEIGHT * grown * b.tall
      matrix[o + 14] = lerp(out[0], out[1], u) - b.back
      matrix[o + 15] = 1
      const bright = b.way === CREST ? 1 - 0.5 * smoothstep(0.3, 0, u) : smoothstep(0.4, 0.95, up)
      this.tint.copy(this.low).lerp(this.mid, smoothstep(0, 0.42, up)).lerp(this.high, bright)
      colors[i * 3] = this.tint.r
      colors[i * 3 + 1] = this.tint.g
      colors[i * 3 + 2] = this.tint.b
    }
    this.mesh.instanceMatrix.needsUpdate = true
    ;(this.mesh.instanceColor as THREE.InstancedBufferAttribute).needsUpdate = true
  }

  dispose(): void {
    this.object.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.dispose()
    this.dark.geometry.dispose()
  }
}
