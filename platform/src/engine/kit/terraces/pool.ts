import * as THREE from 'three'
import { blend } from '@/engine/kit/architecture/forms'
import { FINISH, finishMaterial, settled, type Finish } from '@/engine/kit/architecture/Mason'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { coated, loft, shaded, type Knot } from '@/engine/kit/works/parts'
import { falling, Foam, RingTubes, running, SHINE, WATER } from '@/engine/kit/works/stream'
import { ink } from '@/engine/render/InkMaterial'
import { clamp, lerp, smoothstep } from '@/world/noise'

/** Measures shared by all stepped pools: people walk down into them and count the steps with their eyes. */
export const POOL = { steps: 8, rise: 0.22, tread: 0.42, half: 4.1 } as const

const DEPTH = POOL.steps * POOL.rise
/** Half width of the floor at the bottom. */
const FLOOR = POOL.half - (POOL.steps - 1) * POOL.tread
/** How far people can wade in before the water carries them. */
const WADE = 0.8

/** How far below the coping the stone lies, at a point counted from the middle of a pool; 0 outside. */
export function sunk(x: number, z: number): number {
  const d = Math.max(Math.abs(x), Math.abs(z))
  return POOL.rise * clamp(Math.ceil((POOL.half - d) / POOL.tread - 1e-6), 0, POOL.steps)
}

/** Middle of a step on one side of the pool: how far out from the middle, and how far below the coping. Step 0 is the floor. */
export function step(k: number): { out: number; down: number } {
  return { out: k === 0 ? FLOOR * 0.62 : FLOOR + (k - 0.5) * POOL.tread, down: DEPTH - k * POOL.rise }
}

/** Height of the water above the floor when so many steps lie under it. */
function height(level: number): number {
  return Math.max(0, (level - 0.3) * POOL.rise)
}

/** Height of the water against the coping (0) when so many steps lie under it; far below when there is none. */
export function waterline(level: number): number {
  return level > 0.31 ? height(level) - DEPTH : -Infinity
}

/** Half width of the water at a height above the floor: right above a tread it runs out over the stone. */
function spread(h: number): number {
  const k = Math.floor(h / POOL.rise)
  const into = (h / POOL.rise - k) / 0.3
  const before = FLOOR + Math.max(0, k - 1) * POOL.tread
  return Math.min(POOL.half, k === 0 ? FLOOR : lerp(before, FLOOR + k * POOL.tread, smoothstep(0, 1, into)))
}

/** A square pit with eight steps on every side; its water stands on whole steps. Its origin lies in the middle, at the height of the coping, which `rim` builds. */
export interface SteppedPool extends Prop {
  /** Steps under water; in between while it moves. */
  readonly level: number
  /** Nothing about the water is moving any more. */
  readonly still: boolean
  /** Lets the water rise or sink to a level, one step after the other. */
  go(level: number, secondsPerStep?: number): void
  /** Puts the water there at once, with dry stone above it. */
  show(level: number): void
  /** The water runs over the coping. */
  spill(on: boolean): void
  /** The stone eel at the brim drinks. */
  drink(on: boolean): void
  /** Fresh water bubbles up from the floor all the time. */
  bubble(on: boolean): void
  /** Told whenever the water has reached another step. */
  stepped: ((level: number, up: boolean) => void) | null
  /** Where feet find hold at a point counted from the middle, below 0: on stone, or carried by the water. */
  footing(x: number, z: number): number
}

/** Builds a pool, its steps in two colours taking turns. The masonry around it has to leave a square hole of half width `POOL.half`. */
export function steppedPool({ light = PAINT.bone, dark = blend(PAINT.sand, PAINT.coral, 0.45) }: { light?: string; dark?: string } = {}): SteppedPool {
  const object = new THREE.Group()
  const stone = new Steps(light, dark)
  object.add(stone.mesh)

  // The surface, and a bright line where it meets the stone.
  const water = shaded(new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), running(0.1, 0.55)), false)
  const shore = new Shore()
  const film = shaded(new THREE.Mesh(overflow(), running(0.5, 0.4)), false)
  film.position.y = 0.035
  film.visible = false
  const heap = new Foam(9, 6)
  const rings = new Rings(3)
  const thread = new RingTubes({ rings: 10, sides: 7, radius: 0.07, spacing: 0.12, material: falling(WATER, 0.12, 0.8), reach: 6 })
  thread.mesh.visible = false
  object.add(water, shore.mesh, film, heap.mesh, rings.mesh, thread.mesh)

  let level = 0
  let goal = 0
  let pace = 0.5
  let from = 0
  let into = 1
  let welling = 0
  let spilling = false
  let over = 0
  let drinking = false
  let bubbling = false
  const at = new THREE.Vector3()
  const side = new THREE.Vector3(0, 0, 1)

  const lay = (): void => {
    const h = height(level)
    const half = spread(h)
    water.visible = level > 0.31
    water.position.y = h - DEPTH
    water.scale.set(half + 0.01, 1, half + 0.01)
    shore.lay(half, h - DEPTH, water.visible)
    stone.wet(level)
  }
  const pool: SteppedPool = {
    object,
    solids: [],
    stepped: null,
    get level() {
      return level
    },
    get still() {
      return level === goal && over < 0.01
    },
    go(to, secondsPerStep = 0.5) {
      goal = clamp(to, 0, POOL.steps)
      pace = secondsPerStep
      from = Math.round(level)
      into = goal === level ? 1 : 0
    },
    show(to) {
      level = goal = clamp(to, 0, POOL.steps)
      into = 1
      welling = 0
      stone.dry()
      lay()
    },
    spill(on) {
      spilling = on
    },
    drink(on) {
      drinking = on
    },
    bubble(on) {
      bubbling = on
    },
    footing(x, z) {
      return Math.max(-sunk(x, z), height(level) - DEPTH - WADE)
    },
    update(dt, time) {
      if (level !== goal) {
        const up = goal > from
        into = Math.min(1, into + dt / pace)
        // Every step is taken with a little swing, so that one can count along.
        const e = into * into * (3 - 2 * into)
        level = from + (up ? e : -e)
        if (into >= 1) {
          from = level = Math.round(level)
          into = 0
          pool.stepped?.(level, up)
        }
        lay()
      }
      const moving = goal > level ? 1 : goal < level ? -1 : 0
      welling += (moving - welling) * (1 - Math.exp(-(moving === 0 ? 3 : 9) * dt))
      const w = Math.max(Math.abs(welling), bubbling ? 0.45 : 0)
      const y = height(level) - DEPTH
      heap.mesh.visible = (bubbling || welling > 0.03) && level > 0
      if (heap.mesh.visible) {
        for (let i = 0; i < heap.count; i++) {
          const a = i * 2.4
          const r = i === 0 ? 0 : 0.34 + 0.16 * (i % 3)
          at.set(Math.sin(a) * r, y + 0.02, Math.cos(a) * r)
          heap.put(i, at, w * (i === 0 ? 0.34 : 0.2) * (0.85 + 0.25 * Math.sin(time * 9 + i * 1.7)))
        }
      }
      rings.turn(dt, moving, Math.abs(welling), spread(height(level)), y, level > 0.31)
      over += ((spilling ? 1 : 0) - over) * (1 - Math.exp(-(spilling ? 5 : 2.2) * dt))
      film.visible = over > 0.02
      if (film.visible) {
        const s = lerp(POOL.half / (POOL.half + 1.3), 1, over)
        film.scale.set(s, 1, s)
      }
      stone.age(dt)
      thread.mesh.visible = drinking && level > 0.31
      if (thread.mesh.visible) thread.along(0, (t, out) => out.set(MOUTH.x + 0.12 * Math.sin(t * Math.PI), lerp(y - 0.03, MOUTH.y, t), MOUTH.z + 0.05 * Math.sin(t * 6 + time * 9)), side, (t) => 0.05 + 0.03 * (1 - t) + 0.012 * Math.sin(t * 16 + time * 18))
    },
  }
  lay()
  return pool
}

/** The stone of a pool, whose steps darken where they have been under water and dry again. */
class Steps {
  readonly mesh: THREE.Mesh
  private readonly color: THREE.BufferAttribute
  /** For every face group: its vertices, its dry and wet paint, and the level from which it is under water. */
  private readonly courses: Array<{ first: number; count: number; dry: THREE.Color; soaked: THREE.Color; from: number; wet: number; shown: number }> = []
  private static readonly mix = new THREE.Color()

  constructor(light: string, dark: string) {
    const position: number[] = []
    const normal: number[] = []
    const part: number[] = []
    const quad = (p: ReadonlyArray<readonly [number, number, number]>, n: readonly [number, number, number], id: number): void => {
      for (const k of [0, 1, 2, 0, 2, 3]) {
        position.push(...(p[k] as readonly [number, number, number]))
        normal.push(...n)
        part.push(id)
      }
    }
    const course = (paint: string, from: number, build: () => void): void => {
      const first = position.length / 3
      build()
      this.courses.push({ first, count: position.length / 3 - first, dry: settled(paint), soaked: settled(blend(paint, PAINT.jade, 0.5)), from, wet: 0, shown: -1 })
    }
    const paintOf = (k: number): string => (k % 2 === 0 ? light : dark)
    course(paintOf(0), 1, () => quad([[-FLOOR, -DEPTH, FLOOR], [FLOOR, -DEPTH, FLOOR], [FLOOR, -DEPTH, -FLOOR], [-FLOOR, -DEPTH, -FLOOR]], [0, 1, 0], 0))
    for (let k = 1; k <= POOL.steps; k++) {
      const d = FLOOR + (k - 1) * POOL.tread
      const low = -DEPTH + (k - 1) * POOL.rise
      const high = low + POOL.rise
      course(blend(paintOf(k), PAINT.terracotta, 0.16), k, () => {
        quad([[d, low, d], [-d, low, d], [-d, high, d], [d, high, d]], [0, 0, -1], k * 2)
        quad([[-d, low, -d], [d, low, -d], [d, high, -d], [-d, high, -d]], [0, 0, 1], k * 2)
        quad([[-d, low, d], [-d, low, -d], [-d, high, -d], [-d, high, d]], [1, 0, 0], k * 2)
        quad([[d, low, -d], [d, low, d], [d, high, d], [d, high, -d]], [-1, 0, 0], k * 2)
      })
      if (k === POOL.steps) break
      const e = d + POOL.tread
      course(paintOf(k), k + 1, () => {
        quad([[-e, high, e], [e, high, e], [d, high, d], [-d, high, d]], [0, 1, 0], k * 2 + 1)
        quad([[-d, high, -d], [d, high, -d], [e, high, -e], [-e, high, -e]], [0, 1, 0], k * 2 + 1)
        quad([[-e, high, -e], [-e, high, e], [-d, high, d], [-d, high, -d]], [0, 1, 0], k * 2 + 1)
        quad([[d, high, -d], [d, high, d], [e, high, e], [e, high, -e]], [0, 1, 0], k * 2 + 1)
      })
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1))
    this.color = new THREE.BufferAttribute(new Float32Array(position.length), 3).setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('color', this.color)
    this.mesh = shaded(new THREE.Mesh(g, finishMaterial({ hatch: 0.6, line: 0.8 })), false)
    this.age(0)
  }

  /** Soaks everything a level reaches. */
  wet(level: number): void {
    for (const c of this.courses) if (level >= c.from - 0.35) c.wet = 1
  }

  dry(): void {
    for (const c of this.courses) c.wet = 0
    this.age(0)
  }

  /** Stone dries within a minute, from one tone to the next. */
  age(dt: number): void {
    let changed = false
    for (const c of this.courses) {
      c.wet = Math.max(0, c.wet - dt / 55)
      const tone = Math.ceil(c.wet * 4) / 4
      if (tone === c.shown) continue
      c.shown = tone
      changed = true
      const paint = Steps.mix.copy(c.dry).lerp(c.soaked, tone)
      for (let i = c.first; i < c.first + c.count; i++) this.color.setXYZ(i, paint.r, paint.g, paint.b)
    }
    if (changed) this.color.needsUpdate = true
  }
}

/** The bright line where water meets stone: a square frame of constant width. */
class Shore {
  readonly mesh: THREE.Mesh
  private readonly position: THREE.BufferAttribute

  constructor() {
    const g = new THREE.BufferGeometry()
    this.position = new THREE.BufferAttribute(new Float32Array(24), 3).setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('position', this.position)
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 8 }, () => [0, 1, 0]).flat(), 3))
    const index: number[] = []
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4
      index.push(k, n, 4 + n, k, 4 + n, 4 + k)
    }
    g.setIndex(index)
    this.mesh = new THREE.Mesh(g, ink({ color: SHINE, hatch: 0, glow: 0.4, side: THREE.DoubleSide }))
    this.mesh.frustumCulled = false
  }

  lay(half: number, y: number, seen: boolean): void {
    this.mesh.visible = seen
    const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const
    corners.forEach(([x, z], k) => {
      this.position.setXYZ(k, x * half, y + 0.012, z * half)
      this.position.setXYZ(4 + k, x * (half - 0.09), y + 0.012, z * (half - 0.09))
    })
    this.position.needsUpdate = true
  }
}

/** Rings on the water: they run outwards while it wells up, and inwards while it drains away. */
class Rings {
  readonly mesh: THREE.InstancedMesh
  private readonly matrix = new THREE.Matrix4()
  private beat = 0

  constructor(private readonly count: number) {
    this.mesh = new THREE.InstancedMesh(new THREE.RingGeometry(0.93, 1, 40).rotateX(-Math.PI / 2), ink({ color: PAINT.bone, hatch: 0, glow: 0.6, line: 0 }), count)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
  }

  turn(dt: number, way: number, strength: number, half: number, y: number, wet: boolean): void {
    this.mesh.visible = wet && strength > 0.04
    if (!this.mesh.visible) return
    this.beat = (this.beat + dt * 1.15 * (way === 0 ? 0.6 : way) + 1) % 1
    for (let i = 0; i < this.count; i++) {
      const t = (this.beat + i / this.count) % 1
      const r = lerp(0.45, half * 0.96, t) * (0.2 + 0.8 * strength)
      this.mesh.setMatrixAt(i, this.matrix.makeScale(r, 1, r).setPosition(0, y + 0.02, 0))
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/** A square ring of water over the coping and a little beyond, with soft corners. */
function overflow(): THREE.BufferGeometry {
  const far = POOL.half + 1.3
  const s = new THREE.Shape()
  const r = 0.9
  s.moveTo(-far + r, -far)
  s.lineTo(far - r, -far)
  s.quadraticCurveTo(far, -far, far, -far + r)
  s.lineTo(far, far - r)
  s.quadraticCurveTo(far, far, far - r, far)
  s.lineTo(-far + r, far)
  s.quadraticCurveTo(-far, far, -far, far - r)
  s.lineTo(-far, -far + r)
  s.quadraticCurveTo(-far, -far, -far + r, -far)
  return new THREE.ShapeGeometry(s, 6).rotateX(-Math.PI / 2)
}

const COPING = 0.62

/** Where the eel's thread of water ends. */
const MOUTH = new THREE.Vector3(-3.62, 0.12, 1.42)

/** What surrounds a pool and never moves, in pieces for a mason: long flat stones, and an eel asleep on them with its head over the water. */
export function rim(coping: string = PAINT.cream, corners: string = PAINT.ochre): Array<[geometry: THREE.BufferGeometry, color: string, finish: Finish]> {
  const out: Array<[THREE.BufferGeometry, string, Finish]> = []
  const flat: Finish = { hatch: 0.6 }
  const mid = POOL.half + COPING / 2
  const long = POOL.half / 2
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const at = -POOL.half + long * (i + 0.5)
      out.push([new THREE.BoxGeometry(long - 0.02, 0.2, COPING).translate(at, -0.055, s * mid), coping, flat])
      out.push([new THREE.BoxGeometry(COPING, 0.2, long - 0.02).translate(s * mid, -0.055, at), coping, flat])
    }
    for (const t of [-1, 1]) out.push([new THREE.BoxGeometry(COPING + 0.06, 0.26, COPING + 0.06).translate(s * mid, -0.05, t * mid), corners, flat])
  }

  const x = -(POOL.half + COPING * 0.55)
  const spine: Knot[] = [
    { at: [x + 0.1, 0.07, -2.9], r: 0.03 },
    { at: [x - 0.08, 0.12, -2.2], r: 0.09 },
    { at: [x + 0.1, 0.17, -1.3], r: 0.14 },
    { at: [x - 0.1, 0.19, -0.3], r: 0.17 },
    { at: [x + 0.06, 0.2, 0.6], r: 0.18 },
    { at: [x + 0.12, 0.3, 1.15], r: 0.17 },
    { at: [x + 0.46, 0.44, 1.4], r: 0.16, wide: 1.1 },
    { at: [x + 0.8, 0.28, 1.44], r: 0.15, wide: 1.3 },
    { at: [x + 0.95, 0.14, 1.44], r: 0.09, wide: 1.5 },
  ]
  const sides = 10
  out.push([coated(loft(spine, { sides, steps: 64, side: [0.2, 1, 0.1] }), (_x, _y, _z, face) => (Math.floor(face / (sides * 2)) % 9 < 2 ? corners : PAINT.bone)), '#ffffff', FINISH.earth])
  for (const s of [-1, 1]) {
    out.push([new THREE.SphereGeometry(0.055, 10, 8).translate(x + 0.68, 0.44, 1.42 + 0.15 * s), PAINT.gold, FINISH.plain])
    out.push([new THREE.SphereGeometry(0.03, 8, 6).translate(x + 0.72, 0.455, 1.42 + 0.185 * s), PAINT.night, FINISH.plain])
  }
  return out
}
